// MẪU: Rồng phun lửa bay trên núi đêm trăng (128x128, 4 giây, lặp mượt)
meta({ w: 128, h: 128, fps: 12, frames: 48, scale: 4, bg: '#070b1f' });

let stars = [];
function setup(g) {
  const r = rng(7);
  for (let i = 0; i < 70; i++) stars.push({ x: r.int(0, 127), y: r.int(0, 66), ph: r(), s: r() });
}

function ridge(g, base, amp, shift, colors, rim) {
  for (let x = 0; x < 128; x++) {
    const u = (x + shift) * TAU / 128;
    const h = base - amp * (0.5 + 0.28 * Math.sin(u * 2 + 1) + 0.16 * Math.sin(u * 5 + 2) + 0.08 * Math.sin(u * 11));
    const y = Math.floor(h);
    g.rect(x, y, 1, 128 - y, colors[0]);
    g.px(x, y, rim);
    g.dither(x, y + 1, 1, 6, colors[1], 0.5);
  }
}

function cloud(g, x, y, s, c) {
  g.ellipse(x, y, 11 * s, 3 * s, c);
  g.ellipse(x - 6 * s, y + 1, 7 * s, 2.4 * s, c);
  g.ellipse(x + 7 * s, y + 1, 8 * s, 2.6 * s, c);
}

