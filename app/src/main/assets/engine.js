/* PixelArt engine - thuần JS, không phụ thuộc DOM (chạy được cả trong WebView lẫn Node).
 * Mọi khung hình được vẽ lại từ đầu theo thời gian t (stateless) => render lặp lại giống hệt nhau. */
(function (root) {
  'use strict';
  var TAU = Math.PI * 2;

  /* ---------- Màu ---------- */
  var NAMED = {
    black: '#000000', white: '#ffffff', red: '#ff0000', green: '#00ff00', blue: '#0000ff',
    yellow: '#ffff00', orange: '#ff8800', purple: '#8800ff', pink: '#ff66aa', gray: '#808080',
    grey: '#808080', cyan: '#00ffff', gold: '#ffd84a', transparent: '#00000000'
  };
  var colorCache = new Map();
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rgba(c) {
    if (Array.isArray(c)) return [clamp(c[0] | 0, 0, 255), clamp(c[1] | 0, 0, 255), clamp(c[2] | 0, 0, 255), c.length > 3 ? clamp(c[3], 0, 255) : 255];
    if (typeof c === 'number') return [(c >> 16) & 255, (c >> 8) & 255, c & 255, 255];
    var hit = colorCache.get(c);
    if (hit) return hit;
    var s = String(c).trim().toLowerCase(), r, m;
    if (NAMED[s]) s = NAMED[s];
    if (s.charAt(0) === '#') {
      s = s.slice(1);
      if (s.length === 3 || s.length === 4) s = s.split('').map(function (x) { return x + x; }).join('');
      if (s.length === 6) s += 'ff';
      if (s.length !== 8 || /[^0-9a-f]/.test(s)) throw new Error('Màu không hợp lệ: ' + c);
      r = [parseInt(s.substr(0, 2), 16), parseInt(s.substr(2, 2), 16), parseInt(s.substr(4, 2), 16), parseInt(s.substr(6, 2), 16)];
    } else if ((m = s.match(/^rgba?\(([^)]+)\)/))) {
      var p = m[1].split(',').map(function (x) { return parseFloat(x); });
      r = [p[0] | 0, p[1] | 0, p[2] | 0, p.length > 3 ? Math.round(p[3] * 255) : 255];
    } else throw new Error('Màu không hợp lệ: ' + c);
    colorCache.set(c, r);
    return r;
  }
  function toHex(c) {
    c = rgba(c);
    return '#' + [0, 1, 2].map(function (i) { return ('0' + c[i].toString(16)).slice(-2); }).join('');
  }
  function mix(a, b, t) {
    a = rgba(a); b = rgba(b); t = clamp(t, 0, 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t].map(Math.round);
  }
  function ramp(colors, t) {
    var n = colors.length - 1;
    if (n < 1) return rgba(colors[0]);
    t = clamp(t, 0, 1) * n;
    var i = Math.min(n - 1, Math.floor(t));
    return mix(colors[i], colors[i + 1], t - i);
  }
  function hsl(h, s, l, a) {
    h = ((h % 360) + 360) % 360; if (s > 1) s /= 100; if (l > 1) l /= 100;
    var k = function (n) { return (n + h / 30) % 12; };
    var q = s * Math.min(l, 1 - l);
    var f = function (n) { return l - q * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); };
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255), a === undefined ? 255 : a];
  }
  function alpha(c, a) { c = rgba(c); return [c[0], c[1], c[2], clamp(a <= 1 ? a * 255 : a, 0, 255)]; }
  function lighten(c, t) { return mix(c, '#ffffff', t); }
  function darken(c, t) { return mix(c, '#000000', t); }

  /* ---------- Ngẫu nhiên có seed + noise ---------- */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rng(seed) {
    var r = mulberry32(seed === undefined ? 1 : Math.floor(seed * 1000) + 7);
    r.range = function (a, b) { return a + (b - a) * r(); };
    r.int = function (a, b) { return Math.floor(a + (b - a + 1) * r()); };
    r.pick = function (arr) { return arr[Math.floor(r() * arr.length)]; };
    r.chance = function (p) { return r() < p; };
    return r;
  }
  function hash3(x, y, z) {
    var h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function sm(t) { return t * t * (3 - 2 * t); }
  function noise(x, y, z) {
    y = y || 0; z = z || 0;
    var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    var xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
    function l(a, b, t) { return a + (b - a) * t; }
    var c00 = l(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), xf);
    var c10 = l(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), xf);
    var c01 = l(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), xf);
    var c11 = l(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), xf);
    return l(l(c00, c10, yf), l(c01, c11, yf), zf);
  }
  function fbm(x, y, z, oct) {
    var v = 0, a = 0.5, f = 1, n = oct || 4, sum = 0;
    for (var i = 0; i < n; i++) { v += a * noise(x * f, (y || 0) * f, (z || 0) * f); sum += a; a *= 0.5; f *= 2; }
    return v / sum;
  }
  var ease = {
    linear: function (t) { return t; },
    in: function (t) { return t * t; },
    out: function (t) { return 1 - (1 - t) * (1 - t); },
    inOut: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    smooth: function (t) { return t * t * (3 - 2 * t); },
    bounce: function (t) {
      var n = 7.5625, d = 2.75;
      if (t < 1 / d) return n * t * t;
      if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
      if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
      return n * (t -= 2.625 / d) * t + 0.984375;
    }
  };

  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) { return (v + 0.5) / 16; });
  var spriteCache = new Map();

  /* ---------- Gfx: bộ đệm RGBA w*h + các lệnh vẽ ---------- */
  function Gfx(w, h) {
    this.w = w; this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
    this.ox = 0; this.oy = 0; this.blend = 'normal';
    this.f = 0; this.t = 0; this.sec = 0; this.fps = 12; this.frames = 1; this.duration = 1;
  }
  var P = Gfx.prototype;

  P.cam = function (x, y) { this.ox = Math.round(x || 0); this.oy = Math.round(y || 0); return this; };
  P.mode = function (m) { this.blend = m || 'normal'; return this; };
  P.clear = function (c) {
    var k = rgba(c === undefined ? '#000000' : c), d = this.data;
    for (var i = 0; i < d.length; i += 4) { d[i] = k[0]; d[i + 1] = k[1]; d[i + 2] = k[2]; d[i + 3] = k[3]; }
    return this;
  };
  P.get = function (x, y) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0];
    var i = (y * this.w + x) * 4, d = this.data;
    return [d[i], d[i + 1], d[i + 2], d[i + 3]];
  };
  /* điểm ảnh cơ bản: c = [r,g,b,a] đã parse */
  P._p = function (x, y, c) {
    x = Math.floor(x) + this.ox; y = Math.floor(y) + this.oy;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    var a = c[3];
    if (a <= 0) return;
    var i = (y * this.w + x) * 4, d = this.data, b = this.blend, k = a / 255;
    if (b === 'normal') {
      if (a >= 255) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; return; }
      var da = d[i + 3] / 255, oa = k + da * (1 - k);
      if (oa <= 0) return;
      d[i] = (c[0] * k + d[i] * da * (1 - k)) / oa;
      d[i + 1] = (c[1] * k + d[i + 1] * da * (1 - k)) / oa;
      d[i + 2] = (c[2] * k + d[i + 2] * da * (1 - k)) / oa;
      d[i + 3] = oa * 255;
    } else if (b === 'add') {
      d[i] += c[0] * k; d[i + 1] += c[1] * k; d[i + 2] += c[2] * k; if (d[i + 3] < a) d[i + 3] = a;
    } else if (b === 'multiply') {
      d[i] *= 1 + (c[0] / 255 - 1) * k; d[i + 1] *= 1 + (c[1] / 255 - 1) * k; d[i + 2] *= 1 + (c[2] / 255 - 1) * k;
    } else if (b === 'screen') {
      d[i] = 255 - (255 - d[i]) * (255 - c[0] * k) / 255;
      d[i + 1] = 255 - (255 - d[i + 1]) * (255 - c[1] * k) / 255;
      d[i + 2] = 255 - (255 - d[i + 2]) * (255 - c[2] * k) / 255;
    }
  };
  P.px = function (x, y, c) { this._p(x, y, rgba(c)); return this; };
  P.rect = function (x, y, w, h, c) {
    c = rgba(c); x = Math.floor(x); y = Math.floor(y);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this._p(x + i, y + j, c);
    return this;
  };
  P.strokeRect = function (x, y, w, h, c) {
    this.rect(x, y, w, 1, c); this.rect(x, y + h - 1, w, 1, c);
    this.rect(x, y, 1, h, c); this.rect(x + w - 1, y, 1, h, c); return this;
  };
  P.line = function (x0, y0, x1, y1, c, th) {
    c = rgba(c); th = th || 1;
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), r = th / 2;
    for (var i = 0; i <= n; i++) {
      var x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      if (th <= 1) this._p(x, y, c); else this._disc(x, y, r, c);
    }
    return this;
  };
  P.path = function (pts, c, th) {
    for (var i = 0; i < pts.length - 1; i++) this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c, th);
    return this;
  };
  P._disc = function (cx, cy, r, c) {
    if (r < 1) { this._p(cx, cy, c); return; }
    var r2 = r * r, x0 = Math.floor(cx - r), x1 = Math.ceil(cx + r), y0 = Math.floor(cy - r), y1 = Math.ceil(cy + r);
    for (var y = y0; y <= y1; y++) {
      var dy = y + 0.5 - cy;
      for (var x = x0; x <= x1; x++) {
        var dx = x + 0.5 - cx;
        if (dx * dx + dy * dy <= r2) this._p(x, y, c);
      }
    }
  };
  P.circle = function (cx, cy, r, c) { this._disc(cx, cy, r, rgba(c)); return this; };
  P.ring = function (cx, cy, r, c, th) {
    c = rgba(c); th = th || 1;
    var ro = r + 0.5, ri = Math.max(0, r - th + 0.5);
    for (var y = Math.floor(cy - ro); y <= Math.ceil(cy + ro); y++)
      for (var x = Math.floor(cx - ro); x <= Math.ceil(cx + ro); x++) {
        var dx = x + 0.5 - cx, dy = y + 0.5 - cy, d2 = dx * dx + dy * dy;
        if (d2 <= ro * ro && d2 >= ri * ri) this._p(x, y, c);
      }
    return this;
  };
  P.ellipse = function (cx, cy, rx, ry, c, rot) {
    c = rgba(c); rot = rot || 0;
    var cs = Math.cos(rot), sn = Math.sin(rot), R = Math.max(rx, ry) + 1;
    for (var y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++)
      for (var x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
        var dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        var u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry;
        if (u * u + v * v <= 1) this._p(x, y, c);
      }
    return this;
  };
  P.poly = function (pts, c) {
    c = rgba(c);
    var minY = Infinity, maxY = -Infinity, i;
    for (i = 0; i < pts.length; i++) { minY = Math.min(minY, pts[i][1]); maxY = Math.max(maxY, pts[i][1]); }
    for (var y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      var yy = y + 0.5, xs = [];
      for (i = 0; i < pts.length; i++) {
        var a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + (yy - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort(function (p, q) { return p - q; });
      for (i = 0; i + 1 < xs.length; i += 2)
        for (var x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this._p(x, y, c);
    }
    return this;
  };
  /* gradient có dither Bayer: colors = mảng màu; o.dir 'v'|'h'|'r'; o.levels số bậc */
  P.grad = function (x, y, w, h, colors, o) {
    o = o || {}; var dir = o.dir || 'v', L = o.levels || 6, dith = o.dither !== false;
    x = Math.floor(x); y = Math.floor(y);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var t;
      if (dir === 'v') t = (j + 0.5) / h;
      else if (dir === 'h') t = (i + 0.5) / w;
      else t = clamp(Math.hypot((i + 0.5 - w / 2) / (w / 2), (j + 0.5 - h / 2) / (h / 2)), 0, 1);
      var v = t * (L - 1), lo = Math.floor(v), fr = v - lo;
      var idx = lo + (dith ? (fr > BAYER[((j + y) & 3) * 4 + ((i + x) & 3)] ? 1 : 0) : Math.round(fr));
      this._p(x + i, y + j, ramp(colors, idx / (L - 1)));
    }
    return this;
  };
  P.vgrad = function (x, y, w, h, c1, c2, o) { return this.grad(x, y, w, h, [c1, c2], o); };
  P.dither = function (x, y, w, h, c, amount) {
    c = rgba(c); x = Math.floor(x); y = Math.floor(y);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++)
      if (amount > BAYER[((j + y) & 3) * 4 + ((i + x) & 3)]) this._p(x + i, y + j, c);
    return this;
  };
  /* ánh sáng phát quang cộng dồn (additive), steps>0 => bậc sáng kiểu pixel */
  P.glow = function (cx, cy, r, c, intensity, steps) {
    c = rgba(c); intensity = intensity === undefined ? 1 : intensity; steps = steps === undefined ? 5 : steps;
    var old = this.blend; this.blend = 'add';
    for (var y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (var x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        var d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
        if (d >= 1) continue;
        var v = (1 - d); v = v * v;
        if (steps > 0) v = Math.round(v * steps) / steps;
        this._p(x, y, [c[0], c[1], c[2], clamp(v * intensity * c[3], 0, 255)]);
      }
    this.blend = old; return this;
  };
  /* sprite từ chuỗi: rows (mảng string hoặc string nhiều dòng), pal = {ký tự: màu}.
   * o: {flip, flipY, scale, rot(rad), center, ax, ay, alpha, solid, outline, tint:[màu,0..1]} */
  P.sprite = function (x, y, rows, pal, o) {
    o = o || {};
    var key = Array.isArray(rows) ? rows.join('\n') : String(rows);
    var grid = spriteCache.get(key);
    if (!grid) { grid = key.split('\n').map(function (r) { return r.split(''); }); spriteCache.set(key, grid); }
    var H = grid.length, W = 0, j, i;
    for (j = 0; j < H; j++) W = Math.max(W, grid[j].length);
    if (o.outline) {
      var oc = o.outline, o2 = {};
      for (var kk in o) o2[kk] = o[kk];
      o2.outline = null; o2.solid = oc;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { this.sprite(x + d[0], y + d[1], rows, pal, o2); }, this);
    }
    var s = o.scale || 1, rot = o.rot || 0, fx = o.flip ? -1 : 1, fy = o.flipY ? -1 : 1;
    var ax = o.ax !== undefined ? o.ax : (o.center ? W / 2 : 0), ay = o.ay !== undefined ? o.ay : (o.center ? H / 2 : 0);
    var cs = Math.cos(rot), sn = Math.sin(rot);
    var rad = Math.hypot(Math.max(ax, W - ax), Math.max(ay, H - ay)) * s + 1;
    var palc = {}, ch;
    for (ch in pal) palc[ch] = rgba(pal[ch]);
    var solid = o.solid ? rgba(o.solid) : null, tint = o.tint ? [rgba(o.tint[0]), o.tint[1]] : null, al = o.alpha === undefined ? 1 : o.alpha;
    var X0 = Math.max(Math.floor(x - rad), -this.ox - 1), X1 = Math.min(Math.ceil(x + rad), this.w - this.ox);
    var Y0 = Math.max(Math.floor(y - rad), -this.oy - 1), Y1 = Math.min(Math.ceil(y + rad), this.h - this.oy);
    for (var Y = Y0; Y <= Y1; Y++) for (var X = X0; X <= X1; X++) {
      var dx = X + 0.5 - x, dy = Y + 0.5 - y;
      var u = (cs * dx + sn * dy) / s, v = (-sn * dx + cs * dy) / s;
      var gx = Math.floor(fx * u + ax), gy = Math.floor(fy * v + ay);
      if (gx < 0 || gy < 0 || gy >= H || gx >= grid[gy].length) continue;
      var col = palc[grid[gy][gx]];
      if (!col || col[3] === 0) continue;
      if (solid) col = solid;
      else if (tint) col = mix(col, tint[0], tint[1]);
      if (al < 1) col = [col[0], col[1], col[2], col[3] * al];
      this._p(X, Y, col);
    }
    return this;
  };
  /* ống mềm (rồng, rắn, đuôi, xúc tu): pts = [[x,y],...] từ đuôi -> đầu.
   * o: {r0, r1, ramp:[tối..sáng], light:[x,y], spikes:{color,len,every}} */
  P.tube = function (pts, o) {
    o = o || {};
    var n = pts.length, rp = (o.ramp || ['#1b4332', '#2d6a4f', '#52b788', '#b7e4c7']).map(rgba);
    var lx = (o.light || [-0.3, -0.9])[0], ly = (o.light || [-0.3, -0.9])[1], ll = Math.hypot(lx, ly) || 1; lx /= ll; ly /= ll;
    for (var i = 0; i < n; i++) {
      var t = n > 1 ? i / (n - 1) : 0;
      var r = typeof o.radius === 'function' ? o.radius(t, i) : (o.r0 === undefined ? 3 : o.r0) + ((o.r1 === undefined ? 3 : o.r1) - (o.r0 === undefined ? 3 : o.r0)) * t;
      if (o.spikes && i % (o.spikes.every || 3) === 0) {
        var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        var tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1, nx = ty / tl, ny = -tx / tl;
        if (ny > 0) { nx = -nx; ny = -ny; }
        var sl = (o.spikes.len || 3) * (0.5 + t);
        this.poly([[pts[i][0] - tx / tl * 1.2 + nx * r * 0.7, pts[i][1] - ty / tl * 1.2 + ny * r * 0.7],
          [pts[i][0] + tx / tl * 1.2 + nx * r * 0.7, pts[i][1] + ty / tl * 1.2 + ny * r * 0.7],
          [pts[i][0] + nx * (r + sl) - tx / tl * 1.5, pts[i][1] + ny * (r + sl) - ty / tl * 1.5]], o.spikes.color || '#ffb703');
      }
      this._disc(pts[i][0], pts[i][1], r, rp[0]);
      for (var k = 1; k < rp.length; k++) {
        var rr = r * (1 - 0.24 * k);
        if (rr < 0.6) break;
        this._disc(pts[i][0] + lx * r * 0.2 * k, pts[i][1] + ly * r * 0.2 * k, rr, rp[k]);
      }
    }
    return this;
  };
  /* hạt không trạng thái, lặp mượt. fn(p) với p = {i, age(0..1), life, sec, r1..r4 ngẫu nhiên cố định cho mỗi hạt-chu kỳ}
   * Chọn life sao cho (thời lượng / life) là số nguyên để vòng lặp khít. */
  P.particles = function (o, fn) {
    var n = o.n || 30, life = o.life || 1, seed = o.seed || 1;
    var sec = o.t !== undefined ? o.t : this.sec;
    var K = Math.max(1, Math.round((this.duration || 1e6) / life));
    for (var i = 0; i < n; i++) {
      var u = sec / life + i / n, cyc = Math.floor(u), age = u - cyc;
      var cm = ((cyc % K) + K) % K;
      var r = mulberry32(Math.imul(seed * 9973 + i * 7919 + cm * 104729, 2654435761));
      fn({ i: i, age: age, life: life, sec: sec, r1: r(), r2: r(), r3: r(), r4: r() });
    }
    return this;
  };
  var FIRE = ['#fff6c8', '#ffd23f', '#ff8c1a', '#e63b12', '#7a1a12', '#2b1214'];
  /* phun lửa: {x,y,dx,dy,len,spread,n,life,size,ramp,seed,wobble,smoke} */
  P.fire = function (o) {
    var dx = o.dx === undefined ? 1 : o.dx, dy = o.dy === undefined ? 0 : o.dy, dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    var nx = -dy, ny = dx, len = o.len || 30, spread = o.spread === undefined ? 6 : o.spread, size = o.size || 3.2;
    var rp = o.ramp || FIRE, wob = o.wobble === undefined ? 1 : o.wobble, self = this;
    var old = this.blend;
    this.particles({ n: o.n || 60, life: o.life || 0.6, seed: o.seed || 5, t: o.t }, function (p) {
      var a = p.age, d = a * len * (0.75 + 0.25 * p.r1);
      var side = (p.r2 - 0.5) * 2 * spread * Math.pow(a, 0.8) + Math.sin(p.sec * 14 + p.r3 * TAU) * wob * a * 2.2;
      var X = o.x + dx * d + nx * side, Y = o.y + dy * d + ny * side - (o.rise || 0) * a * a * len;
      var s = size * (1 - a * 0.8) * (0.65 + 0.35 * p.r4), col = ramp(rp, Math.pow(a, 0.9));
      self.blend = a < 0.5 ? 'add' : 'normal';
      self._disc(X, Y, s, [col[0], col[1], col[2], 255 * (1 - a * a) * (a < 0.5 ? 0.42 : 0.7)]);
    });
    this.blend = old; return this;
  };
  /* ---------- Hậu kỳ ---------- */
  P.bloom = function (threshold, radius, strength) {
    threshold = threshold === undefined ? 190 : threshold; radius = radius || 3; strength = strength === undefined ? 0.6 : strength;
    var w = this.w, h = this.h, d = this.data, n = w * h, a = new Float32Array(n * 3), b = new Float32Array(n * 3), i, j, c, k;
    for (i = 0; i < n; i++) {
      var lum = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
      if (lum > threshold) { var wgt = (lum - threshold) / (255 - threshold + 1); a[i * 3] = d[i * 4] * wgt; a[i * 3 + 1] = d[i * 4 + 1] * wgt; a[i * 3 + 2] = d[i * 4 + 2] * wgt; }
    }
    for (var pass = 0; pass < 2; pass++) {
      for (j = 0; j < h; j++) for (i = 0; i < w; i++) for (c = 0; c < 3; c++) {
        var s = 0, cnt = 0;
        for (k = -radius; k <= radius; k++) { var xx = i + k; if (xx >= 0 && xx < w) { s += a[(j * w + xx) * 3 + c]; cnt++; } }
        b[(j * w + i) * 3 + c] = s / (2 * radius + 1);
      }
      for (j = 0; j < h; j++) for (i = 0; i < w; i++) for (c = 0; c < 3; c++) {
        var s2 = 0;
        for (k = -radius; k <= radius; k++) { var yy = j + k; if (yy >= 0 && yy < h) s2 += b[(yy * w + i) * 3 + c]; }
        a[(j * w + i) * 3 + c] = s2 / (2 * radius + 1);
      }
    }
    for (i = 0; i < n; i++) for (c = 0; c < 3; c++) d[i * 4 + c] += a[i * 3 + c] * strength * 2.2;
    return this;
  };
  P.vignette = function (strength) {
    strength = strength === undefined ? 0.4 : strength;
    var w = this.w, h = this.h, d = this.data;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var dd = Math.hypot((x + 0.5) / w - 0.5, (y + 0.5) / h - 0.5) / 0.7071;
      var f = 1 - strength * sm(clamp((dd - 0.35) / 0.75, 0, 1)), i = (y * w + x) * 4;
      d[i] *= f; d[i + 1] *= f; d[i + 2] *= f;
    }
    return this;
  };
  P.scanlines = function (strength) {
    strength = strength === undefined ? 0.15 : strength;
    for (var y = 1; y < this.h; y += 2) for (var x = 0; x < this.w; x++) {
      var i = (y * this.w + x) * 4; this.data[i] *= 1 - strength; this.data[i + 1] *= 1 - strength; this.data[i + 2] *= 1 - strength;
    }
    return this;
  };
  P.posterize = function (levels) {
    var st = 255 / ((levels || 6) - 1), d = this.data;
    for (var i = 0; i < d.length; i += 4) { d[i] = Math.round(d[i] / st) * st; d[i + 1] = Math.round(d[i + 1] / st) * st; d[i + 2] = Math.round(d[i + 2] / st) * st; }
    return this;
  };
  /* ép về bảng màu cố định (kiểu retro) */
  P.palette = function (colors) {
    var pal = colors.map(rgba), d = this.data;
    for (var i = 0; i < d.length; i += 4) {
      var best = 0, bd = 1e9;
      for (var k = 0; k < pal.length; k++) {
        var dr = d[i] - pal[k][0], dg = d[i + 1] - pal[k][1], db = d[i + 2] - pal[k][2], dist = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
        if (dist < bd) { bd = dist; best = k; }
      }
      d[i] = pal[best][0]; d[i + 1] = pal[best][1]; d[i + 2] = pal[best][2];
    }
    return this;
  };

  /* ---------- Biên dịch + render cảnh ---------- */
  var SHADOW = ['window', 'document', 'Android', 'fetch', 'XMLHttpRequest', 'localStorage', 'sessionStorage', 'WebSocket',
    'globalThis', 'self', 'parent', 'top', 'navigator', 'indexedDB', 'importScripts', 'Worker', 'location'];

  function makeMath(getRand) {
    var M = {}, names = Object.getOwnPropertyNames(Math);
    names.forEach(function (n) { M[n] = Math[n]; });
    M.random = getRand;
    return M;
  }

  function compile(code, ov) {
    var meta = { w: 128, h: 128, fps: 12, frames: 48, scale: 4, bg: '#000000' };
    var frameRand = mulberry32(1);
    var api = {
      meta: function (o) { for (var k in o) meta[k] = o[k]; return meta; },
      rng: rng, noise: noise, fbm: fbm, mix: mix, ramp: ramp, hsl: hsl, rgba: rgba, alpha: alpha,
      lighten: lighten, darken: darken, ease: ease, clamp: clamp, TAU: TAU, PI: Math.PI,
      lerp: function (a, b, t) { return a + (b - a) * t; },
      Math: makeMath(function () { return frameRand(); })
    };
    var names = Object.keys(api), vals = names.map(function (k) { return api[k]; });
    var body = '"use strict";\n' + code + '\n;return {draw: typeof draw === "function" ? draw : null, setup: typeof setup === "function" ? setup : null};';
    var fn = Function.apply(null, names.concat(SHADOW).concat([body]));
    var shadowVals = SHADOW.map(function () { return undefined; });
    var res = fn.apply(undefined, vals.concat(shadowVals));
    if (ov) { if (ov.fps) meta.fps = ov.fps; if (ov.scale) meta.scale = ov.scale; }
    if (!res.draw) throw new Error('Thiếu hàm draw(g, t, f). Code phải có: function draw(g, t, f) { ... }');
    meta.w = clamp(meta.w | 0, 8, 512); meta.h = clamp(meta.h | 0, 8, 512);
    meta.fps = clamp(meta.fps || 12, 1, 60); meta.frames = clamp(meta.frames | 0, 1, 600);
    meta.scale = clamp(meta.scale | 0 || 1, 1, 16);
    var g = new Gfx(meta.w, meta.h);
    g.fps = meta.fps; g.frames = meta.frames; g.duration = meta.frames / meta.fps;
    var inited = false;
    return {
      meta: meta,
      /* trả về Uint8ClampedArray RGBA (bản sao) của khung f */
      frame: function (f) {
        g.f = f; g.t = f / meta.frames; g.sec = f / meta.fps;
        g.ox = 0; g.oy = 0; g.blend = 'normal';
        frameRand = mulberry32(1000 + f * 31);
        g.clear(meta.bg === 'transparent' ? [0, 0, 0, 0] : meta.bg);
        if (!inited) { inited = true; if (res.setup) res.setup(g); }
        res.draw(g, g.t, f);
        return new Uint8ClampedArray(g.data);
      }
    };
  }

  root.PX = {
    Gfx: Gfx, compile: compile, rgba: rgba, toHex: toHex, mix: mix, ramp: ramp, hsl: hsl, noise: noise, fbm: fbm, rng: rng, ease: ease,
    FIRE: FIRE
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PX;
})(typeof window !== 'undefined' ? window : globalThis);
