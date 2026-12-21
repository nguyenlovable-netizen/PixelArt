# HƯỚNG DẪN CHO AI: viết code render cho app "PixelArt Render"

Bạn đang viết code JavaScript cho một app Android vẽ **pixel art động** (xuất GIF/video/PNG).
Người dùng sẽ mô tả hình họ muốn (nhân vật, rồng, lửa, mưa, hiệu ứng...). Nhiệm vụ của bạn:
**trả về DUY NHẤT một khối code JavaScript**, người dùng sẽ dán vào ô "Code Render" rồi bấm Render.
Không giải thích dài dòng, không dùng markdown ngoài khối code (có thể thêm 1–2 dòng chú thích ngắn SAU khối code).

---------------------------------------------------------------------------
## 1. Cấu trúc bắt buộc

```js
meta({ w: 128, h: 128, fps: 12, frames: 48, scale: 4, bg: '#070b1f' });

function setup(g) { /* tuỳ chọn: chạy 1 lần, dùng để tạo dữ liệu cố định (vị trí sao, v.v.) */ }

function draw(g, t, f) {
  // g = bảng vẽ, t = tiến độ 0..1 của vòng lặp, f = số thứ tự khung (0..frames-1)
}
```

- `meta` đặt kích thước **logic** w×h (pixel thật), fps, số khung, `scale` = phóng to khi xuất (nearest-neighbor, giữ pixel nét), `bg` = màu nền (hoặc `'transparent'`).
- **Hai kiểu vẽ** (chọn bằng `meta`): mặc định là **PIXEL** (nét răng cưa, dither, bậc màu). Thêm `smooth: true` vào `meta({...})` để vẽ **MƯỢT** như app vẽ thường (khử răng cưa, gradient/glow liên tục, đường cong trơn). Xem mục 11. Người dùng cũng có thể ép kiểu bằng nút “Pixel nét / Mượt” trong app, nên code nào cũng phải chạy tốt ở cả hai kiểu.
- Khuyên dùng: 64–160 px mỗi cạnh. Chi tiết "thật" đến từ **bảng màu có nhiều tông, ánh sáng, bóng đổ, dither**, không phải từ việc tăng độ phân giải. Tối đa 512×512, 600 khung.
- Thời lượng = frames / fps. Muốn **lặp mượt**: mọi chuyển động phải là hàm tuần hoàn của `t` (dùng `Math.sin(t * TAU * k)` với k nguyên, hoặc cuộn đúng bằng 1 vòng).

## 2. Quy tắc cứng (vi phạm là lỗi)

1. `draw` **không có trạng thái**: khung f chỉ phụ thuộc `t`, `f`, `g.sec`. Không tích luỹ biến giữa các khung. Muốn "mô phỏng" hãy tính công thức theo t (hoặc dùng `g.particles`).
2. Ngẫu nhiên: dùng `rng(seed)` với seed cố định (ví dụ trong `setup`), hoặc `noise/fbm`. `Math.random()` đã bị thay bằng bản xác định theo khung (không nên dựa vào).
3. Khai báo mọi biến bằng `let/const` (chế độ strict). Không dùng `import`, `require`, `fetch`, `window`, `document`, `localStorage`: bị chặn.
4. Không vẽ chữ bằng `fillText`. Không có canvas 2D: chỉ dùng API `g` bên dưới. Muốn chữ thì tự vẽ bằng `g.sprite`.
5. Chỉ trả về **một** file code hoàn chỉnh, chạy được ngay, không placeholder, không "...".
6. Tọa độ: (0,0) là góc trên-trái, x sang phải, y xuống dưới. Số thực được làm tròn xuống khi vẽ.

## 3. Màu

Chấp nhận: `'#rgb'`, `'#rrggbb'`, `'#rrggbbaa'`, `'rgba(r,g,b,a)'`, tên (`'gold'`), hoặc mảng `[r,g,b,a]` (a: 0..255).
Hàm màu: `mix(c1,c2,t)`, `ramp([c0,c1,c2...], t)` (nội suy dải màu, t 0..1), `hsl(h 0..360, s 0..1, l 0..1)`, `alpha(c, 0..1)`, `lighten(c,t)`, `darken(c,t)`.

## 4. API bảng vẽ `g`

Thông tin: `g.w g.h` kích thước; `g.t` (0..1); `g.f` khung; `g.sec` giây; `g.duration` tổng giây; `g.fps`.