function draw(g, t, f) {
  const sec = g.sec, loop = g.duration;

  // --- Trời đêm ---
  g.grad(0, 0, 128, 100, ['#050816', '#0d1233', '#2a1f55', '#7a3b6e'], { levels: 9 });

  // sao nhấp nháy
  for (const s of stars) {
    const tw = 0.5 + 0.5 * Math.sin(t * TAU * (1 + Math.floor(s.s * 3)) + s.ph * TAU);
    g.px(s.x, s.y, tw > 0.55 ? '#ffffff' : '#7f87c9');
    if (s.s > 0.93 && tw > 0.7) { g.px(s.x - 1, s.y, '#8c94d8'); g.px(s.x + 1, s.y, '#8c94d8'); g.px(s.x, s.y - 1, '#8c94d8'); g.px(s.x, s.y + 1, '#8c94d8'); }
  }

  // trăng
  g.glow(100, 22, 24, '#ffe9a8', 0.4, 7);
  g.circle(100, 22, 9, '#fff1c1');
  g.circle(103, 19, 7, '#fffbe6');
  g.circle(96, 25, 2, '#e8d49a'); g.circle(101, 27, 1.4, '#e8d49a'); g.circle(97, 18, 1.2, '#eedca4');

  // mây trôi (lặp: dịch đúng 128px)
  const cs = ((t * 128) % 128);
  for (let k = 0; k < 2; k++) {
    const off = -cs + k * 128;
    cloud(g, 30 + off, 40, 1.0, [60, 52, 110, 150]);
    cloud(g, 92 + off, 56, 0.8, [78, 62, 120, 130]);
    cloud(g, 62 + off, 30, 0.6, [70, 60, 118, 110]);
  }

  // núi 3 lớp (parallax, mỗi lớp trôi số nguyên chu kỳ)
  ridge(g, 96, 34, t * 128 * 1, ['#2b2057', '#3a2a6b'], '#6b4f9c');
  ridge(g, 108, 30, t * 128 * 2, ['#1a1440', '#241a55'], '#4a3a82');
  ridge(g, 122, 20, t * 128 * 3, ['#0b0a24', '#120f33'], '#2a2160');

  // --- Rồng: thân uốn lượn từ đuôi (trái) đến đầu (phải) ---
  const pts = [];
  const N = 46;
  for (let i = 0; i < N; i++) {
    const s = i / (N - 1);
    const x = 8 + s * 72;
    const y = 62 + Math.sin(s * TAU * 1.3 - t * TAU) * (6 + 12 * (1 - s) * 0.6 + 6 * s) + Math.sin(t * TAU) * 2;
    pts.push([x, y]);
  }
  const head = pts[N - 1], prev = pts[N - 4];
  let ang = Math.atan2(head[1] - prev[1], head[0] - prev[0]);
  ang = clamp(ang, -0.55, 0.55);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const HS = 1.3; // hệ số phóng to đầu
  const L = (lx, ly) => [head[0] + (lx * ca - ly * sa) * HS, head[1] + (lx * sa + ly * ca) * HS];

  // bóng rồng mờ phía sau (quầng sáng)
  g.glow(head[0] + 8, head[1], 26, '#ff7a1a', 0.22, 5);

  // chân sau (vuốt)
  for (const idx of [14, 27]) {
    const p = pts[idx];
    g.line(p[0], p[1] + 2, p[0] - 3, p[1] + 8, '#14756b', 2);
    g.line(p[0] - 3, p[1] + 8, p[0] - 6, p[1] + 9, '#ffd166', 1);
    g.line(p[0] - 3, p[1] + 8, p[0] - 4, p[1] + 11, '#ffd166', 1);
  }

  // thân
  g.tube(pts, {
    radius: (u) => 1.2 + 4.8 * Math.pow(Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5), 0.8),
    ramp: ['#08323a', '#0f6b66', '#27b08f', '#9af0c4'],
    spikes: { color: '#ff9f1c', len: 3.2, every: 3 }
  });
  // vảy bụng vàng
  for (let i = 8; i < N - 2; i += 2) {
    const p = pts[i];
    g.px(p[0], p[1] + 1 + Math.round(1.2 * (i / N) * 3), '#ffd166');
  }

  // bờm đỏ bay phía sau đầu
  const mane = [];
  for (let i = 0; i < 12; i++) {
    const s = i / 11;
    const p = L(-3 - s * 13, -3 + Math.sin(s * 5 - t * TAU * 2) * 2.6 - s * 1.5);
    mane.push(p);
  }
  g.tube(mane, { r0: 2.8, r1: 0.5, ramp: ['#7a1020', '#d62828', '#ff7b2c', '#ffd166'], light: [0, -1] });

  // sừng
  const hornC = '#ffe8a3';
  g.poly([L(-1, -3.2), L(-9, -9), L(-4, -2.4)], hornC);
  g.poly([L(2, -3.4), L(-3, -10), L(0, -2.6)], '#ffcf6b');

  // đầu
  g.ellipse(...L(0, 0), 6.4*HS, 4.4*HS, '#0f6b66', ang);
  g.ellipse(...L(0.5, -0.8), 5.4*HS, 3.3*HS, '#27b08f', ang);
  g.ellipse(...L(1.5, -1.6), 3.2*HS, 1.7*HS, '#9af0c4', ang);
  // mõm + hàm (mở/đóng theo nhịp phun)
  const breath = 0.5 + 0.5 * Math.sin(t * TAU * 2 - 1.2);
  const open = 1.2 + breath * 2.8;
  g.ellipse(...L(7, 0.2 - open * 0.35), 5*HS, 2.4*HS, '#1d9a7e', ang);
  g.ellipse(...L(6, 2.1 + open), 4.6*HS, 1.5*HS, '#0f6b66', ang);
  // răng
  g.px(...L(9, 1.3 + open * 0.2), '#ffffff'); g.px(...L(6.5, 1.5 + open * 0.2), '#ffffff');
  // họng sáng
  g.ellipse(...L(8.5, 0.9 + open * 0.5), 2.2*HS, 0.9 + open * 0.3, '#fff3b0', ang);
  // mắt
  g.circle(...L(2.2, -1.6), 1.9, '#fff7d6');
  g.px(...L(2.7, -1.4), '#c1121f');
  g.px(...L(1.6, -2.4), '#ffffff');
  // lỗ mũi
  g.px(...L(11, -1.2), '#073b3a');

  // râu bay
  for (const sgn of [1, -1]) {
    const w = [];
    for (let i = 0; i < 9; i++) {
      const s = i / 8;
      w.push(L(9 - s * 14, 0.6 + sgn * 0.6 + Math.sin(s * 6 - t * TAU * 2 + sgn) * (1 + s * 1.8) + s * 2.5 * sgn));
    }
    g.path(w, sgn > 0 ? '#ffd166' : '#ffb703', 1);
  }

  // --- Lửa phun ---
  const mouth = L(10.5, 1.2 + open * 0.5);
  const dirx = ca, diry = sa;
  g.fire({ x: mouth[0], y: mouth[1], dx: dirx, dy: diry + 0.04, len: 30 + 16 * breath, spread: 6.5, n: 70, life: 0.5, size: 3.2, seed: 11, rise: 0.12 });
  g.fire({ x: mouth[0], y: mouth[1], dx: dirx, dy: diry - 0.06, len: 22 + 10 * breath, spread: 3.5, n: 40, life: 0.5, size: 2.2, seed: 23,
           ramp: ['#ffffff', '#fff2a8', '#ffc93c', '#ff8c1a'] });
  g.glow(mouth[0] + 4, mouth[1], 12 + 4 * breath, '#ff9d2e', 0.45, 6);

  // tàn lửa bay lên
  g.particles({ n: 28, life: 1, seed: 3 }, (p) => {
    const d = 8 + p.age * (40 + 20 * p.r1);
    const x = mouth[0] + dirx * d + (p.r2 - 0.5) * 8 * p.age;
    const y = mouth[1] + diry * d - p.age * p.age * 26 - p.r3 * 4 * p.age + Math.sin(p.sec * 6 + p.r4 * 6) * 1.2;
    const a = 1 - p.age;
    g.mode('add');
    g.px(x, y, [255, 190 + 60 * p.r4, 70, 255 * a]);
    g.mode('normal');
  });

  // ánh lửa hắt lên núi
  g.mode('add');
  g.glow(mouth[0] + 24, 100, 34, '#ff5a1f', 0.14, 6);
  g.mode('normal');

  // hậu kỳ
  g.bloom(215, 3, 0.4);
  g.vignette(0.45);
}
