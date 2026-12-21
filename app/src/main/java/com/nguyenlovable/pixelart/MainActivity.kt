package com.nguyenlovable.pixelart

import android.Manifest
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.util.Log
import android.view.View
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.content.FileProvider
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.OutputStream
import kotlin.concurrent.thread

class MainActivity : Activity() {
    private lateinit var web: WebView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window.statusBarColor = Color.BLACK
        window.navigationBarColor = Color.BLACK
        web = WebView(this)
        web.setBackgroundColor(Color.BLACK)
        web.overScrollMode = View.OVER_SCROLL_NEVER
        setContentView(web)

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            mediaPlaybackRequiresUserGesture = false
            textZoom = 100
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(m: ConsoleMessage): Boolean {
                Log.d("PixelArt", "${m.message()} (${m.sourceId()}:${m.lineNumber()})")
                return true
            }
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                // Không cho trang tự điều hướng ra ngoài.
                return !request.url.toString().startsWith("file:///android_asset/")
            }
        }
        web.addJavascriptInterface(Bridge(), "Android")
        web.loadUrl("file:///android_asset/index.html")

        if (Build.VERSION.SDK_INT < 29 &&
            checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE), 1)
        }
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    private fun js(script: String) {
        runOnUiThread { web.evaluateJavascript(script, null) }
    }

    private fun updateJson(r: Updater.Result): JSONObject {
        val cur = BuildConfig.BUILD_NUMBER
        return JSONObject().apply {
            put("current", cur)
            put("latest", r.latest)
            put("hasUpdate", r.latest > cur)
            put("error", r.latest < 0)
            put("log", JSONArray(r.log))
        }
    }

    inner class Bridge {
        private var out: OutputStream? = null
        private var pendingUri: Uri? = null
        private var legacyFile: File? = null
        private var lastApkUrl: String = Updater.APK_URL

        @JavascriptInterface
        fun version(): String = BuildConfig.BUILD_NUMBER.toString()

        @JavascriptInterface
        fun guide(): String = try {
            assets.open("AI_GUIDE.md").bufferedReader().use { it.readText() }
        } catch (e: Exception) { "" }

        @JavascriptInterface
        fun copy(text: String) {
            runOnUiThread {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("PixelArt", text))
            }
        }

        @JavascriptInterface
        fun paste(): String = try {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.primaryClip?.getItemAt(0)?.coerceToText(this@MainActivity)?.toString() ?: ""
        } catch (e: Exception) { "" }

        /** Ghi từng đoạn base64. Trả "ERR..." khi lỗi, đường dẫn hiển thị ở đoạn cuối. */
        @Synchronized
        @JavascriptInterface
        fun saveChunk(name: String, mime: String, data: String, first: Boolean, last: Boolean): String {
            try {
                if (first) openOutput(name, mime)
                val o = out ?: return "ERR: chưa mở file"
                o.write(Base64.decode(data, Base64.DEFAULT))
                if (!last) return "OK"
                o.flush(); o.close(); out = null
                return finishOutput(name, mime)
            } catch (e: Exception) {
                try { out?.close() } catch (_: Exception) {}
                out = null
                pendingUri?.let { try { contentResolver.delete(it, null, null) } catch (_: Exception) {} }
                pendingUri = null
                return "ERR: ${e.message}"
            }
        }

        private fun folderFor(mime: String): String = when {
            mime.startsWith("image/") -> Environment.DIRECTORY_PICTURES
            mime.startsWith("video/") -> Environment.DIRECTORY_MOVIES
            else -> Environment.DIRECTORY_DOWNLOADS
        }

        private fun openOutput(name: String, mime: String) {
            try { out?.close() } catch (_: Exception) {}
            pendingUri = null; legacyFile = null
            val folder = folderFor(mime)
            if (Build.VERSION.SDK_INT >= 29) {
                val values = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                    put(MediaStore.MediaColumns.MIME_TYPE, mime)
                    put(MediaStore.MediaColumns.RELATIVE_PATH, "$folder/PixelArt")
                    put(MediaStore.MediaColumns.IS_PENDING, 1)
                }
                val collection = when {
                    mime.startsWith("image/") -> MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                    mime.startsWith("video/") -> MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                    else -> MediaStore.Downloads.EXTERNAL_CONTENT_URI
                }
                val uri = contentResolver.insert(collection, values) ?: throw RuntimeException("không tạo được file")
                pendingUri = uri
                out = contentResolver.openOutputStream(uri) ?: throw RuntimeException("không mở được file")
            } else {
                @Suppress("DEPRECATION")
                val dir = File(Environment.getExternalStoragePublicDirectory(folder), "PixelArt")
                if (!dir.exists() && !dir.mkdirs()) throw RuntimeException("không tạo được thư mục (đã cấp quyền lưu trữ chưa?)")
                var f = File(dir, name)
                var i = 1
                val dot = name.lastIndexOf('.')
                val stem = if (dot > 0) name.substring(0, dot) else name
                val ext = if (dot > 0) name.substring(dot) else ""
                while (f.exists()) { f = File(dir, "$stem ($i)$ext"); i++ }
                legacyFile = f
                out = FileOutputStream(f)
            }
        }

        private fun finishOutput(name: String, mime: String): String {
            val folder = folderFor(mime)
            val uri = pendingUri
            if (uri != null) {
                val v = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
                contentResolver.update(uri, v, null, null)
                pendingUri = null
            }
            legacyFile?.let {
                android.media.MediaScannerConnection.scanFile(this@MainActivity, arrayOf(it.absolutePath), arrayOf(mime), null)
                legacyFile = null
            }
            return "$folder/PixelArt/$name"
        }

        @JavascriptInterface
        fun checkUpdate() {
            thread {
                val r = Updater.check()
                lastApkUrl = r.apkUrl
                js("window.__onUpdate(" + updateJson(r).toString() + ")")
            }
        }

        @JavascriptInterface
        fun checkUpdateQuiet() {
            thread {
                val r = Updater.check()
                lastApkUrl = r.apkUrl
                js("window.__onUpdateQuiet(" + updateJson(r).toString() + ")")
            }
        }

        @JavascriptInterface
        fun installUpdate() {
            runOnUiThread {
                if (Build.VERSION.SDK_INT >= 26 && !packageManager.canRequestPackageInstalls()) {
                    startActivity(
                        Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName"))
                    )
                    js("window.__onUpdDone('Hãy bật \"Cho phép từ nguồn này\" cho PixelArt rồi quay lại bấm Tải & cài lần nữa.')")
                    return@runOnUiThread
                }
                thread {
                    try {
                        val apk = File(cacheDir, "updates/PixelArt.apk")
                        Updater.download(lastApkUrl, apk) { p -> js("window.__onUpdProgress($p)") }
                        runOnUiThread {
                            val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.fileprovider", apk)
                            val i = Intent(Intent.ACTION_VIEW).apply {
                                setDataAndType(uri, "application/vnd.android.package-archive")
                                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                            }
                            startActivity(i)
                        }
                        js("window.__onUpdDone('Đã tải xong. Làm theo hộp thoại cài đặt của Android.')")
                    } catch (e: Exception) {
                        val msg = JSONObject.quote("Tải lỗi: ${e.message}")
                        js("window.__onUpdDone($msg)")
                    }
                }
            }
        }
    }
}
