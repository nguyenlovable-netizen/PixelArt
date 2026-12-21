/* Bộ mã hoá GIF động (LZW + median-cut) viết tay, không phụ thuộc thư viện. */
(function (root) {
  'use strict';

  /* Bảng màu: nếu ≤256 màu -> chính xác (pixel art). Nếu nhiều hơn (cảnh "Mượt") -> lấy mẫu + median-cut (6 bit/kênh). */
  function buildPalette(frames) {
    var hist = new Map(), f, i, d, key, over = false;
    for (f = 0; f < frames.length && !over; f++) {
      d = frames[f];
      for (i = 0; i < d.length; i += 4) {
        key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
        hist.set(key, (hist.get(key) || 0) + 1);
        if (hist.size > 256) { over = true; break; }
      }
    }
    var pal = [];
    if (!over) {
      hist.forEach(function (n, k) { pal.push([(k >> 16) & 255, (k >> 8) & 255, k & 255]); });
      pal.exact = true;
      return pal;
    }
    var total = 0;
    for (f = 0; f < frames.length; f++) total += frames[f].length / 4;
    var step = Math.max(1, Math.floor(total / 400000));
    hist = new Map();
    for (f = 0; f < frames.length; f++) {
      d = frames[f];
      for (i = 0; i < d.length; i += 4 * step) {
        key = ((d[i] >> 2) << 12) | ((d[i + 1] >> 2) << 6) | (d[i + 2] >> 2);
        hist.set(key, (hist.get(key) || 0) + 1);
      }
    }
    var entries = [];
    hist.forEach(function (n, k) {
      var r = (((k >> 12) & 63) << 2) | 2, g = (((k >> 6) & 63) << 2) | 2, bl = ((k & 63) << 2) | 2;
      entries.push([(r << 16) | (g << 8) | bl, n]);
    });
    var boxes = [entries];
    while (boxes.length < 256) {
      var bi = -1, bs = -1, bx, c;
      for (i = 0; i < boxes.length; i++) {
        bx = boxes[i]; if (bx.length < 2) continue;
        var rng = boxRange(bx);
        if (rng.size > bs) { bs = rng.size; bi = i; }
      }
      if (bi < 0) break;
      bx = boxes[bi]; c = boxRange(bx).ch;
      bx.sort(function (p, q) { return ((p[0] >> c) & 255) - ((q[0] >> c) & 255); });
      var tot = 0; bx.forEach(function (e) { tot += e[1]; });
      var acc = 0, cut = 1;
      for (i = 0; i < bx.length - 1; i++) { acc += bx[i][1]; if (acc >= tot / 2) { cut = i + 1; break; } cut = i + 1; }
      boxes.splice(bi, 1, bx.slice(0, cut), bx.slice(cut));
    }
    boxes.forEach(function (bxx) {
      var r = 0, g = 0, bl = 0, n = 0;
      bxx.forEach(function (e) { r += ((e[0] >> 16) & 255) * e[1]; g += ((e[0] >> 8) & 255) * e[1]; bl += (e[0] & 255) * e[1]; n += e[1]; });
      pal.push([Math.round(r / n), Math.round(g / n), Math.round(bl / n)]);
    });
    pal.exact = false;
    return pal;
  }
  function boxRange(b) {
    var mn = [255, 255, 255], mx = [0, 0, 0], i, k;
    for (i = 0; i < b.length; i++) for (k = 0; k < 3; k++) {
      var v = (b[i][0] >> (16 - 8 * k)) & 255;
      if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v;
    }
    var best = 0, size = -1;
    for (k = 0; k < 3; k++) if (mx[k] - mn[k] > size) { size = mx[k] - mn[k]; best = k; }
    return { size: size, ch: 16 - 8 * best };
  }

  function Bytes() { this.a = new Uint8Array(1 << 16); this.n = 0; }
  Bytes.prototype.put = function (b) {
    if (this.n >= this.a.length) { var x = new Uint8Array(this.a.length * 2); x.set(this.a); this.a = x; }
    this.a[this.n++] = b;
  };
  Bytes.prototype.u16 = function (v) { this.put(v & 255); this.put((v >> 8) & 255); };
  Bytes.prototype.str = function (s) { for (var i = 0; i < s.length; i++) this.put(s.charCodeAt(i)); };
  Bytes.prototype.out = function () { return this.a.subarray(0, this.n); };

  var tabStamp = new Int32Array(1 << 20), tabVal = new Int32Array(1 << 20), gen = 0;

  function lzw(idx, minCode, out) {
    out.put(minCode);
    var clear = 1 << minCode, eoi = clear + 1, next = eoi + 1, size = minCode + 1;
    var buf = 0, cnt = 0, block = [];
    gen++;
    function flush() { out.put(block.length); for (var i = 0; i < block.length; i++) out.put(block[i]); block.length = 0; }
    function emit(code) {
      buf |= code << cnt; cnt += size;
      while (cnt >= 8) { block.push(buf & 255); buf >>>= 8; cnt -= 8; if (block.length === 255) flush(); }
    }
    emit(clear);
    var cur = idx[0], i, k, key;
    for (i = 1; i < idx.length; i++) {
      k = idx[i]; key = (cur << 8) | k;
      if (tabStamp[key] === gen) { cur = tabVal[key]; continue; }
      emit(cur);
      if (next === 4096) { emit(clear); next = eoi + 1; size = minCode + 1; gen++; }
      else { if (next >= (1 << size)) size++; tabStamp[key] = gen; tabVal[key] = next++; }
      cur = k;
    }
    emit(cur); emit(eoi);
    if (cnt > 0) block.push(buf & 255);
    if (block.length) flush();
    out.put(0);
  }

  /* frames: mảng Uint8ClampedArray RGBA (w*h*4). opts: {fps, scale, loop(0=vô hạn), onProgress(p)} */
  function encodeGIF(frames, w, h, opts) {
    opts = opts || {};
    var scale = Math.max(1, opts.scale | 0 || 1), fps = opts.fps || 12, W = w * scale, H = h * scale;
    var pal = buildPalette(frames), exact = !!pal.exact;
    var bits = 1; while ((1 << bits) < pal.length) bits++;
    if (bits > 8) bits = 8;
    var tsize = 1 << bits, minCode = Math.max(2, bits);
    var out = new Bytes();
    out.str('GIF89a'); out.u16(W); out.u16(H);
    out.put(0x80 | 0x70 | (bits - 1)); out.put(0); out.put(0);
    for (var i = 0; i < tsize; i++) { var c = pal[i] || [0, 0, 0]; out.put(c[0]); out.put(c[1]); out.put(c[2]); }
    out.put(0x21); out.put(0xFF); out.put(11); out.str('NETSCAPE2.0'); out.put(3); out.put(1); out.u16(opts.loop || 0); out.put(0);
    var delay = Math.max(2, Math.round(100 / fps));
    var cache = new Map();
    function nearest(r, g, b) {
      var key = (r << 16) | (g << 8) | b, v = cache.get(key);
      if (v !== undefined) return v;
      var best = 0, bd = 1e12;
      for (var k = 0; k < pal.length; k++) {
        var dr = r - pal[k][0], dg = g - pal[k][1], db = b - pal[k][2], dd = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
        if (dd < bd) { bd = dd; best = k; if (dd === 0) break; }
      }
      cache.set(key, best); return best;
    }
    /* nhiều màu: tra bảng 15-bit + dither Bayer nhẹ để gradient không bị vạch */
    var lut = exact ? null : new Int16Array(32768), BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    if (lut) for (var li = 0; li < 32768; li++) lut[li] = -1;
    function nearestLut(r, g, b) {
      var key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3), v = lut[key];
      if (v >= 0) return v;
      var rr = (r & 248) | 4, gg = (g & 248) | 4, bb = (b & 248) | 4, best = 0, bd = 1e12;
      for (var k = 0; k < pal.length; k++) {
        var dr = rr - pal[k][0], dg = gg - pal[k][1], db = bb - pal[k][2], dd = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
        if (dd < bd) { bd = dd; best = k; }
      }
      lut[key] = best; return best;
    }
    var small = new Uint8Array(w * h), big = scale > 1 ? new Uint8Array(W * H) : null;
    for (var f = 0; f < frames.length; f++) {
      var d = frames[f], p;
      if (exact) {
        for (p = 0; p < w * h; p++) small[p] = nearest(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]);
      } else {
        for (p = 0; p < w * h; p++) {
          var ofs = (BAY[(((p / w) | 0) & 3) * 4 + ((p % w) & 3)] - 7.5) * 0.8;
          var qr = d[p * 4] + ofs, qg = d[p * 4 + 1] + ofs, qb = d[p * 4 + 2] + ofs;
          qr = qr < 0 ? 0 : qr > 255 ? 255 : qr; qg = qg < 0 ? 0 : qg > 255 ? 255 : qg; qb = qb < 0 ? 0 : qb > 255 ? 255 : qb;
          small[p] = nearestLut(qr | 0, qg | 0, qb | 0);
        }
      }
      var px = small;
      if (scale > 1) {
        for (var y = 0; y < H; y++) { var sy = ((y / scale) | 0) * w, o = y * W; for (var x = 0; x < W; x++) big[o + x] = small[sy + ((x / scale) | 0)]; }
        px = big;
      }
      out.put(0x21); out.put(0xF9); out.put(4); out.put(0x04); out.u16(delay); out.put(0); out.put(0);
      out.put(0x2C); out.u16(0); out.u16(0); out.u16(W); out.u16(H); out.put(0);
      lzw(px, minCode, out);
      if (opts.onProgress) opts.onProgress((f + 1) / frames.length);
    }
    out.put(0x3B);
    return out.out();
  }

  root.GIFENC = { encodeGIF: encodeGIF };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.GIFENC;
})(typeof window !== 'undefined' ? window : globalThis);
