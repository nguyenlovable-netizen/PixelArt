/* Giao diện + cầu nối với Kotlin. */
(function () {
  'use strict';
  var NATIVE = window.Android || null;
  try { delete window.Android; } catch (e) { /* ignore */ }

  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d');
  var scene = null, frames = [], imgs = [], meta = null, curFrame = 0, playing = false, lastErr = '';
  var playT0 = 0, rafId = 0, busy = false, runId = 0, rendering = false;
  var segSw = null, tabSw = null, TABS = ['code', 'export', 'projects'], STYLES = ['auto', 'pixel', 'smooth'];

  /* ---------- tiện ích ---------- */
  function say(text, cls) { var m = $('msg'); m.textContent = text; m.className = cls || ''; }
  function progress(p) { $('barFill').style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%'; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms || 0); }); }
  /* nhường luồng cho giao diện gần như tức thì (MessageChannel không bị kẹp ≥4ms như setTimeout) */
  var yieldNow = (function () {
    if (typeof MessageChannel === 'undefined') return function () { return sleep(0); };
    var ch = new MessageChannel(), q = [];
    ch.port1.onmessage = function () { var f = q.shift(); if (f) f(); };
    return function () { return new Promise(function (r) { q.push(r); ch.port2.postMessage(0); }); };
  })();
  function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function copyText(t) {
    if (NATIVE && NATIVE.copy) { NATIVE.copy(t); return true; }
    try { navigator.clipboard.writeText(t); return true; } catch (e) { return false; }
  }
  function cleanName(n) {
    n = (n || 'pixelart').replace(/[^\p{L}\p{N} ._-]/gu, '').trim();
    return n || 'pixelart';
  }

  /* ---------- lưu file ---------- */
  function b64(bytes, from, to) {
    var s = '', i, step = 0x2000;
    for (i = from; i < to; i += step) s += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(to, i + step)));
    return btoa(s);
  }
  async function saveBytes(name, mime, bytes) {
    if (!NATIVE) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([bytes], { type: mime })); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      return 'đã tải về (trình duyệt): ' + name;
    }
    var CH = 3 * 128 * 1024, n = bytes.length, res = '';
    for (var off = 0; off < n || off === 0; off += CH) {
      var end = Math.min(n, off + CH);
      res = NATIVE.saveChunk(name, mime, b64(bytes, off, end), off === 0, end >= n);
      if (res && res.indexOf('ERR') === 0) throw new Error(res);
      progress(0.9 + 0.1 * (end / Math.max(1, n)));
      await sleep(0);
      if (end >= n) break;
    }
    return res;
  }
  function blobToBytes(blob) { return blob.arrayBuffer().then(function (b) { return new Uint8Array(b); }); }

  /* ---------- render ---------- */
  /* Vẽ 1 khung RGBA lên canvas. Dùng createImageData + data.set (chạy được mọi WebView, không dùng new ImageData(arr,w,h)). */
  function putFrame(c2d, frame, w, h, dx, dy) {
    var id = c2d.createImageData(w, h);
    id.data.set(frame);
    c2d.putImageData(id, dx || 0, dy || 0);
  }
  var styleMode = 'auto';
  function overrides() {
    var sc = parseInt($('inScale').value, 10), fp = parseFloat($('inFps').value);
    return { scale: sc > 0 ? sc : 0, fps: fp > 0 ? fp : 0, style: styleMode };
  }
  function fitCanvas() {
    if (!meta) return;
    var stage = $('stage');
    var maxW = Math.max(120, (stage.clientWidth || document.body.clientWidth - 32));
    if (meta.smooth) { cv.style.width = maxW + 'px'; return; }
    /* pixel: phóng nguyên số theo điểm ảnh THIẾT BỊ để mọi ô pixel đều đặn, nét tuyệt đối */
    var dpr = window.devicePixelRatio || 1;
    var sd = Math.floor(maxW * dpr / meta.ow);
    cv.style.width = (sd >= 1 ? (meta.ow * sd / dpr) : maxW) + 'px';
  }
  function showFrame(i) {
    if (!frames.length) return;
    curFrame = i % frames.length;
    ctx.putImageData(imgs[curFrame], 0, 0);
  }
  function loop(now) {
    if (!playing) return;
    var idx = Math.floor((now - playT0) / 1000 * meta.fps) % frames.length;
    if (idx !== curFrame) showFrame(idx);
    rafId = requestAnimationFrame(loop);
  }
  function syncPlayBtn() { $('btnPlay').classList.toggle('paused', !playing); }
  function play() { if (!frames.length) return; playing = true; syncPlayBtn(); playT0 = performance.now() - curFrame / meta.fps * 1000; cancelAnimationFrame(rafId); rafId = requestAnimationFrame(loop); }
  function pause() { playing = false; cancelAnimationFrame(rafId); syncPlayBtn(); }

  /* Render theo lát thời gian ~11ms: khung 0 hiện ngay, phát luôn khi mới có vài khung, phần còn lại render nền.
   * Bấm Render lần nữa giữa chừng sẽ huỷ lượt cũ và chạy lại ngay. */
  async function doRender() {
    if (busy) return;
    var id = ++runId; rendering = true; pause(); lastErr = '';
    try {
      say('Đang chạy code...'); progress(0);
      scene = PX.compile($('code').value, overrides());
      meta = scene.meta; frames = []; imgs = []; curFrame = 0;
      cv.width = meta.ow; cv.height = meta.oh; cv.className = meta.smooth ? 'smooth' : ''; fitCanvas();
      $('chipInfo').textContent = meta.w + '×' + meta.h + (meta.smooth ? ' · Mượt ×' + meta.k : ' · Pixel ×' + meta.scale) + ' · ' + meta.frames + ' khung · ' + meta.fps + 'fps';
      var t0 = performance.now(), slice = performance.now(), started = false, total = meta.frames;
      for (var f = 0; f < total; f++) {
        var im = ctx.createImageData(meta.ow, meta.oh);
        scene.frame(f, im.data);              /* vẽ thẳng vào ImageData: không copy */
        frames.push(im.data); imgs.push(im);
        if (f === 0) { showFrame(0); }
        if (!started && (f >= 2 || f === total - 1)) { started = true; play(); }
        var now = performance.now();
        if (now - slice > 11) {
          progress((f + 1) / total);
          if (f % 8 === 0) say('Đang render ' + (f + 1) + '/' + total + '...');
          await yieldNow(); slice = performance.now();
          if (id !== runId) return;           /* bị huỷ bởi lần Render mới */
        }
      }
      progress(1); if (!started) play();
      say('Xong: ' + meta.w + '×' + meta.h + (meta.smooth ? ' (mượt, ảnh thật ' + meta.ow + '×' + meta.oh + ')' : ' (pixel, phóng ×' + meta.scale + ')') + ', ' + meta.frames + ' khung @' + meta.fps + 'fps · ' + Math.round(performance.now() - t0) + ' ms' + (meta.note ? '\n' + meta.note : ''), 'ok');
    } catch (e) {
      if (id !== runId) return;
      lastErr = (e && e.message) ? e.message : String(e);
      say('LỖI: ' + lastErr + '\n(Chạm vào đây để copy lỗi, dán lại cho AI sửa)', 'err');
      frames = []; imgs = [];
    }
    if (id === runId) rendering = false;
  }

  /* ---------- xuất ---------- */
  function need() { if (rendering) { say('Đang render, đợi xong rồi xuất nhé.', 'err'); return false; } if (!frames.length) { say('Hãy Render trước đã.', 'err'); return false; } return true; }
  function scaledCanvas(i, s) {
    var small = document.createElement('canvas'); small.width = meta.ow; small.height = meta.oh;
    putFrame(small.getContext('2d'), frames[i], meta.ow, meta.oh, 0, 0);
    if (s <= 1) return small;
    var c = document.createElement('canvas'); c.width = meta.ow * s; c.height = meta.oh * s;
    var x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(small, 0, 0, c.width, c.height);
    return c;
  }
  function canvasPng(c) { return new Promise(function (res) { c.toBlob(res, 'image/png'); }).then(blobToBytes); }

  async function doExport() {
    if (busy || rendering || !need()) return;
    busy = true; $('btnExport').disabled = true;
    var fmt = $('selFmt').value, base = cleanName($('inName').value), where;
    try {
      progress(0);
      if (fmt === 'gif') {
        say('Đang mã hoá GIF...'); await sleep(20);
        var bytes = GIFENC.encodeGIF(frames, meta.ow, meta.oh, { fps: meta.fps, scale: meta.exportScale, onProgress: function (p) { progress(p * 0.9); } });
        where = await saveBytes(base + '.gif', 'image/gif', bytes);
        say('Đã lưu GIF (' + (bytes.length / 1024 | 0) + ' KB)\n' + where, 'ok');
      } else if (fmt === 'png') {
        var pb = await canvasPng(scaledCanvas(curFrame, meta.exportScale));
        where = await saveBytes(base + '.png', 'image/png', pb);
        say('Đã lưu PNG\n' + where, 'ok');
      } else if (fmt === 'sheet') {
        var cols = Math.min(frames.length, 8), rows = Math.ceil(frames.length / cols);
        var sh = document.createElement('canvas'); sh.width = cols * meta.ow; sh.height = rows * meta.oh;
        var sx = sh.getContext('2d');
        for (var i = 0; i < frames.length; i++) putFrame(sx, frames[i], meta.ow, meta.oh, (i % cols) * meta.ow, Math.floor(i / cols) * meta.oh);
        where = await saveBytes(base + '_sheet_' + cols + 'x' + rows + '.png', 'image/png', await canvasPng(sh));
        say('Đã lưu sprite sheet ' + cols + '×' + rows + ' khung (' + meta.ow + '×' + meta.oh + ' mỗi khung)\n' + where, 'ok');
      } else if (fmt === 'js') {
        where = await saveBytes(base + '.js', 'text/javascript', new TextEncoder().encode($('code').value));
        say('Đã lưu code\n' + where, 'ok');
      } else if (fmt === 'video') {
        await exportVideo(base);
      }
    } catch (e) { say('LỖI xuất file: ' + (e.message || e), 'err'); }
    busy = false; $('btnExport').disabled = false; progress(0);
  }

  async function exportVideo(base) {
    if (typeof MediaRecorder === 'undefined') throw new Error('WebView này không hỗ trợ MediaRecorder. Hãy dùng GIF hoặc cập nhật Android System WebView.');
    var loops = parseInt($('selLoops').value, 10) || 1, s = meta.exportScale;
    var W = meta.ow * s, H = meta.oh * s; W -= W % 2; H -= H % 2;
    var out = document.createElement('canvas'); out.width = W; out.height = H;
    var x = out.getContext('2d'); x.imageSmoothingEnabled = !!meta.smooth;
    var types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    var type = types.filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0];
    if (!type) throw new Error('Không có bộ mã hoá video nào. Hãy dùng GIF.');
    var ext = type.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    var small = document.createElement('canvas'); small.width = meta.ow; small.height = meta.oh;
    var sctx = small.getContext('2d');
    function paint(i) { putFrame(sctx, frames[i], meta.ow, meta.oh, 0, 0); x.drawImage(small, 0, 0, W, H); }
    paint(0);
    var stream = out.captureStream(meta.fps), chunks = [];
    var rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8000000 });
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    var stopped = new Promise(function (r) { rec.onstop = r; });
    say('Đang ghi video (' + ext + ') thời gian thực... giữ màn hình sáng.');
    rec.start(200);
    var total = meta.frames * loops, t0 = performance.now(), last = -1;
    await new Promise(function (resolve) {
      (function tick() {
        var idx = Math.floor((performance.now() - t0) / 1000 * meta.fps);
        if (idx >= total) { resolve(); return; }
        if (idx !== last) { paint(idx % meta.frames); last = idx; progress(0.9 * idx / total); }
        requestAnimationFrame(tick);
      })();
    });
    await sleep(150); rec.stop(); await stopped;
    var blob = new Blob(chunks, { type: type.split(';')[0] });
    var where = await saveBytes(base + '.' + ext, blob.type, await blobToBytes(blob));
    say('Đã lưu video ' + ext.toUpperCase() + ' (' + (blob.size / 1024 | 0) + ' KB)\n' + where, 'ok');
  }

  /* ---------- dự án lưu trong máy ---------- */
  function loadProjects() { try { return JSON.parse(safeGet('px_projects') || '[]'); } catch (e) { return []; } }
  function drawProjects() {
    var box = $('projects'), list = loadProjects(); box.innerHTML = '';
    if (!list.length) { box.innerHTML = '<div class="empty">Chưa có dự án nào.<br>Lưu code hiện tại để mở lại sau.</div>'; return; }
    list.forEach(function (p, i) {
      var d = document.createElement('div'); d.className = 'proj';
      var sp = document.createElement('div'); sp.className = 'nm';
      var nb = document.createElement('b'); nb.textContent = p.name;
      var ns = document.createElement('small'); ns.textContent = new Date(p.ts).toLocaleDateString('vi-VN') + ' · ' + ((p.code || '').length) + ' ký tự';
      sp.appendChild(nb); sp.appendChild(ns);
      var o = document.createElement('button'); o.className = 'btn tint sm pz'; o.textContent = 'Mở';
      o.onclick = function () { $('code').value = p.code; $('inName').value = p.name; safeSet('px_code', p.code); showTab('code'); say('Đã mở "' + p.name + '". Bấm Render.'); window.scrollTo(0, 0); };
      var x = document.createElement('button'); x.className = 'btn danger sm pz'; x.textContent = 'Xoá';
      x.onclick = function () { if (confirm('Xoá "' + p.name + '"?')) { var l = loadProjects(); l.splice(i, 1); safeSet('px_projects', JSON.stringify(l)); drawProjects(); } };
      d.appendChild(sp); d.appendChild(o); d.appendChild(x); box.appendChild(d);
    });
  }
  function saveProject() {
    var name = cleanName($('inName').value), list = loadProjects(), code = $('code').value;
    if (!code.trim()) { say('Chưa có code để lưu.', 'err'); return; }
    var hit = list.filter(function (p) { return p.name === name; })[0];
    if (hit) { hit.code = code; hit.ts = Date.now(); } else list.unshift({ name: name, code: code, ts: Date.now() });
    safeSet('px_projects', JSON.stringify(list)); drawProjects(); say('Đã lưu dự án "' + name + '".', 'ok');
  }

  /* ---------- cập nhật ---------- */
  var updInfo = null;
  window.__onUpdate = function (j) {
    var r = typeof j === 'string' ? JSON.parse(j) : j;
    $('btnUpd').disabled = false; updInfo = r;
    if (r.error) { say('Không kiểm tra được cập nhật:\n' + r.log.join('\n'), 'err'); return; }
    if (r.hasUpdate) {
      $('updBadge').style.display = 'block';
      $('updTxt').textContent = 'Có bản mới: build ' + r.latest + ' (đang dùng ' + r.current + ').';
      $('upd').style.display = 'block';
    } else { $('updBadge').style.display = 'none'; say('Bạn đang dùng bản mới nhất (build ' + r.current + ').\nNguồn kiểm tra: ' + r.log.join(' | '), 'ok'); }
  };
  window.__onUpdProgress = function (p) { $('updTxt').textContent = 'Đang tải bản mới... ' + p + '%'; };
  window.__onUpdDone = function (m) { $('updTxt').textContent = m; $('btnInstall').disabled = false; };
  function checkUpdate() {
    if (!NATIVE) { say('Chỉ kiểm tra cập nhật được trong app Android.', 'err'); return; }
    $('btnUpd').disabled = true; say('Đang kiểm tra 3 nguồn cập nhật...'); NATIVE.checkUpdate();
  }

  /* ---------- tab + kiểu vẽ ---------- */
  function showTab(name) {
    var tabs = document.querySelectorAll('.tab'), i;
    for (i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].id === 'tab-' + name);
    if (tabSw) tabSw.set(TABS.indexOf(name));
    safeSet('px_tab', name);
  }
  function setStyle(v) {
    styleMode = v;
    if (segSw) segSw.set(STYLES.indexOf(v));
    safeSet('px_style', v);
  }

  /* ---------- khởi tạo ---------- */
  function init() {
    $('ver').textContent = NATIVE ? 'Build ' + NATIVE.version() : 'Bản web';
    Glass.pressZoom();
    var st0 = Math.max(0, STYLES.indexOf(safeGet('px_style') || 'auto')), tb0 = Math.max(0, TABS.indexOf(safeGet('px_tab') || 'code'));
    segSw = Glass.switcher($('segStyle'), { item: 'button', zoom: 1.12, index: st0,
      onChange: function (i) { setStyle(STYLES[i]); } });
    tabSw = Glass.switcher(document.querySelector('.tabbar .in'), { item: 'button', host: document.querySelector('.tabbar'), zoom: 1.16, index: tb0,
      onChange: function (i) { showTab(TABS[i]); window.scrollTo(0, 0); } });
    setStyle(STYLES[st0]);
    showTab(TABS[tb0]);
    syncPlayBtn();
    var sel = $('selSample');
    (window.SAMPLES || []).forEach(function (s, i) { var o = document.createElement('option'); o.value = i; o.textContent = s.name; sel.appendChild(o); });
    var saved = safeGet('px_code');
    $('code').value = saved || (window.SAMPLES && SAMPLES[0] ? SAMPLES[0].code : '');
    var timer; $('code').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { safeSet('px_code', $('code').value); }, 400); });
    $('btnRender').onclick = doRender;
    $('btnExport').onclick = doExport;
    Glass.fab($('btnPlay'), function () { if (!frames.length) return; playing ? pause() : play(); });
    $('btnClear').onclick = function () { if ($('code').value && !confirm('Xoá toàn bộ code trong ô?')) return; $('code').value = ''; safeSet('px_code', ''); };
    $('btnPaste').onclick = function () {
      var t = NATIVE && NATIVE.paste ? NATIVE.paste() : '';
      if (t) { $('code').value = t; safeSet('px_code', t); say('Đã dán ' + t.length + ' ký tự. Bấm Render.', 'ok'); }
      else say('Clipboard trống. Bạn cũng có thể chạm giữ vào ô code để dán.', 'err');
    };
    $('btnSample').onclick = function () { var s = SAMPLES[$('selSample').value]; if (s) { $('code').value = s.code; safeSet('px_code', s.code); say('Đã nạp mẫu "' + s.name + '". Bấm Render.'); } };
    $('btnGuide').onclick = function () {
      var g = NATIVE && NATIVE.guide ? NATIVE.guide() : '';
      if (g && copyText(g)) say('Đã copy hướng dẫn (' + g.length + ' ký tự). Dán cho AI rồi mô tả hình bạn muốn.', 'ok');
      else say('Không copy được hướng dẫn.', 'err');
    };
    $('msg').onclick = function () { if (lastErr && copyText('Code render báo lỗi: ' + lastErr)) { $('msg').textContent += '\n✔ Đã copy lỗi.'; } };
    $('btnSave').onclick = saveProject;
    $('btnUpd').onclick = checkUpdate;
    $('btnUpdClose').onclick = function () { $('upd').style.display = 'none'; };
    $('btnInstall').onclick = function () { if (NATIVE) { $('btnInstall').disabled = true; $('updTxt').textContent = 'Đang tải bản mới... 0%'; NATIVE.installUpdate(); } };
    window.addEventListener('resize', fitCanvas);
    document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); else if (frames.length) play(); });
    drawProjects();
    if (NATIVE) setTimeout(function () { NATIVE.checkUpdateQuiet(); }, 1500);
  }
  window.__onUpdateQuiet = function (j) { var r = typeof j === 'string' ? JSON.parse(j) : j; if (r && r.hasUpdate) window.__onUpdate(r); };
  window.__updateNativeRef = null;
  init();
})();
