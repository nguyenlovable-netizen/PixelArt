// RỒNG PHUN LỬA v2 — 192x192, 6 giây, lặp mượt, siêu chi tiết
// Rồng có cánh vỗ, chân vuốt, bờm, sừng cong, râu; bay lượn lên-xuống, lao-bổ-vút lên; lửa 3 lớp.
// Nền: trăng + sao băng + dơi + rồng xa + 3 lớp núi (có lâu đài & rừng thông) + sương + mây.
meta({ w: 192, h: 192, fps: 12, frames: 72, scale: 4, bg: '#050816' });

const W = 192;
let stars = [];
let bats = [];

function setup(g) {
  const r = rng(7);
  for (let i = 0; i < 170; i++) stars.push({ x: r.int(0, W - 1), y: r.int(0, 112), ph: r(), s: r() });
  const b = rng(21);
  for (let i = 0; i < 8; i++) bats.push({ x: r.int(0, W - 1), y: 14 + b() * 70, ph: b() * TAU, m: 1 + (i % 2) });
}

// chiều cao đường núi tại cột x (màn hình)
function ridgeH(x, base, amp, shift) {
  const u = (x + shift) * TAU / W;
  return Math.floor(base - amp * (0.5 + 0.28 * Math.sin(u * 2 + 1) + 0.16 * Math.sin(u * 5 + 2) + 0.08 * Math.sin(u * 11)));
}

function ridge(g, base, amp, shift, colors, rim, pine) {
  for (let x = 0; x < W; x++) {
    const y = ridgeH(x, base, amp, shift);
    g.rect(x, y, 1, 192 - y, colors[0]);
    g.px(x, y, rim);
    g.dither(x, y + 1, 1, 7, colors[1], 0.5);
    if (pine) {
      const wx = ((Math.floor(x + shift) % W) + W) % W;
      if ((wx * 37) % 9 === 0) {
        const ph = 7 + (wx % 6);
        for (let j = 0; j < ph; j++) {
          const w = Math.floor(j / 2.4);
          g.rect(x - w, y - ph + j + 1, 2 * w + 1, 1, j % 3 === 0 ? pine[1] : pine[0]);
        }
        g.px(x, y - ph, pine[1]);
      }
    }
  }
}

function cloud(g, x, y, s, c) {
  g.ellipse(x, y, 14 * s, 3.4 * s, c);
  g.ellipse(x - 8 * s, y + 1, 9 * s, 2.8 * s, c);
  g.ellipse(x + 9 * s, y + 1, 10 * s, 3 * s, c);
  g.ellipse(x + 1 * s, y - 2 * s, 8 * s, 2.4 * s, c);
}

function castle(g, t, sx, base) {
  const dark = '#120d33', mid = '#251a55', rim = '#4a3a8a', win = '#ffcf5a';
  for (const ox of [0, -W]) {
    const x = sx + ox;
    if (x < -20 || x > W + 20) continue;
    g.rect(x - 9, base - 14, 5, 22, dark);   // tháp trái
    g.rect(x + 4, base - 18, 5, 26, dark);   // tháp phải
    g.rect(x - 4, base - 10, 8, 18, mid);    // sảnh
    g.poly([[x - 10, base - 14], [x - 6.5, base - 21], [x - 3, base - 14]], '#2c1f66');
    g.poly([[x + 3, base - 18], [x + 6.5, base - 26], [x + 10, base - 18]], '#2c1f66');
    g.rect(x - 4, base - 11, 8, 1, rim);
    g.px(x - 7, base - 14, rim); g.px(x + 6, base - 18, rim);
    const fl = Math.sin(t * TAU * 6 + sx) > 0 ? win : '#ff9f1c';
    g.px(x - 7, base - 9, fl); g.px(x + 6, base - 12, win); g.px(x + 6, base - 6, fl);
    g.px(x - 1, base - 6, win); g.px(x + 1, base - 6, fl);
  }
}

