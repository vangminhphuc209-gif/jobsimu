# AGENTS.md — HƯỚNG NGHIỆP 360 (JOBSIMU)

> **Repository:** `vangminhphuc209-gif/jobsimu`  
> **Website tham chiếu:** `https://huongnghiepptnt.4devvn.com/` (cPanel · PHP + MySQL/MariaDB)  
> **Tài liệu thiết kế 3D:** [`docs/TEACHER_8A_REDESIGN.md`](file:///home/minhphuc/jobsimu/docs/TEACHER_8A_REDESIGN.md) · [`docs/game3d.md`](file:///home/minhphuc/jobsimu/docs/game3d.md)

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
   - **Mô phỏng 3D:** Bản chính bằng Unity 6 (`JobSimu3D/`, scene `JobSimu3D/Assets/_JobSimu/Scenes/SharedFrameworkDemo.unity`) cho tiết Khoa học tự nhiên Lớp 8A (THCS Bình Minh); bản web chuyển tiếp Babylon.js nằm tại `game/` (`app/simulation-3d.php`). Chỉ hiển thị sẵn sàng khi có build `game/dist/index.html` (`simulation_3d_available()`); nếu chưa có phải hiển thị **"Đang chuẩn bị"** ngay tại danh sách.
5. **Trợ lý La Bàn (`app/may-chat-api.php`, `app/may-knowledge.php`, `app/may-prompt.php`, `app/may-actions.php`, `app/may-widget.php`, `app/chat-providers.php`):**
   - Chatbot hướng nghiệp dùng RAG từ danh mục ngành đào tạo, cấu hình failover nhà cung cấp (Groq / Cloudflare) hoàn toàn ở phía server.
6. **Quản trị & Kiểm tra hệ thống (`admin.php`, `app/admin-chatbot.php`, `app/admin-simulations.php`, `app/majors-admin.php`, `app/admissions-admin.php`, `health.php`):**
   - Yêu cầu quyền `admin` (`require_admin()`).

---

## 2. NGUYÊN TẮC KIẾN TRÚC BẤT BIẾN (ARCHITECTURAL INVARIANTS)

Mọi Agent **BẮT BUỘC** tuân thủ các nguyên tắc sau:

1. **Bảo toàn ứng dụng PHP & Bản chuyển tiếp `game/`:**
   - **KHÔNG** viết lại hoặc phá vỡ cấu trúc hiện tại của `index.php`, `app/bootstrap.php`, `app/functions.php`, `app/simulations.php`, `app/simulation-controller.php`, `app/simulation-3d.php`.
   - Giữ `game/` (Babylon.js) trong giai đoạn chuyển tiếp; **KHÔNG** xóa `game/` và **KHÔNG** tự ý trỏ cổng website sang Unity khi chưa có phê duyệt riêng.
   - Giữ nguyên khóa fail-closed của `api/game/*` (`503 GAME_SYNC_UNAVAILABLE`); **KHÔNG** mở lại API game cũ và **KHÔNG** sửa đổi bảng cũ trong `database/schema.sql`.

2. **Bảo mật dữ liệu, mã nguồn & phân quyền:**
   - Tuyệt đối không commit `config.php`, `.env`, `*.sqlite`, `*.zip`, `database/backups/` hay API key vào Git.
   - Duy trì chặn truy cập HTTP trong [`.htaccess`](file:///home/minhphuc/jobsimu/.htaccess) đối với `app/`, `database/`, `data/`, `jobsimu_hnv_data/`, `scripts/`, `docs/`, `markdown/`, `JobSimu3D/`, `tests/`, `node_modules/`, `zip/`, `.git/`, cùng `config.php`, `.env`, `*.sql`, `*.zip`, `*.md`.
   - Mọi endpoint đọc/ghi dữ liệu cá nhân phải kiểm tra phiên đăng nhập (`require_login()`), `user_id` tại server (chống IDOR), CSRF token cho POST (`verify_csrf()`), prepared statements và output escaping (`e()`).
   - Không gửi API key AI xuống client; không tin điểm số hoặc `user_id` do client tự gửi.

3. **Gameplay xác định & Không dùng LLM trong vòng chơi:**
   - Tính điểm mô phỏng 2D (`calculate_simulation_result()`), đánh giá tâm trắc (`score_assessment_scientific()`), và logic 3D (`ScenarioSession`) phải chạy xác định (deterministic) và kiểm thử tự động được.
   - Tuyệt đối không dùng `eval()`, không dùng LLM quyết định điểm số, trạng thái học sinh hay điều phối nhiệm vụ.

4. **Trung thực dữ liệu, giao diện & chuẩn mực sư phạm:**
   - Đối tượng sử dụng là **học sinh THPT, giáo viên, phụ huynh**: không hiển thị mã kỹ thuật thô (`SINGLE_CHOICE`, `TRADE_OFF`, `null`, `undefined`, `NaN`), không dịch máy sai ngữ cảnh (ví dụ: dùng *"phiếu phản hồi cuối giờ"*, không dùng *"phiếu thoát hiểm"*), không gắn nhãn *"Tình huống khẩn cấp"* cho hoạt động bình thường.
   - Không dùng chỉ số đánh giá đơn lẻ để kết luận *"phù hợp X%"* hay *"không phù hợp nghề"*; không dùng lời khen phóng đại (*"đỉnh cao"*, *"xuất sắc"*, *"bậc thầy"*) hay khẳng định năng lực tuyệt đối sau một lượt mô phỏng ngắn.
   - Phân biệt rõ **"Chưa có dữ liệu xác minh"** với giá trị `0` trong tuyển sinh; phân biệt tình huống giả lập, gợi ý AI và dữ liệu chính thức có nguồn dẫn.
   - Chức năng chưa triển khai trên môi trường chạy phải hiển thị **"Đang chuẩn bị"** ngay tại danh sách, không quảng bá như đã sẵn sàng.
   - Bối cảnh 3D chuẩn hóa là **Trường THCS Bình Minh — Lớp 8A** (Khoa học tự nhiên, Cô Mai), lưu cục bộ trung thực (`LocalSaveStore`), không gán nhãn hay tự chẩn đoán tâm lý học sinh.

---

## 3. CHẠY LOCAL & KIỂM THỬ

- **Chạy web server local:**
  ```bash
  php -S localhost:8000 -t /home/minhphuc/jobsimu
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

## 4. CỔNG PHÊ DUYỆT CON NGƯỜI (HUMAN APPROVAL GATES)

Agent **BẮT BUỘC DỪNG VÀ XIN PHÉP NGƯỜI DÙNG** trước khi:

1. Áp dụng migration lên cơ sở dữ liệu thật hoặc can thiệp lịch sử Git.
2. Chỉnh sửa routing/cổng `app/simulation-3d.php` / `app/simulation-controller.php` để chuyển sang Unity hoặc mở lại `api/game/*`.
3. Thay đổi quy tắc mở khóa tài khoản hàng loạt, nội dung nhạy cảm về tâm lý học đường hoặc công thức điểm ảnh hưởng dữ liệu lịch sử.
4. Tự merge lên `main` khi chưa review PR, hoặc triển khai lên production khi chưa có yêu cầu/phê duyệt trực tiếp từ người dùng.
   - **Triển khai cPanel khi được người dùng ủy quyền:** Chỉ thực hiện khi người dùng yêu cầu trực tiếp; đọc thông tin đăng nhập cPanel (`CPANEL_HOST`, `CPANEL_USER`, `CPANEL_PASS` / API token) từ `.env` hoặc biến môi trường cục bộ (tuyệt đối không lưu mật khẩu vào Git hay `AGENTS.md`), không ghi đè `config.php` / `.env` trên server, và kiểm tra lại trang sau khi upload.
