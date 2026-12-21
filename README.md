# PixelArt Render

App Android (Kotlin + WebView) để **render pixel art động bằng code do AI viết**: dán code → Render → xuất GIF / video MP4-WebM / PNG / sprite sheet.

## Cách dùng app
1. Bấm **🤖 Copy hướng dẫn cho AI** → dán vào ChatGPT/Claude/Gemini, thêm mô tả hình bạn muốn (vd: "rồng vàng phun lửa trên mây, trăng tròn, 160x160").
2. AI trả về 1 khối code JS → copy → bấm **📋 Dán** trong app (hoặc chạm giữ vào ô code để dán).
3. Bấm **▶ Render**. Nếu báo lỗi, chạm vào dòng lỗi để copy rồi dán lại cho AI sửa.
4. Chọn định dạng (GIF/Video/PNG/Sprite sheet/Code) → đặt tên → **⬇ Tải về**.
   - Ảnh & GIF → `Pictures/PixelArt`, video → `Movies/PixelArt`, code → `Download/PixelArt`.
5. **💾 Lưu code này vào dự án** để mở lại sau. **⟳ Cập nhật** kiểm tra bản mới từ GitHub.

## Hai kiểu vẽ: Pixel và Mượt
- **Pixel** (mặc định): mỗi ô logic = 1 điểm ảnh, xuất ra phóng nearest-neighbor → nét pixel art.
- **Mượt**: thêm `smooth: true` vào `meta({...})` (hoặc bấm “Mượt” trong app) → vẽ thẳng ở độ phân giải w·scale × h·scale với khử răng cưa, gradient/glow liên tục.
- Giao diện kiểu iOS: tab Code / Xuất / Dự án, ô chọn “Theo code | Pixel nét | Mượt”.

## Build APK (GitHub Actions)
Mỗi lần push lên nhánh `main`, workflow `.github/workflows/build.yml` tự build, ký và tạo **Release** `build-<số>` chứa `PixelArt.apk` + `version.json`.
Tải APK mới nhất: https://github.com/nguyenlovable-netizen/PixelArt/releases/latest/download/PixelArt.apk

## Cơ chế cập nhật (3 đường dẫn)
App lấy build lớn nhất trong 3 nguồn, nên một nguồn bị cache cũ/lỗi vẫn không làm sót bản mới:
1. `https://api.github.com/repos/nguyenlovable-netizen/PixelArt/releases/latest`
2. `https://github.com/nguyenlovable-netizen/PixelArt/releases/latest/download/version.json`
3. `https://github.com/nguyenlovable-netizen/PixelArt/releases/latest` (đọc tag từ redirect)

## Cấu trúc
- `app/src/main/assets/` – engine (`engine.js`), mã hoá GIF (`gif.js`), giao diện (`index.html`, `app.js`), mẫu (`samples.js`), hướng dẫn AI (`AI_GUIDE.md`)
- `app/src/main/java/.../MainActivity.kt` – WebView + cầu nối lưu file/clipboard/cập nhật; `Updater.kt` – 3 nguồn cập nhật
- `samples/` – mã mẫu gốc; chạy `python3 tools/make_samples.py` để gộp vào `samples.js`
- `test/render_test.js` – chạy thử engine bằng Node: `node test/render_test.js samples/dragon.js out`

## Lưu ý chữ ký
`app/pixelart.jks` là keystore cố định đặt trong repo để mọi bản build có cùng chữ ký (nhờ vậy cài đè/cập nhật được). Vì repo công khai, ai cũng có thể ký APK giả mạo cùng chữ ký — chấp nhận được cho app cá nhân; nếu muốn an toàn hơn hãy chuyển keystore vào GitHub Secrets.