// cánh: S = vai, ph = pha vỗ, sc = tỉ lệ, far = cánh xa (tối hơn)
function wing(g, S, ph, sc, far) {
  const mem = far ? [64, 16, 46, 240] : [158, 30, 62, 245];
  const fold = far ? [96, 26, 66, 255] : [214, 70, 70, 255];
  const bone = far ? '#b98532' : '#ffd166';
  const edge = far ? '#d0604f' : '#ffb35a';
  const base = -1.25;
  const A = base + 1.55 * Math.sin(ph);
  const A2 = base + 1.55 * Math.sin(ph - 0.55);
  const A3 = base + 1.55 * Math.sin(ph - 1.0);
  const E = [S[0] + Math.cos(A) * 22 * sc, S[1] + Math.sin(A) * 22 * sc];
  const d2 = A2 - 0.35;
  const Wr = [E[0] + Math.cos(d2) * 20 * sc, E[1] + Math.sin(d2) * 20 * sc];
  const d3 = A3 - 0.35;
  const lens = [34, 40, 35, 26];
  const tips = [];
  for (let k = 0; k < 4; k++) {
    const a = d3 - 0.22 - k * 0.43;
    tips.push([Wr[0] + Math.cos(a) * lens[k] * sc, Wr[1] + Math.sin(a) * lens[k] * sc]);
  }
  const B = [S[0] - 16 * sc, S[1] + 8 * sc];
  const mids = [];
  for (let k = 0; k < 3; k++) {
    const mx = (tips[k][0] + tips[k + 1][0]) / 2, my = (tips[k][1] + tips[k + 1][1]) / 2;
    mids.push([mx + (Wr[0] - mx) * 0.2, my + (Wr[1] - my) * 0.2]);
  }
  const bm = [(tips[3][0] + B[0]) / 2 + (Wr[0] - B[0]) * 0.08, (tips[3][1] + B[1]) / 2 + (Wr[1] - B[1]) * 0.08];
  // màng
  g.poly([S, E, Wr], mem);
  for (let k = 0; k < 3; k++) {
    g.poly([Wr, tips[k], mids[k]], mem);
    g.poly([Wr, mids[k], tips[k + 1]], mem);
  }
  g.poly([S, Wr, tips[3]], mem);
  g.poly([S, tips[3], bm], mem);
  g.poly([S, bm, B], mem);
  // nếp màng sáng
  for (let k = 0; k < 3; k++) g.line(Wr[0], Wr[1], mids[k][0], mids[k][1], fold, 1);
  g.line(S[0], S[1], bm[0], bm[1], fold, 1);
  // viền cánh
  for (let k = 0; k < 3; k++) {
    g.line(tips[k][0], tips[k][1], mids[k][0], mids[k][1], edge, 1);
    g.line(mids[k][0], mids[k][1], tips[k + 1][0], tips[k + 1][1], edge, 1);
  }
  g.line(tips[3][0], tips[3][1], bm[0], bm[1], edge, 1);
  g.line(bm[0], bm[1], B[0], B[1], edge, 1);
  // xương
  g.line(S[0], S[1], E[0], E[1], bone, far ? 2 : 3);
  g.line(E[0], E[1], Wr[0], Wr[1], bone, 2);
  for (let k = 0; k < 4; k++) g.line(Wr[0], Wr[1], tips[k][0], tips[k][1], bone, 1);
  g.circle(Wr[0], Wr[1], 1.6, far ? '#ffcf6b' : '#fff1c1');
  g.px(Wr[0] - 1, Wr[1] - 3, '#ffffff');
}

