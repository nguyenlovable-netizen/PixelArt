/* Liquid Glass: nhấn giữ -> phóng to, kéo từ từ (lò xo), thả -> hít vào ô gần nhất.
 * Không phụ thuộc thư viện. Chỉ chạy vòng rAF khi đang có chuyển động. */
(function (root) {
  'use strict';

  /* ---------- vòng lặp lò xo dùng chung ---------- */
  var active = [], looping = false, last = 0;
  function tick(now) {
    var dt = Math.min(0.034, (now - last) / 1000), next = [], i;
    last = now;
    for (i = 0; i < active.length; i++) if (active[i](dt)) next.push(active[i]);
    active = next;
    if (active.length) requestAnimationFrame(tick); else looping = false;
  }
  function wake(fn) {
    if (active.indexOf(fn) < 0) active.push(fn);
    if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(tick); }
  }
  function spring(x, k, c, e) { return { x: x, v: 0, t: x, k: k, c: c, e: e || 0.05 }; }
  /* trả về true nếu còn đang chuyển động */
  function step(s, dt) {
    var n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, i, a;
    for (i = 0; i < n; i++) { a = -s.k * (s.x - s.t) - s.c * s.v; s.v += a * h; s.x += s.v * h; }
    if (Math.abs(s.v) < s.e * 4 && Math.abs(s.x - s.t) < s.e) { s.x = s.t; s.v = 0; return false; }
    return true;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function jelly(v, scale) { return clamp(Math.abs(v) / (scale || 2600), 0, 0.13); }

  /* ---------- thanh chọn kiểu kính (tab bar, segmented) ---------- */
  /* box: phần tử chứa các nút (position:relative). opt: {item, host, zoom, index, onChange} */
  function glassSwitch(box, opt) {
    var items = [].slice.call(box.querySelectorAll(opt.item));
    var host = opt.host || box, zoom = opt.zoom || 1.14;
    var thumb = document.createElement('i'); thumb.className = 'lg-thumb'; box.insertBefore(thumb, box.firstChild);
    var X = spring(0, 260, 24, 0.05), Z = spring(1, 320, 19, 0.0006);
    var geo = [], tw = 0, idx = opt.index || 0, hot = -1, down = false, pid = null, dirty = true;

    function setHot(i) {
      if (i === hot) return; hot = i;
      for (var j = 0; j < items.length; j++) items[j].classList.toggle('on', j === i);
    }
    function measure() {
      geo = items.map(function (b) { return [b.offsetLeft, b.offsetWidth]; });
      tw = geo.length ? geo[0][1] : 0;
      if (!tw) return;
      thumb.style.width = tw + 'px';
      X.t = geo[idx][0]; if (!down) { X.x = X.t; X.v = 0; }
      draw();
    }
    function nearest(cx) {
      var best = 0, bd = 1e9;
      for (var i = 0; i < geo.length; i++) { var d = Math.abs(geo[i][0] + geo[i][1] / 2 - cx); if (d < bd) { bd = d; best = i; } }
      return best;
    }
    function draw() {
      var s = jelly(X.v), z = Z.x;
      thumb.style.transform = 'translate3d(' + X.x.toFixed(2) + 'px,0,0) scale(' + (z * (1 + s)).toFixed(4) + ',' + (z * (1 - s * 0.7)).toFixed(4) + ')';
      if (down || X.x !== X.t) setHot(nearest(X.x + tw / 2));
    }
    function frame(dt) {
      var a = step(X, dt), b = step(Z, dt);
      draw();
      return a || b;
    }
    function local(clientX) {
      var r = box.getBoundingClientRect(), sc = r.width / (box.offsetWidth || 1);
      return (clientX - r.left) / (sc || 1);
    }
    function follow(clientX) {
      if (!geo.length) return;
      var lo = geo[0][0], hi = geo[geo.length - 1][0] + geo[geo.length - 1][1] - tw;
      X.t = clamp(local(clientX) - tw / 2, lo, hi);
      wake(frame);
    }
    function release(e) {
      if (!down || (e && e.pointerId !== pid)) return;
      down = false;
      try { host.releasePointerCapture(pid); } catch (_) { /* ignore */ }
      var i = nearest(X.t + tw / 2);
      X.k = 300; X.c = 24; Z.t = 1; X.t = geo[i][0];
      host.classList.remove('held'); thumb.classList.remove('held');
      setHot(i);
      if (i !== idx) { idx = i; if (opt.onChange) opt.onChange(i, items[i]); }
      wake(frame);
    }
    host.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || down || !geo.length) return;
      down = true; pid = e.pointerId;
      try { host.setPointerCapture(pid); } catch (_) { /* ignore */ }
      X.k = 170; X.c = 26;               /* kéo: lò xo mềm -> theo ngón tay từ từ, mượt */
      Z.t = zoom;
      host.classList.add('held'); thumb.classList.add('held');
      follow(e.clientX);
    });
    host.addEventListener('pointermove', function (e) { if (down && e.pointerId === pid) follow(e.clientX); });
    host.addEventListener('pointerup', release);
    host.addEventListener('pointercancel', release);
    host.addEventListener('lostpointercapture', release);
    /* bàn phím / trợ năng: click không có toạ độ chạm */
    box.addEventListener('click', function (e) {
      if (e.detail !== 0) return;
      var b = e.target.closest ? e.target.closest(opt.item) : null, i = items.indexOf(b);
      if (i < 0 || i === idx) return;
      idx = i; X.t = geo[i][0]; setHot(i); wake(frame); if (opt.onChange) opt.onChange(i, b);
    });

    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(function () { dirty = true; measure(); }).observe(box);
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    setHot(idx); measure();

    return {
      /* chuyển ô từ code (không bắn onChange) */
      set: function (i) {
        if (i < 0 || i >= items.length) return;
        idx = i; setHot(i);
        if (geo.length) { X.t = geo[i][0]; if (!down) wake(frame); }
      },
      measure: measure
    };
  }

  /* ---------- nút tròn kính: giữ -> phóng to, kéo có đàn hồi, thả -> bật lại ---------- */
  function glassFab(el, onTap) {
    var PX_ = spring(0, 230, 19, 0.05), PY = spring(0, 230, 19, 0.05), Z = spring(1, 320, 17, 0.0006);
    var down = false, pid = null, sx = 0, sy = 0, moved = false, lim = [40, 40, 40, 40], t0 = 0;
    function rb(d, l) { return l * Math.tanh(d / (l * 1.4)); }
    function draw() {
      var sp = jelly(Math.hypot(PX_.v, PY.v), 2200), z = Z.x;
      var ang = Math.atan2(PY.v, PX_.v) * 57.2958;
      el.style.transform = 'translate3d(' + PX_.x.toFixed(2) + 'px,' + PY.x.toFixed(2) + 'px,0) scale(' + z.toFixed(4) + ')' +
        (sp > 0.004 ? ' rotate(' + ang.toFixed(1) + 'deg) scale(' + (1 + sp).toFixed(3) + ',' + (1 - sp * 0.7).toFixed(3) + ') rotate(' + (-ang).toFixed(1) + 'deg)' : '');
    }
    function frame(dt) { var a = step(PX_, dt), b = step(PY, dt), c = step(Z, dt); draw(); return a || b || c; }
    function room(v, cap) { return clamp(v, 4, cap); }
    el.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || down) return;
      down = true; pid = e.pointerId; sx = e.clientX; sy = e.clientY; moved = false; t0 = performance.now();
      try { el.setPointerCapture(pid); } catch (_) { /* ignore */ }
      var st = el.parentNode.getBoundingClientRect(), r = el.getBoundingClientRect();
      /* đã trừ phần nút nở ra khi phóng to để không bị cắt mép */
      lim = [room(r.left - st.left - 10, 70), room(st.right - r.right - 10, 70), room(r.top - st.top - 10, 70), room(st.bottom - r.bottom - 10, 70)];
      el.classList.add('held'); Z.t = 1.38; wake(frame);
    });
    el.addEventListener('pointermove', function (e) {
      if (!down || e.pointerId !== pid) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) > 9) moved = true;
      PX_.t = dx < 0 ? -rb(-dx, lim[0]) : rb(dx, lim[1]);
      PY.t = dy < 0 ? -rb(-dy, lim[2]) : rb(dy, lim[3]);
      wake(frame);
    });
    function end(e, ok) {
      if (!down || e.pointerId !== pid) return;
      down = false;
      try { el.releasePointerCapture(pid); } catch (_) { /* ignore */ }
      var tap = ok && !moved;
      PX_.t = 0; PY.t = 0; Z.t = 1; wake(frame);
      setTimeout(function () { el.classList.remove('held'); }, Math.max(0, 160 - (performance.now() - t0)));
      if (tap && onTap) onTap();
    }
    el.addEventListener('pointerup', function (e) { end(e, true); });
    el.addEventListener('pointercancel', function (e) { end(e, false); });
    el.addEventListener('click', function (e) { if (e.detail === 0 && onTap) onTap(); });
  }

  /* ---------- nhấn giữ phóng to cho nút thường (.pz) ---------- */
  function pressZoom() {
    var cur = [];
    function clear() {
      var now = performance.now();
      cur.splice(0).forEach(function (o) {
        setTimeout(function () { o.el.classList.remove('held'); }, Math.max(0, 150 - (now - o.t)));
      });
    }
    document.addEventListener('pointerdown', function (e) {
      var el = e.target.closest ? e.target.closest('.pz') : null;
      if (!el || el.disabled) return;
      el.classList.add('held'); cur.push({ el: el, t: performance.now() });
    }, { passive: true });
    document.addEventListener('pointerup', clear, { passive: true });
    document.addEventListener('pointercancel', clear, { passive: true });
  }

  root.Glass = { switcher: glassSwitch, fab: glassFab, pressZoom: pressZoom };
})(window);
