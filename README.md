# NUTRIVERSE – The Food Safety Adventure

**Slogan:** *Explore Smart. Choose Safe.*

Trò chơi phiêu lưu giáo dục 3D về an toàn thực phẩm dành cho học sinh tiểu học (lớp 1–2), xây dựng bằng **Three.js (ES Modules)**, **Web Audio API**, **HTML/CSS thuần** và các tài sản 3D GLB/GLTF.

---

## 1. Kiến trúc & Thư mục Dự án

```text
Nutriverse/
├── index.html                  # Entry point, UI overlays & importmap
├── vercel.json                 # Cấu hình hosting tĩnh, cache headers & security headers cho Vercel
├── .vercelignore               # Loại bỏ legacy_backup/, tools/, dist/ khi deploy Vercel
├── styles/
│   └── main.css                # Giao diện thân thiện cho desktop & mobile
├── src/
│   ├── main.js                 # Bootstrap, WebGL check, gameplay loop & autoplay unlock
│   ├── config.js               # Ngày hiện tại, huy hiệu, cấu hình 5 nhiệm vụ & Food Coins
│   ├── data/
│   │   └── products.js         # 24 SKU + Product Instances (NSX, HSD, tình trạng bao bì)
│   ├── systems/
│   │   ├── audio.js            # Hệ thống âm thanh 5 bus (BGM, UI, Gameplay, Feedback, Reward)
│   │   ├── controls.js         # Điều khiển góc nhìn thứ nhất (WASD/Chuột + Joystick/Touch)
│   │   ├── economy.js          # Giỏ hàng, Túi đồ, Food Coins & kiểm tra thanh toán
│   │   ├── missions.js         # Nhiệm vụ 0–4, câu hỏi & phản hồi giáo dục 3 phần
│   │   ├── progression.js      # EXP, cấp độ, huy hiệu & Dấu ấn NUTRI
│   │   ├── scanner.js          # Nutri Scanner xoay 360° riêng biệt
│   │   ├── state.js            # Quản lý trạng thái & cài đặt mặc định
│   │   └── storage.js          # Lưu tiến trình cục bộ an toàn qua localStorage (không gửi ra ngoài)
│   ├── ui/
│   │   └── uiManager.js        # Điều phối HUD, Scanner UI, Checkout & Settings
│   └── world/
│       ├── assetRegistry.js    # Nạp & cache GLB/GLTF theo hàng đợi giới hạn đồng thời + retry
│       ├── canteenScene.js     # Không gian nhà ăn, 4 kệ màu có đèn, sân trường & nhân vật
│       ├── characters.js       # Bibi, Giáo sư Nutri, Mr. Germ, Cô Thu Ngân & Dấu ấn NUTRI
│       ├── kaykitAssets.js     # Re-export bộ tài sản KayKit
│       └── productFactory.js   # Gắn biến thể lỗi bao bì 3D & nhãn thông tin từng hộp
├── assets/
│   ├── audio/                  # 2 bản nhạc nền (.m4a) + 19 SFX (MIT License từ Unity-UI-Audio-Collection)
│   ├── kaykit/                 # Bộ asset KayKit Restaurant Bits (.gltf/.bin/.png)
│   └── models/                 # GLB nhà ăn & bộ asset rebuild 3D (nhân vật, kệ, 24 bao bì)
├── tools/
│   └── build_production.py     # Script kiểm tra toàn vẹn & đóng gói thư mục dist/ trước khi phát hành
└── legacy_backup/              # Bản sao lưu tham chiếu (bị loại khỏi deploy Vercel)
```

---

## 2. Chạy thử & Kiểm tra Build Production tại máy

### Chạy local preview
```bash
python3 -m http.server 8123
```
Sau đó mở `http://localhost:8123/`.

*(Muốn bật object debug `window.__NUTRIVERSE_DEBUG__` trên domain công khai để kiểm tra, thêm `?debug=1` vào URL; mặc định trên Internet sẽ tự ẩn).*

### Chạy kiểm tra & đóng gói Production (`dist/`)
```bash
python3 tools/build_production.py
```
Lệnh này tự động kiểm tra:
- Cấu hình `vercel.json` và đầy đủ module trong `<script type="importmap">`.
- 100% file GLB/GLTF/BIN/PNG/M4A/MP3 được tham chiếu tồn tại thực tế.
- Không rò rỉ API key, secret hay đường dẫn `localhost` trong source code.
- Tạo thư mục `dist/` sạch gọn sẵn sàng phát hành.

---

## 3. Hướng dẫn Triển khai từ GitHub lên Vercel

Dự án là **Static Web App thuần (Zero-Build Framework)**, **không cần bất kỳ biến môi trường (Environment Variables) hay API key nào**.

### Bước 1: Đưa mã nguồn lên GitHub
```bash
git init
git add .
git commit -m "Prepare NutriVerse for public web deployment"
git branch -M main
git remote add origin <URL-GITHUB-REPO-CUA-BAN>
git push -u origin main
```

### Bước 2: Kết nối & Deploy trên Vercel
1. Đăng nhập <https://vercel.com> bằng tài khoản GitHub.
2. Chọn **Add New... → Project** và import repository `Nutriverse`.
3. Ở phần **Configure Project**:
   - **Framework Preset:** chọn **Other** (hoặc giữ nguyên tự nhận từ `vercel.json`).
   - **Root Directory:** `./`
   - **Build Command:** để trống (đã cấu hình trong `vercel.json`).
   - **Output Directory:** `.` (Vercel chỉ deploy file web, tự động bỏ qua `legacy_backup/`, `tools/` nhờ `.vercelignore`).
   - **Environment Variables:** không cần thêm biến nào.
4. Nhấn **Deploy** và nhận đường link công khai `https://<project-name>.vercel.app`.

---

## 4. Lưu ý Quyền riêng tư & Bản quyền Tài nguyên
- **Quyền riêng tư:** Trò chơi không thu thập thông tin cá nhân, không yêu cầu đăng nhập; tiến trình chơi được lưu hoàn toàn trên trình duyệt của người chơi (`localStorage`).
- **Phụ thuộc CDN:** Three.js `0.186.0` (jsDelivr CDN) và font chữ `Baloo 2` / `Nunito` (Google Fonts).
- **Âm thanh:** 19 hiệu ứng SFX sử dụng theo giấy phép MIT từ `DevsDaddy/Unity-UI-Audio-Collection` (chi tiết trong [assets/audio/LICENSES.md](./assets/audio/LICENSES.md)); 2 bản nhạc nền được tạo gốc cho dự án.
- **Đồ họa bổ trợ:** KayKit Restaurant Bits 1.0 (CC0 1.0).
