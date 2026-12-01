# LOGISTICS DEVELOPMENT PROGRESS

> **Single Source of Truth:** [`docs/LOGISTICS_SIMULATOR_MASTER_SPEC.md`](file:///home/minhphuc/jobsimu/docs/LOGISTICS_SIMULATOR_MASTER_SPEC.md)  
> **Working Branch:** `feat/logistics-simulator-3d`  
> **Teacher Archive:** `archive/teacher-simulator-3d` (`347ca73efb11ca0a73435f05257ce536f856f78f`)

| Phase | Task ID | Mô tả | Trạng thái | Commit SHA | Ghi chú / Kiểm thử |
|---|---|---|---|---|---|
| P0 | P0-01 | Kiểm tra repo, PHP tests, `game/` Vitest & build, DB `careers` | VERIFIED | `347ca73` | `chuyen-vien-logistics` (id=39) có sẵn; PHP & Vitest baseline đã ghi nhận |
| P0 | P0-02 | Lưu trữ Teacher Simulator (`archive/teacher-simulator-3d` branch + tag) | VERIFIED | `347ca73` | Branch & tag tạo tại `347ca73efb11ca0a73435f05257ce536f856f78f` |
| P0 | P0-03 | Cập nhật `AGENTS.md` theo định hướng Logistics 3D | VERIFIED | pending | Đã cập nhật ưu tiên Logistics, giữ nguyên bảo mật |
| P0 | P0-04 | Hệ thống tài liệu `docs/LOGISTICS_*.md`, `ASSET_*.md`, `TECHNICAL_DECISIONS.md` | IN_PROGRESS | pending | Đang hoàn thiện bộ tài liệu Phase 0 |
| P1 | P1-01 | Khảo sát & tải assets thực tế (Kenney/Quaternius/OpenGameArt/Fonts) | TODO | — | Kiểm tra license, SHA-256, lưu cache ngoài webroot |
| P1 | P1-02 | Script asset pipeline (`fetch`, `validate`, `manifest`) | TODO | — | Tạo `asset-manifest.json`, `ASSET_AUDIT.md`, `ASSET_LICENSES.md` |
| P1 | P1-03 | Asset Gallery / Scene Lab & kiểm thử render WebGL2 | TODO | — | Chụp ảnh nghiệm thu trước khi dựng map |
| P2 | P2-01 | Khởi tạo `game-logistics/` (Vite + TS + Babylon.js + Vitest + Playwright) | TODO | — | Tách domain logic & rendering |
| P2 | P2-02 | Core systems (`GameEngine`, `SceneManager`, `EventBus`, `Input`, `Interaction`, `Save`) | TODO | — | Unit tests cho state & save |
| P3 | P3-01 | Bản đồ kho 30x22m (6 vùng A–F), collision, FPP controller, biển chỉ dẫn VN | TODO | — | Kiểm thử không xuyên tường, mobile + desktop |
| P4 | P4-01 | Domain reducer + T0–T7 + Scenario Engine (SO-101, SO-102, SO-103) | TODO | — | Unit tests deterministic |
| P5 | P5-01 | Hybrid WMS 2D interface đồng bộ real-time với 3D | TODO | — | Tab Nhập/Tồn/Đơn/Ngoại lệ/Bàn giao |
| P6 | P6-01 | NPC (Quản lý kho, Nhân viên vận hành, Giao nhận) + hội thoại có cấu trúc | TODO | — | Không dùng LLM quyết định gameplay |
| P7 | P7-01 | UI/UX học sinh THPT, accessibility, responsive, giảm chuyển động | TODO | — | Kiểm thử 1440px & 360px |
| P8 | P8-01 | Đánh giá hành vi khách quan, khảo sát trước/sau, báo cáo có evidence | TODO | — | Không gán nhãn % phù hợp |
| P9 | P9-01 | Tích hợp PHP (`app/simulation-3d.php`, `simulation-hub.php`, `api/logistics/*`, migration) | TODO | — | CSRF, IDOR, prepared statements, regression tests |
| P10 | P10-01 | Tối ưu hiệu năng (< 15MB, instancing, FPS, fallback WebGL) | TODO | — | Đo thực tế trên Chrome |
| P11 | P11-01 | Unit + Integration + E2E Playwright + Visual screenshot + Regression | TODO | — | Toàn bộ suite xanh |
| P12 | P12-01 | Commit, merge, backup manifest, deploy cPanel (nếu có credential) | TODO | — | Báo cáo trung thực từng trạng thái |