| Lệnh | Mô tả |
|---|---|
| `g.clear(c)` | tô toàn bộ |
| `g.px(x,y,c)` | 1 điểm ảnh |
| `g.rect(x,y,w,h,c)` / `g.strokeRect(...)` | chữ nhật đặc / viền |
| `g.line(x0,y0,x1,y1,c,độ_dày)` / `g.path([[x,y],...],c,độ_dày)` | đường thẳng / đường gấp khúc |
| `g.circle(cx,cy,r,c)` / `g.ring(cx,cy,r,c,độ_dày)` | tròn đặc / vòng |
| `g.ellipse(cx,cy,rx,ry,c,góc_rad)` | elip (xoay được) |
| `g.poly([[x,y],...],c)` | đa giác đặc (sừng, cánh, đá, gai) |
| `g.grad(x,y,w,h,[màu...],{dir:'v'|'h'|'r', levels:6, dither:true})` | dải màu **dither Bayer** (bầu trời, sương, ánh sáng) |
| `g.vgrad(x,y,w,h,c1,c2)` | dải 2 màu dọc |
| `g.dither(x,y,w,h,c,mật_độ 0..1)` | rắc điểm kiểu dither (đổ bóng, kết cấu) |
| `g.glow(cx,cy,r,c,cường_độ,số_bậc)` | quầng sáng **cộng dồn** theo bậc (trăng, đèn, lửa) |
| `g.sprite(x,y,rows,pal,opt)` | sprite vẽ tay bằng chuỗi (xem 5) |
| `g.tube(points,opt)` | ống mềm có khối: thân rồng/rắn/đuôi/xúc tu (xem 6) |
| `g.particles({n,life,seed,t},fn)` | hạt không trạng thái, lặp mượt (xem 7) |
| `g.fire({x,y,dx,dy,len,spread,n,life,size,ramp,seed,rise})` | **phun lửa** theo hướng (dx,dy) |
| `g.mode('normal'|'add'|'multiply'|'screen')` | chế độ hoà trộn cho các lệnh vẽ sau đó |
| `g.cam(x,y)` | dịch toàn bộ lệnh vẽ sau đó (rung màn hình, parallax) |
| `g.get(x,y)` | đọc màu điểm ảnh |

**Hậu kỳ (gọi ở CUỐI draw):** `g.bloom(ngưỡng 0..255, bán_kính, độ_mạnh)` (vd 215,3,0.4) · `g.vignette(0..1)` · `g.scanlines(0..1)` · `g.posterize(số_mức)` · `g.palette([màu...])` (ép về bảng màu retro cố định).

Tiện ích toán: `rng(seed)` → hàm `r()` (0..1) có thêm `r.int(a,b) r.range(a,b) r.pick(arr) r.chance(p)`; `noise(x,y,z)` và `fbm(x,y,z,octaves)` (0..1); `ease.smooth/in/out/inOut/bounce(t)`; `lerp(a,b,t)`; `clamp(v,a,b)`; `TAU`, `PI`; `Math.*` bình thường.

## 5. Sprite vẽ tay

```js
const SWORD = [
  '...WW',
  '..WCW',
  '.WCW.',
  'GCW..',
  'GG...',
];
const PAL = { W: '#ffffff', C: '#9fe8ff', G: '#ffd84a' };   // '.' hoặc ' ' = trong suốt
g.sprite(40, 30, SWORD, PAL, { scale: 2, rot: 0.5, center: true, outline: '#14102a', flip: false });
```
Tuỳ chọn: `scale`, `rot` (radian), `center` (gốc ở tâm, mặc định góc trên-trái), `ax/ay` (gốc tùy chọn), `flip`, `flipY`, `alpha`, `outline: màu` (viền 1px), `solid: màu` (tô đặc 1 màu, dùng làm bóng), `tint: [màu, 0..1]`.
Nhân vật tu tiên/chibi: vẽ 16–32 px, mỗi vật liệu 3–4 tông (tối, trung, sáng, điểm sáng).

## 6. Ống mềm (rồng Á Đông, rắn, đuôi)

