# AGENTS.md — HƯỚNG NGHIỆP 360 (JOBSIMU)

> **Repository:** `vangminhphuc209-gif/jobsimu`  
> **Website tham chiếu:** `https://huongnghiepptnt.4devvn.com/` (cPanel · PHP + MySQL/MariaDB)  
> **Tài liệu đặc tả 3D chính (Single Source of Truth):** [`docs/LOGISTICS_SIMULATOR_MASTER_SPEC.md`](file:///home/minhphuc/jobsimu/docs/LOGISTICS_SIMULATOR_MASTER_SPEC.md)  
> **Lưu trữ Teacher Simulator 3D (đã dừng mở rộng):** Git branch/tag `archive/teacher-simulator-3d` (`347ca73efb11ca0a73435f05257ce536f856f78f`), `JobSimu3D/`, `game/`.

---

## 1. TỔNG QUAN KIẾN TRÚC & PHÂN HỆ HIỆN HÀNH

Nền tảng **Hướng Nghiệp 360 (JobSimu)** phục vụ học sinh THPT (Lớp 10–12), giáo viên và phụ huynh, gồm các phân hệ chính:

1. **Tài khoản & Hồ sơ THPT (`app/auth-views.php`, `app/schools.php`):**
   - Đăng ký/đăng nhập, chọn Tỉnh/Thành phố → Trường học → Khối lớp 10–12 (`provinces`, `schools`, `users`).
2. **Đánh giá bản thân & Tâm trắc (`index.php`, `app/assessment-hub.php`, `app/assessment-feedback.php`, `app/psychometrics.php`, `app/constraints.php`, `app/soka-mirror.php`):**
   - Khảo sát Holland (RIASEC), Big Five, CAAS, MBTI, EQ, câu hỏi ràng buộc cá nhân, hồ sơ học tập và báo cáo phản hồi tích lũy.
3. **Hành trình 4 bước & Tuyển sinh (`app/discover.php`, `app/lookup.php`, `app/compare.php`, `app/plan.php`, `app/training-majors.php`, `app/university-explorer.php`, `app/user-roadmap.php`, `app/ai-roadmap.php`):**
   - Khám phá nhanh (5 câu), Tra cứu 358 ngành đào tạo / trường / tổ hợp / điểm chuẩn, So sánh ưu tiên (20 câu, tổng trọng số = 100), Lập kế hoạch theo tháng/năm (`YYYY-MM`).
4. **Mô phỏng trải nghiệm nghề:**
   - **Mô phỏng 2D (`app/simulation-hub.php`, `app/simulation-controller.php`, `app/simulations.php`):** Gồm 4 tình huống/lượt + Trạm Tự Phản Tư + Nhật ký quyết định (`simulation_attempts`).
   - **Mô phỏng 3D ưu tiên — Logistics Career Simulator ("Hành trình của một đơn hàng"):** Babylon.js + TypeScript + Vite tại `game-logistics/` (build tĩnh `game-logistics/dist/index.html`), tích hợp qua `app/simulation-3d.php?career=chuyen-vien-logistics` và API riêng `api/logistics/*`. Chỉ hiển thị sẵn sàng khi có build `game-logistics/dist/index.html`; nếu chưa có phải hiển thị **"Đang chuẩn bị"** ngay tại danh sách.
   - **Mô phỏng 3D cũ — Teacher Simulator (đã dừng mở rộng):** Giữ nguyên lưu trữ tại `JobSimu3D/`, `game/` và Git ref `archive/teacher-simulator-3d`.
5. **Trợ lý La Bàn (`app/may-chat-api.php`, `app/may-knowledge.php`, `app/may-prompt.php`, `app/may-actions.php`, `app/may-widget.php`, `app/chat-providers.php`):**
   - Chatbot hướng nghiệp dùng RAG từ danh mục ngành đào tạo, cấu hình failover nhà cung cấp (Groq / Cloudflare) hoàn toàn ở phía server.
6. **Quản trị & Kiểm tra hệ thống (`admin.php`, `app/admin-chatbot.php`, `app/admin-simulations.php`, `app/majors-admin.php`, `app/admissions-admin.php`, `health.php`):**
   - Yêu cầu quyền `admin` (`require_admin()`).

---

## 2. NGUYÊN TẮC KIẾN TRÚC BẤT BIẾN (ARCHITECTURAL INVARIANTS)

Mọi Agent **BẮT BUỘC** tuân thủ các nguyên tắc sau:

1. **Bảo toàn ứng dụng PHP & Tài nguyên Teacher Simulator cũ:**
   - **KHÔNG** viết lại hoặc phá vỡ cấu trúc hiện tại của `index.php`, `app/bootstrap.php`, `app/functions.php`, `app/simulations.php`, `app/simulation-controller.php`.
   - **KHÔNG** xóa `JobSimu3D/` hoặc `game/` (Teacher Simulator); giữ nguyên để tham chiếu/khôi phục qua `archive/teacher-simulator-3d`.
   - Giữ nguyên khóa fail-closed của `api/game/*` (`503 GAME_SYNC_UNAVAILABLE`); **KHÔNG** mở lại API game cũ và **KHÔNG** sửa đổi/xóa bảng cũ trong `database/schema.sql`. API cho Logistics dùng namespace riêng `api/logistics/*` và migration cộng thêm tương thích ngược.

2. **Bảo mật dữ liệu, mã nguồn & phân quyền:**
   - Tuyệt đối không commit `config.php`, `.env`, `*.sqlite`, `*.zip`, `database/backups/` hay API key vào Git.
   - Duy trì chặn truy cập HTTP trong [`.htaccess`](file:///home/minhphuc/jobsimu/.htaccess) đối với `app/`, `database/`, `data/`, `jobsimu_hnv_data/`, `scripts/`, `docs/`, `markdown/`, `JobSimu3D/`, `tests/`, `node_modules/`, `zip/`, `.git/`, `game-logistics/src/`, `game-logistics/scripts/`, `game-logistics/tests/`, `game-logistics/node_modules/`, cùng `config.php`, `.env`, `*.sql`, `*.zip`, `*.md`.
   - Mọi endpoint đọc/ghi dữ liệu cá nhân phải kiểm tra phiên đăng nhập (`require_login()`), `user_id` tại server (chống IDOR), CSRF token cho POST (`verify_csrf()`), prepared statements và output escaping (`e()`).
   - Không gửi API key AI xuống client; không tin điểm số hoặc `user_id` do client tự gửi.

3. **Gameplay xác định & Không dùng LLM trong vòng chơi:**
   - Tính điểm mô phỏng 2D (`calculate_simulation_result()`), đánh giá tâm trắc (`score_assessment_scientific()`), và logic 3D Logistics (`sessionReducer` / inventory & order state machine) phải chạy xác định (deterministic) và kiểm thử tự động được.
   - Tuyệt đối không dùng `eval()`, không dùng LLM quyết định điểm số, tồn kho, trạng thái học sinh hay điều phối nhiệm vụ.

4. **Trung thực dữ liệu, giao diện & chuẩn mực sư phạm:**
   - Đối tượng sử dụng là **học sinh THPT, giáo viên, phụ huynh**: không hiển thị mã kỹ thuật thô (`SINGLE_CHOICE`, `TRADE_OFF`, `null`, `undefined`, `NaN`), không dịch máy sai ngữ cảnh, không gắn nhãn *"Tình huống khẩn cấp"* cho hoạt động bình thường.
   - Không dùng chỉ số đánh giá đơn lẻ để kết luận *"phù hợp X%"* hay *"không phù hợp nghề"*; không dùng lời khen phóng đại (*"đỉnh cao"*, *"xuất sắc"*, *"bậc thầy"*) hay khẳng định năng lực tuyệt đối sau một lượt mô phỏng ngắn.
   - Phân biệt rõ **"Chưa có dữ liệu xác minh"** với giá trị `0` trong tuyển sinh; phân biệt tình huống giả lập, dữ liệu tự khai, dữ liệu gameplay và dữ liệu chính thức có nguồn dẫn.
   - Chức năng chưa triển khai trên môi trường chạy phải hiển thị **"Đang chuẩn bị"** ngay tại danh sách, không quảng bá như đã sẵn sàng.
   - Bối cảnh 3D ưu tiên là **Trung tâm phân phối Logistics — Hành trình của một đơn hàng** (vai nhân viên vận hành kho & hỗ trợ điều phối đơn hàng), tách biệt báo cáo hành vi quan sát được và tự phản tư của học sinh.

---

## 3. CHẠY LOCAL & KIỂM THỬ

- **Chạy web server local:**
  ```bash
  php -S localhost:8000 -t /home/minhphuc/jobsimu
  ```
- **Chạy kiểm thử Logistics Simulator (`game-logistics/`):**
  ```bash
  cd /home/minhphuc/jobsimu/game-logistics && npm run typecheck && npm test && npm run build
  ```
- **Chạy các bộ kiểm thử chính trong `tests/`:**
  ```bash
  php tests/simulation-audit-regression-test.php
  php tests/security-performance-test.php
  php tests/cumulative-assessment-feedback-test.php
  php tests/journey-logic-test.php
  php tests/journey-state-test.php
  php tests/result-logic-test.php
  php tests/may-knowledge-test.php
  php tests/may-actions-test.php
  php tests/may-chat-test.php
  php tests/chat-providers-test.php
  ```
- Luôn kiểm thử giao diện trên cả desktop (`1440px`) và mobile (`360px`), kiểm tra lỗi console và tràn ngang (`scrollWidth <= innerWidth`).

---

## 4. QUY TRÌNH TỰ CHỦ, BACKUP & TRIỂN KHAI

1. **Commit, Push & Merge tự chủ:**
   - Trong phạm vi nhiệm vụ Logistics Career Simulator được chủ dự án giao, Agent tự động phát triển trên nhánh nhiệm vụ, chạy kiểm thử bắt buộc, commit rõ ràng, ghi nhận SHA trước/sau merge và cập nhật `docs/LOGISTICS_DEVELOPMENT_PROGRESS.md`.
   - Không force push, không ghi đè thay đổi của người dùng, không xóa lịch sử Git.
2. **Bảo vệ dữ liệu & Migration:**
   - Chỉ dùng migration cộng thêm, tương thích ngược; không xóa/ghi đè bảng dữ liệu cũ.
   - Trước khi áp dụng migration hoặc triển khai lên production, bắt buộc có bản backup toàn vẹn (source + database + runtime config) lưu ngoài `public_html`.
3. **Triển khai cPanel & Rollback:**
   - Chỉ triển khai lên production khi build và test bắt buộc đạt, và backup đã được xác minh.
   - Đọc thông tin đăng nhập cPanel (`CPANEL_HOST`, `CPANEL_USER`, `CPANEL_PASS` / API token) từ `.env` hoặc biến môi trường cục bộ (tuyệt đối không lưu mật khẩu vào Git hay `AGENTS.md`), không ghi đè `config.php` / `.env` trên server, kiểm tra lại HTTPS/health/game sau khi upload, và rollback code an toàn nếu phát hiện lỗi nghiêm trọng.
   - Nếu thiếu kênh/credential triển khai tự động trên máy cục bộ, hoàn thành build + script + báo cáo chính xác blocker, không giả lập trạng thái đã deploy.
