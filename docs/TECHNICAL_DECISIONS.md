# TECHNICAL DECISIONS — LOGISTICS CAREER SIMULATOR 3D

> **Last updated:** 2026-12-01  
> **Baseline Commit:** `347ca73efb11ca0a73435f05257ce536f856f78f`  
> **Teacher Simulator Archive Ref:** `archive/teacher-simulator-3d` (branch + tag `archive/teacher-simulator-3d-20261201`)

---

## TD-01: Tách `game-logistics/` khỏi `game/` (Teacher Simulator)
- **Quyết định:** Tạo thư mục `game-logistics/` riêng biệt cho Logistics Career Simulator thay vì ghi đè `game/`.
- **Lý do:** Nguyên tắc bảo toàn bắt buộc không xóa/phá vỡ mã nguồn Teacher Simulator (`game/`, `JobSimu3D/`). `game-logistics/` dùng cùng stack Babylon.js 7.x + TypeScript + Vite 6.x đã kiểm chứng trên môi trường local (Node v22.23.4, npm 10.9.9).
- **Hệ quả:** `app/simulation-3d.php` hỗ trợ `?career=chuyen-vien-logistics` (trỏ tới `game-logistics/dist/index.html`) và giữ `?career=giao-vien` (archived/read-only) khi cần.

## TD-02: Bảo toàn `api/game/*` và tạo `api/logistics/*` riêng
- **Quyết định:** Giữ nguyên khóa `503 GAME_SYNC_UNAVAILABLE` trên `api/game/*`; xây dựng `api/logistics/{start,events,session,finish}.php` và migration cộng thêm `database/migrations/2026_20_logistics_simulator.sql`.
- **Lý do:** Không mở lại API game cũ thiếu kiểm tra sở hữu/reducer xác định; tách biệt schema giúp không ảnh hưởng bảng `simulation_attempts` hay `assessments` hiện có.

## TD-03: Asset Pipeline không phụ thuộc Blender thủ công
- **Quyết định:** Ưu tiên tải tài nguyên GLB/glTF 2.0 và âm thanh/font CC0/CC-BY từ nguồn chính thức (Kenney, Quaternius, OpenGameArt, Google Fonts, Lucide) kết hợp procedural meshes/textures bằng Babylon.js (`MeshBuilder`, `DynamicTexture`, `StandardMaterial`/`PBRMaterial`, mesh instancing) cho kết cấu kho (tường, sàn, cột, kệ, thùng carton, vạch an toàn, biển chỉ dẫn tiếng Việt).
- **Lý do:** Chủ dự án không thao tác Blender thủ công; Babylon.js procedural + Kenney/Quaternius GLB giúp kiểm soát chính xác kích thước mét, collision, instancing và dung lượng tải (< 15 MB).

## TD-04: Lưu ý kiểm thử PHP hiện hành (Pre-existing Baseline)
- **Quan sát khi chạy `tests/*.php` ngày 2026-12-01:**
  - `simulation-audit-regression-test.php`: 22/22 PASS.
  - `security-performance-test.php`, `preservation-regression-test.php`, `result-logic-test.php`, `user-roadmap-test.php`, `journey-logic-test.php`, `journey-state-test.php`, `cumulative-assessment-feedback-test.php`, `may-*-test.php`, `chat-providers-test.php`, `psychometrics-test.php`, `soka-and-constraint-test.php`: PASS.
  - `recommendations-test.php`, `signup-schools-test.php`, `training-majors-test.php`: SKIP do PHP CLI thiếu `pdo_sqlite`.
  - `post-merge-integration-scenarios-test.php`: FAIL ở Tình huống 9 (`Duplicate entry '1-2026-Thi tốt nghiệp THPT-A00-Toàn quốc'`) — lỗi dữ liệu seed lặp có sẵn trước khi bắt đầu Logistics Simulator.
- **Quyết định:** Ghi nhận trung thực baseline này, không sửa đổi test cũ ngoài phạm vi Logistics trừ khi có regression mới do thay đổi của chúng ta gây ra.

## TD-05: Kênh Deploy cPanel
- **Quan sát:** `.env` hiện chỉ có `GROQ_API_KEY`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`; chưa có `CPANEL_HOST`, `CPANEL_USER`, `CPANEL_PASS` / SSH key trên máy cục bộ.
- **Quyết định:** Chuẩn bị đầy đủ script build, backup manifest và `docs/LOGISTICS_DEPLOYMENT.md`; nếu đến Phase 12 vẫn chưa có credential cPanel trong `.env`/env, dừng deploy production và báo cáo chính xác blocker thay vì giả lập.