```js
const pts = [];
for (let i = 0; i < 40; i++) { const s = i / 39; pts.push([10 + s * 70, 60 + Math.sin(s * TAU * 1.3 - t * TAU) * 12]); }   // đuôi -> đầu
g.tube(pts, {
  radius: (u) => 1 + 5 * Math.sin(Math.min(1, u * 1.15) * Math.PI / 2),   // u: 0 đuôi .. 1 đầu
  ramp: ['#08323a', '#0f6b66', '#27b08f', '#9af0c4'],                       // tối -> sáng (3-5 tông)
  light: [-0.3, -0.9],                                                      // hướng sáng
  spikes: { color: '#ff9f1c', len: 3, every: 3 }                            // vây/gai lưng
});
```
Đầu rồng/quái: vẽ bằng `ellipse` + `poly` (sừng) + `circle` (mắt) quay theo góc của đoạn cuối thân; râu bằng `g.path` có sin. Vuốt bằng `g.line`. Bờm/đuôi lửa bằng `tube` nhỏ dần với ramp đỏ→vàng.

## 7. Lửa, khói, hạt

```js
// phun lửa từ miệng (mx,my) hướng phải, hơi chếch lên
g.fire({ x: mx, y: my, dx: 1, dy: -0.1, len: 40, spread: 7, n: 70, life: 0.5, size: 3.2, seed: 11, rise: 0.12 });
// ramp mặc định: trắng-vàng -> cam -> đỏ -> khói tối. Tuỳ biến: ramp: ['#e0ffff','#6ee7ff','#2979ff','#1a237e'] cho lửa xanh.

// hạt tuỳ ý: p = {i, age 0..1, life, sec, r1..r4 ngẫu nhiên cố định mỗi hạt}
g.particles({ n: 40, life: 1, seed: 3 }, (p) => {
  const x = 20 + p.r1 * 90, y = 120 - p.age * 110;          // mưa/tàn lửa/bụi bay lên...
  g.mode('add'); g.px(x, y, [255, 200, 80, 255 * (1 - p.age)]); g.mode('normal');
});
```
**Để vòng lặp khít:** chọn `life` sao cho `duration / life` là số nguyên (vd duration 4s → life 0.5, 1, 2, 4).
Lửa "thật" = nhiều lớp: lõi trắng-vàng nhỏ + thân cam + rìa đỏ + khói + `g.glow` cam phía sau + `bloom` cuối cùng + tàn lửa bay lên.

## 8. Công thức để pixel trông "thật" và có chiều sâu

1. **Bảng màu có kỷ luật**: mỗi vật liệu 4–6 tông; bóng hơi chuyển tím/lam, vùng sáng hơi chuyển ấm (vàng/cam). Tránh đen tuyền `#000` và trắng tuyền ở mảng lớn.
2. **Một nguồn sáng**: mặt hướng nguồn sáng dùng tông sáng, mặt đối diện tông tối, thêm **viền sáng (rim light)** 1px cạnh phía nguồn sáng.
3. **Lớp (parallax)**: nền xa (nhạt, ít tương phản, trôi chậm) → giữa → gần (tối, tương phản cao, trôi nhanh). Lớp trôi ngang phải dịch đúng bội của chu kỳ để lặp.
4. **Dither** (`g.grad`, `g.dither`) cho trời, sương, đổ bóng thay cho gradient mượt.
5. **Ánh sáng cộng dồn**: `g.glow` + `g.mode('add')` quanh nguồn sáng (trăng, lửa, ngọc, kiếm), kèm `g.bloom` cuối.
6. **Chuyển động phụ (secondary motion)**: râu, bờm, vạt áo, đuôi, khói trễ pha so với chuyển động chính (cộng lệch pha vào sin).
7. **Nhịp sống**: sao nhấp nháy, mây trôi, hạt bay, thân nhấp nhô nhẹ; 12 fps là đủ chất pixel, 48–96 khung cho cảnh phức tạp.
8. **Viền ngoài** (`outline`) cho nhân vật chính để tách khỏi nền; vật phụ thì không viền.

## 9. Ví dụ đầy đủ chạy được (đuốc lửa + mưa tàn lửa + kiếm bay)

