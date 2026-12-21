package com.nguyenlovable.pixelart

import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * Kiểm tra bản mới qua 3 đường dẫn độc lập, lấy build lớn nhất:
 *  1) GitHub API  : /releases/latest            (JSON, có tag_name = build-N)
 *  2) Asset JSON  : /releases/latest/download/version.json
 *  3) Redirect    : /releases/latest -> Location .../tag/build-N
 * Một nguồn lỗi/bị cache cũ không làm hỏng kết quả vì các nguồn còn lại vẫn được dùng.
 */
object Updater {
    const val OWNER = "nguyenlovable-netizen"
    const val REPO = "PixelArt"
    private const val BASE = "https://github.com/$OWNER/$REPO"
    const val APK_URL = "$BASE/releases/latest/download/PixelArt.apk"

    val SOURCES = listOf(
        "https://api.github.com/repos/$OWNER/$REPO/releases/latest",
        "$BASE/releases/latest/download/version.json",
        "$BASE/releases/latest"
    )

    class Result(val latest: Int, val apkUrl: String, val log: List<String>)

    private val tagRegex = Regex("""build-(\d+)""")

    private fun open(url: String, follow: Boolean = true): HttpURLConnection {
        val c = URL(url).openConnection() as HttpURLConnection
        c.instanceFollowRedirects = follow
        c.connectTimeout = 12000
        c.readTimeout = 20000
        c.setRequestProperty("User-Agent", "PixelArt-Updater")
        c.setRequestProperty("Cache-Control", "no-cache")
        c.setRequestProperty("Pragma", "no-cache")
        return c
    }

    private fun readText(c: HttpURLConnection): String {
        if (c.responseCode !in 200..299) throw RuntimeException("HTTP ${c.responseCode}")
        return c.inputStream.bufferedReader().use { it.readText() }
    }

    fun check(): Result {
        var best = -1
        var apk = APK_URL
        val log = ArrayList<String>()

        // 1) API
        try {
            val c = open(SOURCES[0] + "?t=" + System.currentTimeMillis())
            c.setRequestProperty("Accept", "application/vnd.github+json")
            val j = JSONObject(readText(c))
            val n = tagRegex.find(j.optString("tag_name"))?.groupValues?.get(1)?.toInt()
                ?: throw RuntimeException("tag lạ: " + j.optString("tag_name"))
            val assets = j.optJSONArray("assets")
            if (assets != null) {
                for (i in 0 until assets.length()) {
                    val u = assets.getJSONObject(i).optString("browser_download_url")
                    if (u.endsWith(".apk")) { if (n >= best) apk = u; break }
                }
            }
            if (n > best) best = n
            log.add("API=build $n")
        } catch (e: Exception) { log.add("API lỗi: ${e.message}") }

        // 2) version.json
        try {
            val j = JSONObject(readText(open(SOURCES[1])))
            val n = j.getInt("versionCode")
            if (n > best) { best = n; apk = j.optString("apk", APK_URL).ifEmpty { APK_URL } }
            log.add("JSON=build $n")
        } catch (e: Exception) { log.add("JSON lỗi: ${e.message}") }

        // 3) redirect của /releases/latest
        try {
            val c = open(SOURCES[2], follow = false)
            val loc = c.getHeaderField("Location") ?: throw RuntimeException("không có redirect (HTTP ${c.responseCode})")
            val n = tagRegex.find(loc)?.groupValues?.get(1)?.toInt() ?: throw RuntimeException("tag lạ: $loc")
            if (n > best) { best = n; apk = APK_URL }
            log.add("REDIRECT=build $n")
        } catch (e: Exception) { log.add("REDIRECT lỗi: ${e.message}") }

        return Result(best, apk, log)
    }

    fun download(url: String, dest: File, onProgress: (Int) -> Unit) {
        dest.parentFile?.mkdirs()
        if (dest.exists()) dest.delete()
        val c = open(url)
        if (c.responseCode !in 200..299) throw RuntimeException("Tải APK lỗi HTTP ${c.responseCode}")
        val total = c.contentLengthLong
        var done = 0L
        var lastPct = -1
        c.inputStream.use { input ->
            dest.outputStream().use { out ->
                val buf = ByteArray(64 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n < 0) break
                    out.write(buf, 0, n)
                    done += n
                    if (total > 0) {
                        val pct = (done * 100 / total).toInt()
                        if (pct != lastPct) { lastPct = pct; onProgress(pct) }
                    }
                }
            }
        }
        if (dest.length() < 100_000) throw RuntimeException("File APK tải về quá nhỏ (${dest.length()} byte)")
    }
}