function draw(g, t, f) {
  const ph = t * TAU * 6;   // nhịp vỗ cánh: 6 lần / vòng

  // ================= TRỜI ĐÊM =================
  g.grad(0, 0, W, 150, ['#04061a', '#0a0f2e', '#1a1650', '#3a2268', '#8a3c74'], { levels: 10 });
  g.mode('add');
  g.glow(40, 44, 46, '#4a2a9a', 0.10, 5);
  g.glow(120, 70, 40, '#2a3a9a', 0.08, 5);
  g.mode('normal');

  // sao nhấp nháy
  for (const s of stars) {
    const tw = 0.5 + 0.5 * Math.sin(t * TAU * (1 + Math.floor(s.s * 3)) + s.ph * TAU);
    const col = s.s > 0.8 ? (tw > 0.55 ? '#ffe9b0' : '#a89a70') : (tw > 0.55 ? '#ffffff' : '#7f87c9');
    g.px(s.x, s.y, col);
    if (s.s > 0.94 && tw > 0.7) {
      g.px(s.x - 1, s.y, '#8c94d8'); g.px(s.x + 1, s.y, '#8c94d8');
      g.px(s.x, s.y - 1, '#8c94d8'); g.px(s.x, s.y + 1, '#8c94d8');
    }
  }

  // sao băng (một lần mỗi vòng)
  if (t > 0.08 && t < 0.26) {
    const p = (t - 0.08) / 0.18;
    const sx = 20 + p * 100, sy = 8 + p * 46;
    for (let k = 0; k < 14; k++) {
      const a = Math.max(0, 1 - k / 14) * 255 * (1 - p * 0.4);
      g.px(sx - k * 1.6, sy - k * 0.74, [255, 245, 220, a]);
    }
    g.px(sx, sy, '#ffffff');
  }

  // trăng
  g.glow(150, 34, 44, '#ffe9a8', 0.38, 8);
  g.circle(150, 34, 13, '#f2dc98');
  g.circle(153, 31, 11, '#fff1c1');
  g.circle(155, 29, 8, '#fffbe6');
  g.circle(145, 38, 3, '#e0c986'); g.circle(152, 41, 2, '#e6d08f'); g.circle(144, 30, 2, '#e8d391');
  g.circle(157, 36, 1.4, '#e3cd8c');

  // rồng xa (bóng) bay ngược chiều
  {
    const hx = 250 - t * 330, hy = 54 + Math.sin(t * TAU * 2) * 5;
    const dp = [];
    for (let i = 0; i < 16; i++) dp.push([hx + i * 2.8, hy + Math.sin(i * 0.5 - t * TAU * 4) * 2.2 + i * 0.1]);
    g.tube(dp, { r0: 1.8, r1: 0.4, ramp: ['#0e0a2a', '#171046', '#241a5a'], light: [0, -1] });
    const fl = Math.sin(t * TAU * 4);
    const wx = hx + 14, wy = hy - 1;
    g.poly([[wx, wy], [wx + 4, wy - 10 - fl * 5], [wx + 12, wy - 4 - fl * 8], [wx + 8, wy + 1]], '#140e38');
    g.poly([[wx + 14, wy + 1], [wx + 18, wy - 8 - fl * 5], [wx + 25, wy - 2 - fl * 7], [wx + 21, wy + 2]], '#110c32');
    g.px(hx - 1, hy - 1, '#c1121f');
  }

  // dơi
  for (const b of bats) {
    const bx = (((b.x - t * W * b.m) % W) + W) % W;
    const by = b.y + Math.sin(t * TAU * 3 + b.ph) * 3;
    const fl = Math.sin(t * TAU * 12 + b.ph * 3) > 0;
    const c = '#0a0826';
    g.px(bx, by, c); g.px(bx, by + 1, c);
    g.px(bx - 1, by + (fl ? -1 : 0), c); g.px(bx - 2, by + (fl ? -2 : 1), c); g.px(bx - 3, by + (fl ? -2 : 1), c);
    g.px(bx + 1, by + (fl ? -1 : 0), c); g.px(bx + 2, by + (fl ? -2 : 1), c); g.px(bx + 3, by + (fl ? -2 : 1), c);
  }

  // mây trôi (lặp: dịch đúng W px)
  const cs = t * W;
  for (let k = 0; k < 2; k++) {
    const off = -cs + k * W;
    cloud(g, 36 + off, 44, 1.1, [60, 52, 110, 150]);
    cloud(g, 130 + off, 62, 0.9, [78, 62, 120, 130]);
    cloud(g, 88 + off, 30, 0.7, [70, 60, 118, 110]);
    cloud(g, 170 + off, 86, 0.8, [90, 60, 120, 100]);
  }

  // ================= NÚI 3 LỚP =================
  ridge(g, 140, 50, t * W * 1, ['#2b2057', '#3a2a6b'], '#7a5aac', null);
  ridge(g, 158, 42, t * W * 2, ['#1a1440', '#241a55'], '#4f3f8c', null);
  {
    const sh = t * W * 2;
    const sx = (((70 - sh) % W) + W) % W;
    let base = 0;
    for (let k = -9; k <= 9; k++) base = Math.max(base, ridgeH(((sx + k) % W + W) % W, 158, 42, sh));
    castle(g, t, sx, base);
  }
  g.dither(0, 148, W, 16, '#7a5fb8', 0.18);   // sương
  ridge(g, 180, 28, t * W * 3, ['#0b0a24', '#120f33'], '#2e2468', ['#0b0a24', '#1a1450']);
  g.dither(0, 176, W, 16, '#5a46a0', 0.14);

  // ================= RỒNG =================
  const N = 64;
  const climb = Math.sin(t * TAU * 2 + 0.7);
  const Y0 = 76 + 14 * Math.sin(t * TAU) + 3.2 * Math.sin(ph + 1.0);
  const X0 = 6 + 7 * Math.sin(t * TAU + 1.0);
  const pts = [];
  for (let i = 0; i < N; i++) {
    const s = i / (N - 1);
    const x = X0 + s * 92;
    const wave = Math.sin(s * TAU * 1.25 - t * TAU * 3) * (2.5 + 11 * Math.pow(1 - s, 1.3) + 2 * s);
    const y = Y0 - climb * 18 * (s - 0.5) + wave;
    pts.push([x, y]);
  }
  const rad = (u) => (1.4 + 6.2 * Math.pow(Math.sin(Math.min(1, u * 1.12) * Math.PI * 0.5), 0.85)) * (1 - 0.28 * Math.max(0, (u - 0.85) / 0.15));

  const head = pts[N - 1], prev = pts[N - 6];
  let ang = Math.atan2(head[1] - prev[1], head[0] - prev[0]);
  ang = clamp(ang, -0.7, 0.7);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const HS = 1.5;
  const L = (lx, ly) => [head[0] + (lx * ca - ly * sa) * HS, head[1] + (lx * sa + ly * ca) * HS];

  // quầng sáng ấm quanh rồng
  g.mode('add');
  g.glow(head[0] + 14, head[1], 34, '#ff7a1a', 0.20, 6);
  g.mode('normal');

  // cánh xa
  const iS = 41;
  const pS = pts[iS];
  const rS = rad(iS / (N - 1));
  wing(g, [pS[0] + 3, pS[1] - rS * 0.5 - 1], ph - 0.45, 0.85, true);

  // chân sau
  {
    const p = pts[20];
    const sw = Math.sin(ph * 0.5 + 0.6) * 1.5;
    const k = [p[0] - 4, p[1] + 8 + sw], ft = [p[0] - 10, p[1] + 13 + sw];
    g.line(p[0], p[1] + 3, k[0], k[1], '#0f6b66', 3);
    g.line(k[0], k[1], ft[0], ft[1], '#14756b', 2);
    g.line(p[0] + 1, p[1] + 3, k[0] + 1, k[1], '#27b08f', 1);
    g.line(ft[0], ft[1], ft[0] - 4, ft[1] + 1, '#ffd166', 1);
    g.line(ft[0], ft[1], ft[0] - 3, ft[1] + 3, '#ffd166', 1);
    g.line(ft[0], ft[1], ft[0] - 1, ft[1] + 4, '#ffd166', 1);
  }

  // vây đuôi
  {
    const p0 = pts[0], p3 = pts[3];
    let dx = p0[0] - p3[0], dy = p0[1] - p3[1];
    const ln = Math.hypot(dx, dy) || 1; dx /= ln; dy /= ln;
    const nx = -dy, ny = dx;
    g.poly([[p0[0], p0[1]], [p0[0] + dx * 8 + nx * 8, p0[1] + dy * 8 + ny * 8], [p0[0] + dx * 17, p0[1] + dy * 17], [p0[0] + dx * 8 - nx * 8, p0[1] + dy * 8 - ny * 8]], '#d62828');
    g.poly([[p0[0], p0[1]], [p0[0] + dx * 7 + nx * 4, p0[1] + dy * 7 + ny * 4], [p0[0] + dx * 13, p0[1] + dy * 13], [p0[0] + dx * 7 - nx * 4, p0[1] + dy * 7 - ny * 4]], '#ff8c1a');
    g.line(p0[0], p0[1], p0[0] + dx * 15, p0[1] + dy * 15, '#ffd166', 1);
  }

  // thân
  g.tube(pts, {
    radius: rad,
    ramp: ['#062a32', '#0b4f55', '#127a72', '#27b08f', '#9af0c4'],
    light: [-0.3, -0.9],
    spikes: { color: '#ff9f1c', len: 4, every: 3 }
  });

  // vảy: bụng vàng có sọc, sống lưng sáng
  for (let i = 6; i < N - 4; i += 2) {
    const p = pts[i], q = pts[i + 1], r = pts[i - 1];
    const tx = q[0] - r[0], ty = q[1] - r[1];
    const ln = Math.hypot(tx, ty) || 1;
    let nx = -ty / ln, ny = tx / ln;
    if (ny < 0) { nx = -nx; ny = -ny; }
    const rr = rad(i / (N - 1));
    g.line(p[0] + nx * rr * 0.45, p[1] + ny * rr * 0.45, p[0] + nx * rr * 0.88, p[1] + ny * rr * 0.88, i % 4 === 0 ? '#ffd166' : '#f2a93b', 1);
    if (i % 4 === 0) g.px(p[0] - nx * rr * 0.65, p[1] - ny * rr * 0.65, '#d4ffe6');
    if (i % 6 === 0) g.px(p[0] - nx * rr * 0.1, p[1] - ny * rr * 0.1, '#0b4f55');
  }

  // chân trước (co lại)
  {
    const p = pts[50];
    const sw = Math.sin(ph * 0.5 + 2.2) * 1.5;
    const k = [p[0] + 3, p[1] + 7 + sw], ft = [p[0] - 2, p[1] + 12 + sw];
    g.line(p[0], p[1] + 4, k[0], k[1], '#0f6b66', 3);
    g.line(k[0], k[1], ft[0], ft[1], '#14756b', 2);
    g.line(p[0] + 1, p[1] + 4, k[0] + 1, k[1], '#27b08f', 1);
    g.line(ft[0], ft[1], ft[0] - 4, ft[1] + 2, '#ffd166', 1);
    g.line(ft[0], ft[1], ft[0] - 2, ft[1] + 3, '#ffd166', 1);
    g.line(ft[0], ft[1], ft[0] + 0, ft[1] + 3, '#ffd166', 1);
  }

  // cánh gần
  wing(g, [pS[0] - 1, pS[1] - rS * 0.6], ph, 1.0, false);

  // ---- bờm (2 lớp, bay trễ pha) ----
  const mane2 = [], mane = [];
  for (let i = 0; i < 18; i++) {
    const s = i / 17;
    mane2.push(L(-2 - s * 17, -1 + Math.sin(s * 5 - t * TAU * 3 + 1.3) * 3 * (0.4 + s) + s * 3));
    mane.push(L(-3 - s * 21, -3 + Math.sin(s * 6 - t * TAU * 3) * 3.4 * (0.4 + s) - s * 2));
  }
  g.tube(mane2, { r0: 3.0, r1: 0.5, ramp: ['#4a0a18', '#9a1428', '#e0502a', '#ff9f3a'], light: [0, -1] });
  g.tube(mane, { r0: 3.8, r1: 0.5, ramp: ['#7a1020', '#d62828', '#ff7b2c', '#ffd166'], light: [0, -1] });

  // ---- sừng cong ----
  for (const hv of [0, 1]) {
    const hp = [];
    for (let i = 0; i < 10; i++) {
      const s = i / 9;
      hp.push(L(-1 - hv * 3 - s * 12, -4 - s * 3 - 6 * Math.sin(s * PI * 0.6) + s * s * 3 + hv * 0.8));
    }
    g.tube(hp, { r0: hv ? 1.8 : 2.3, r1: 0.3, ramp: hv ? ['#6a4a18', '#c8943a', '#ffcf6b'] : ['#7a5a1f', '#d9a84a', '#ffe8a3', '#fff6d6'], light: [0, -1] });
  }

  // ---- đầu ----
  g.poly([L(-2, 2), L(-9, 3), L(-3, 5)], '#ff9f1c');          // gai má
  g.poly([L(-1, 3.4), L(-6, 6.5), L(0, 5.4)], '#e07a10');
  g.ellipse(...L(0, 0), 6.4 * HS, 4.6 * HS, '#0b4f55', ang);
  g.ellipse(...L(0.5, -0.9), 5.6 * HS, 3.5 * HS, '#127a72', ang);
  g.ellipse(...L(1, -1.4), 4.6 * HS, 2.6 * HS, '#27b08f', ang);
  g.ellipse(...L(1.6, -2.0), 3.2 * HS, 1.2 * HS, '#9af0c4', ang);

  const breath = 0.5 + 0.5 * Math.sin(t * TAU * 3 - 1.2);
  const open = 1.2 + breath * 3.0;
  const ub = 0.2 - open * 0.35 + 2.4;       // mép dưới hàm trên
  const lt = 2.1 + open - 1.5;              // mép trên hàm dưới
  g.ellipse(...L(6.6, 2.4 + open), 5.2 * HS, 1.6 * HS, '#0b4f55', ang);   // hàm dưới
  g.ellipse(...L(6.8, 3.0 + open), 4.6 * HS, 0.9 * HS, '#08343a', ang);
  g.ellipse(...L(8, 0.2 - open * 0.35), 5.4 * HS, 2.5 * HS, '#1d9a7e', ang); // hàm trên
  g.ellipse(...L(8.6, -0.7 - open * 0.35), 4.2 * HS, 1.0 * HS, '#6fe0b4', ang);
  // họng sáng
  g.ellipse(...L(8.5, (ub + lt) / 2), 3.0 * HS, Math.max(0.9, (lt - ub) * 0.4 * HS), '#fff3b0', ang);
  // răng nanh
  for (let k = 0; k < 4; k++) {
    g.px(...L(4.5 + k * 2.3, ub + 0.4), '#ffffff');
    g.px(...L(5.5 + k * 2.3, lt - 0.3), '#f4f4ea');
  }
  g.line(...L(11.2, ub - 0.2), ...L(11.4, ub + 2.6), '#ffffff', 1);
  g.line(...L(10.0, lt + 0.2), ...L(10.2, lt - 2.2), '#ffffff', 1);
  // lông mày
  g.line(...L(0.5, -3.6), ...L(6.2, -2.6), '#08343a', 2);
  // mắt
  const ey = L(2.8, -1.9);
  g.circle(ey[0], ey[1], 2.6, '#ffe9a8');
  g.circle(ey[0] + 0.5, ey[1], 1.7, '#ff8c1a');
  g.px(ey[0] + 0.6, ey[1] - 1, '#14020a'); g.px(ey[0] + 0.6, ey[1], '#14020a'); g.px(ey[0] + 0.6, ey[1] + 1, '#14020a');
  g.px(ey[0] - 0.8, ey[1] - 1.6, '#ffffff');
  // lỗ mũi
  g.px(...L(12.8, -1.0 - open * 0.35), '#052b2a');
  g.px(...L(13.6, -1.6 - open * 0.35), '#27b08f');

  // ---- râu bay ----
  for (const sgn of [1, -1]) {
    const w = [];
    for (let i = 0; i < 12; i++) {
      const s = i / 11;
      w.push(L(10 - s * 22, 0.6 + sgn * (0.6 + s * 3) + Math.sin(s * 6 - t * TAU * 3 + sgn) * (1 + s * 2.4)));
    }
    g.path(w, sgn > 0 ? '#ffd166' : '#ffb703', 1);
  }

  // ================= LỬA =================
  const pulse = 0.5 + 0.5 * Math.sin(t * TAU * 3 - 1.2);
  const mouth = L(13.5, (ub + lt) / 2);
  const dx = ca, dy = sa;
  g.fire({ x: mouth[0], y: mouth[1], dx: dx, dy: dy + 0.04, len: 30 + 40 * pulse, spread: 9, n: 120, life: 0.5, size: 4.2, seed: 11, rise: 0.1 });
  g.fire({ x: mouth[0], y: mouth[1], dx: dx, dy: dy - 0.04, len: 24 + 30 * pulse, spread: 5.5, n: 70, life: 0.5, size: 3.0, seed: 23,
           ramp: ['#ffffff', '#fff2a8', '#ffc93c', '#ff8c1a'] });
  g.fire({ x: mouth[0], y: mouth[1], dx: dx, dy: dy, len: 12 + 16 * pulse, spread: 2.5, n: 40, life: 0.5, size: 2.2, seed: 31,
           ramp: ['#ffffff', '#ffffff', '#fff7c0', '#ffd24a'] });
  g.mode('add');
  g.glow(mouth[0] + 6, mouth[1], 16 + 8 * pulse, '#ff9d2e', 0.5, 6);
  g.glow(head[0], head[1], 18, '#ff6a1a', 0.18, 5);
  g.mode('normal');

  // tàn lửa bay (2 lớp)
  g.particles({ n: 50, life: 1, seed: 3 }, (p) => {
    const d = 10 + p.age * (50 + 30 * p.r1);
    const x = mouth[0] + dx * d + (p.r2 - 0.5) * 12 * p.age;
    const y = mouth[1] + dy * d - p.age * p.age * 34 - p.r3 * 6 * p.age + Math.sin(p.sec * 6 + p.r4 * 6) * 1.4;
    const a = 1 - p.age;
    g.mode('add');
    g.px(x, y, [255, 190 + 60 * p.r4, 70, 255 * a]);
    if (p.r1 > 0.8) g.px(x + 1, y, [255, 140, 40, 160 * a]);
    g.mode('normal');
  });
  g.particles({ n: 26, life: 2, seed: 8 }, (p) => {
    const x = mouth[0] + 12 + p.age * 70 * (0.4 + p.r1) + Math.sin(p.sec * 3 + p.r2 * 6) * 3;
    const y = mouth[1] + (p.r3 - 0.5) * 30 - p.age * 30;
    g.mode('add');
    g.px(x, y, [255, 120 + 80 * p.r2, 40, 220 * (1 - p.age)]);
    g.mode('normal');
  });

  // bụi sáng rơi từ đuôi
  g.particles({ n: 36, life: 2, seed: 5 }, (p) => {
    const tl = pts[0];
    const x = tl[0] - p.age * 44 + Math.sin(p.sec * 4 + p.r1 * 6) * 2;
    const y = tl[1] + (p.r2 - 0.5) * 12 + p.age * 12 * p.r3;
    g.mode('add');
    g.px(x, y, [140, 255, 200, 200 * (1 - p.age)]);
    g.mode('normal');
  });

  // vệt gió
  g.particles({ n: 12, life: 1, seed: 17 }, (p) => {
    const x = W - p.age * (W + 40) * (0.9 + p.r2 * 0.4);
    const y = 8 + p.r1 * 150;
    g.line(x, y, x + 8 + p.r3 * 8, y, [200, 210, 255, 70 * Math.sin(p.age * PI)], 1);
  });

  // ánh lửa hắt lên núi
  g.mode('add');
  g.glow(mouth[0] + 30, 140, 46, '#ff5a1f', 0.14, 6);
  g.glow(mouth[0] + 10, 170, 36, '#ff7a2a', 0.10, 5);
  g.mode('normal');

  // hậu kỳ
  g.bloom(210, 3, 0.45);
  g.vignette(0.5);
}