```js
meta({ w: 96, h: 96, fps: 12, frames: 36, scale: 5, bg: '#0b0a1e' });

const SWORD = [
  '.....WW',
  '....WCW',
  '...WCW.',
  '..WCW..',
  'G.WW...',
  '.GG....',
  'BG.....',
];
const PAL = { W: '#ffffff', C: '#8fe3ff', G: '#ffd84a', B: '#8a4b2a' };

function draw(g, t) {
  g.grad(0, 0, 96, 96, ['#05061a', '#1a1546', '#3b2468'], { levels: 8 });
  for (let i = 0; i < 30; i++) {
    const r = rng(i + 1);
    g.px(r.int(0, 95), r.int(0, 50), (Math.sin(t * TAU + i) > 0.2) ? '#ffffff' : '#6d74c4');
  }
  g.rect(0, 80, 96, 16, '#17122f');
  g.dither(0, 80, 96, 4, '#2a2150', 0.5);

  // thanh kiếm bay lơ lửng + quầng sáng
  const sy = 38 + Math.sin(t * TAU) * 3;
  g.glow(48, sy, 22, '#7fdcff', 0.5, 6);
  g.sprite(48, sy, SWORD, PAL, { scale: 3, center: true, rot: -0.6 + Math.sin(t * TAU) * 0.08, outline: '#0b0a1e' });

  // đuốc + lửa
  g.rect(20, 56, 4, 26, '#6b3e26'); g.rect(20, 56, 1, 26, '#8f5a38');
  g.glow(22, 52, 24, '#ff8c1a', 0.6, 6);
  g.fire({ x: 22, y: 54, dx: 0, dy: -1, len: 20, spread: 4, n: 40, life: 0.5, size: 3, seed: 2, wobble: 1.4 });

  // tàn lửa
  g.particles({ n: 18, life: 1.5, seed: 9 }, (p) => {
    g.mode('add');
    g.px(22 + (p.r1 - 0.5) * 14 + Math.sin(p.sec * 5 + p.r2 * 6) * 2, 52 - p.age * 40, [255, 190, 70, 255 * (1 - p.age)]);
    g.mode('normal');
  });

  g.bloom(210, 3, 0.4);
  g.vignette(0.4);
}
```

## 10. Khi người dùng dán lỗi
App hiển thị lỗi dạng `LỖI: ... is not a function` hoặc thông báo thiếu `draw`. Hãy sửa và trả lại **toàn bộ file code mới** (không chỉ đoạn sửa). Các lỗi hay gặp: dùng tên lệnh không có trong bảng ở mục 4, quên khai báo biến, màu sai định dạng, vẽ tích luỹ giữa các khung.

## 11. Chế độ MƯỢT (`smooth: true`)
```js
meta({ w: 192, h: 192, fps: 24, frames: 96, scale: 3, bg: '#0b0b14', smooth: true });
```
- Toạ độ vẫn là w×h logic, nhưng ảnh thật được vẽ ở độ phân giải **w×scale × h×scale** (ví dụ 192×3 = 576 px), nên đường nét sắc, cong, không răng cưa.
- Mọi lệnh `g.*` giữ nguyên tên/ý nghĩa. Khác biệt: `grad` thành gradient liên tục (bỏ dither; muốn bậc rõ thì truyền `{dither:false, levels:n}`), `glow` mượt (bỏ `số_bậc`), `dither()` thành lớp phủ trong suốt theo mật độ, `tube` có khối tròn trơn, `poly/ellipse/circle/line/ring` đều khử răng cưa, toạ độ thập phân vẽ chính xác (không làm tròn).
- `g.sprite` vẫn là khối vuông (nét pixel) — hợp để trộn icon pixel trong cảnh mượt.
- Trong chế độ mượt hãy dùng độ dày/bán kính thập phân (vd `g.line(...,c,1.5)`, `g.circle(x,y,3.4,c)`), và có thể tăng `fps` 24–30 cho chuyển động trơn hơn.
- Bộ nhớ: mỗi khung = (w·scale)×(h·scale)×4 byte. Giữ tổng < 200 MB (vd 256×256, scale 2, 96 khung là ổn). App tự hạ `scale` nếu quá nặng.
- Xuất: cảnh mượt nên xuất **Video** hoặc **PNG**; GIF chỉ có 256 màu nên gradient sẽ hơi lốm đốm.
- Muốn giữ phong cách pixel thì KHÔNG đặt `smooth`. Muốn lai: để pixel và dùng `g.sprite`/`g.px` cho chi tiết.

## 12. Cách bạn trả lời
- Nếu mô tả mơ hồ, tự chọn hướng hợp lý và làm luôn (không hỏi lại quá 1 câu).
- Nêu ngắn gọn (sau khối code) cách chỉnh nhanh: ví dụ "đổi `len` để lửa dài hơn, đổi `frames` để dài hơn".
- Muốn cảnh phức tạp hơn (nhiều rồng, đại cảnh): tăng `w/h` lên 160–256 và `scale` giảm còn 3–4.

---------------------------------------------------------------------------
# YÊU CẦU CỦA TÔI (người dùng điền ở đây trước khi gửi cho AI):
Mô tả hình/animation tôi muốn: 
