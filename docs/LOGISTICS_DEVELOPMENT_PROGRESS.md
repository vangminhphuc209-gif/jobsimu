# LOGISTICS DEVELOPMENT PROGRESS

> **Single Source of Truth:** [`docs/LOGISTICS_SIMULATOR_MASTER_SPEC.md`](file:///home/minhphuc/jobsimu/docs/LOGISTICS_SIMULATOR_MASTER_SPEC.md)  
> **Working Branch:** `feat/logistics-simulator-3d`  
> **Teacher Archive:** `archive/teacher-simulator-3d` (`347ca73efb11ca0a73435f05257ce536f856f78f`)

| Phase | Task ID | Mô tả | Trạng thái | Ghi chú / Kiểm thử đã chạy |
|---|---|---|---|---|
| P0 | P0-01..04 | Audit repo, lưu trữ Teacher Simulator, cập nhật `AGENTS.md`, tạo bộ tài liệu | `VERIFIED` | Commit `bb908c0`, tag/branch `archive/teacher-simulator-3d` |
| P1 | P1-01..03 | Tải 7 pack CC0 Kenney, nhúng texture GLB, validate 24 assets (0 lỗi, 1.57 MB), Asset Gallery | `VERIFIED` | `npm run assets:extract && npm run assets:validate` PASS; WebGL2 render verified in Chrome |
| P2 | P2-01..02 | Khởi tạo `game-logistics/` (Babylon.js 7.54.3 + TS strict + Vite 6 + Vitest), EventBus, Audio, LocalSave, ApiClient | `VERIFIED` | `npm run typecheck`, `npm test` (4/4), `npm run build` PASS |
| P3 | P3-01 | Bản đồ kho 30×22m (6 vùng A–F), collision, FPP controller, raycast 2.6m, biển chỉ dẫn tiếng Việt | `VERIFIED` | Render thực tế trên Chrome WebGL2, không lỗi console |
| P4 | P4-01 | Domain reducer thuần & Scenario T0–T7 (`NB-01`, `BT-02`, `PN-03`, `SO-101..103`) | `VERIFIED` | 4/4 Vitest unit tests PASS |
| P5 | P5-01 | Hybrid WMS 2D đồng bộ 1-1 với state kho và đơn hàng | `VERIFIED` | Mở/chuyển tab/kiểm đếm/nhập/xuất đồng bộ trực tiếp |
| P6 | P6-01 | 3 NPC (Chú Hùng, Anh Tuấn, Chị Lan) + hội thoại có cấu trúc | `VERIFIED` | Xác minh trên Chrome |
| P7 | P7-01 | UI/UX học sinh THPT, desktop 1440px & mobile 360px/500px, joystick, accessibility, WebGL fallback | `VERIFIED` | `overflowX: false` trên cả desktop và mobile |
| P8 | P8-01 | Khảo sát trước/sau, tự phản tư, báo cáo bằng chứng (`observed`/`assisted`/`not_observed`) | `VERIFIED` | Không dùng % phù hợp nghề |
| P9 | P9-01 | Tích hợp PHP (`app/simulation-3d.php`, `app/simulation-hub.php`, `app/functions.php`, `api/logistics/*`, migration `2026_20_logistics_simulator.sql`) | `VERIFIED` | `php -l` sạch; `tests/logistics-api-test.php` PASS; regression tests PASS |
| P10 | P10-01 | Tối ưu tải (< 15 MB: ~2.8 MB tổng), instancing/shared materials, disposal | `VERIFIED` | Tổng GLB+Audio = 1.57 MB, JS/CSS gzip ~1.2 MB |
| P11 | P11-01 | Unit + Integration + Visual Chrome + PHP Regression | `VERIFIED` | Vitest 4/4, `logistics-api-test.php`, `simulation-audit-regression-test.php` 22/22, `security-performance-test.php` PASS |
| P12 | P12-01 | Git commit & merge `main` | `VERIFIED` | Commit & merge tự chủ trên local repo |
| P12 | P12-02 | Deploy lên cPanel production (`https://huongnghiepptnt.4devvn.com/`) | `BLOCKED` | `.env` cục bộ chưa có `CPANEL_HOST`/`CPANEL_USER`/`CPANEL_PASS` hoặc SSH key |

## 2026-12-04 — Equipment missions and transparent task points

- Branch: `feat/logistics-scored-equipment`; base SHA: `7c6ae965e20c4e505c5426cf72f3b0040e08722f`. Not merged or deployed; post-merge SHA not applicable.
- Eight bounded task milestones total 100 points (15/15/15/10/15/10/10/10). Completion points are not a validated aptitude scale or career-fit percentage. Repeating an action does not increase points; hints and retries are disclosed separately, without speed penalties.
- Added original procedural forklift and electric tow tractor with forks/mast/guard/wheels and trailer/coupling/pallet respectively. Three ordered safety/coordination decisions per vehicle; forklift available in putaway, tug in dispatch. These are optional 10-point tasks, not driving physics or animated cargo transport.
- NPCs normalize to 1.72 m using loaded hierarchy bounds; camera collision ellipsoid offset aligns resting eye height to 1.65 m. Existing stylized character meshes remain; no claim of photorealistic replacement.
- Report v2 includes task breakdown, evidence, retries/support and exploratory career feedback gated on completed shift, at least six tasks, post-survey and reflection. Interest is self-report. Client-calculated results remain unverified by server and must not be used as academic grades or rankings.
- Preserved existing local save schema and PHP APIs. Rejected attempts now persist locally. Blocked repeat receiving/packing, resolving before reporting, and early reflection submission. Escaped reflection text in HTML report.
- Validation: typecheck, production build, 9/9 Vitest tests (full shift, bounded scores, unsafe/out-of-order/duplicate equipment decisions, insufficient evidence, geometry via Babylon NullEngine), 24 existing assets validated without errors. Existing large Babylon bundle warning remains.
- Pending: browser desktop 1440px/mobile 360px visual, collision and overflow checks; Chromium executable is missing in this environment. PHP CLI is unavailable, so PHP regression suites were not run. No production backup/deployment attempted.
- Remaining simulator work: actual vehicle controls/load handling, animated cargo tied to inventory, richer realistic assets and repeated-session validation of any career guidance rubric.


## 2026-12-05 — Xe nâng, xác minh nghiệp vụ và hướng dẫn hành trình

- Nhánh `feat/logistics-journey-guidance`, base `eadcf3894eae52f7214a8eb597f69ca482411de9`. PR #22 đã merged; phần ghi nhận ngày 04/12 phía trên là trạng thái lịch sử tại lúc viết.
- Đã triển khai lái xe nâng, quét/nhận/đặt ba pallet có ID ổn định, đồng bộ tồn kho qua reducer, chống cất hàng trực tiếp từ WMS trong phiên mới. Sửa tầm mắt/canvas focus và hỗ trợ xoay nhìn bằng bàn phím.
- Máy chủ replay chuỗi nghiệp vụ, kiểm tra quyền/CSRF, retry và hoàn thành idempotent; không tin điểm client. Báo cáo tách điểm nhiệm vụ, hiểu công việc và tự khai. Bản lưu riêng tài khoản, giữ nguyên khóa cũ.
- Hướng dẫn spotlight dựa vào tiến trình bài thật, tiếp tục bài đầu tiên còn thiếu, không che lúc làm bài; migration tour cộng thêm và revision chống tab cũ ghi đè.
- Đã đạt: build/typecheck; 14/14 Vitest; 12 suite PHP regression; kiểm thử PHP tour/replay; HTTP toàn ca giả lập và quyền/retry/concurrency; trình duyệt hoàn thành 5 bài đánh giá, responsive 1440/768/360; thao tác xe nâng thật đưa PAL-NB-GOOD đến A01, pause/exit/reload. HTTP replay không thay thế kiểm thử gameplay toàn ca.
- Chưa merge/deploy. Còn kiểm chứng toàn ca 3D trong một phiên, thiết bị trình diễn và trải nghiệm học sinh. Xe kéo/rơ-moóc động và xuất phần SO-103 chưa triển khai. Không tuyên bố đạt toàn bộ yêu cầu nghiệm thu.
- Chi tiết kiến trúc, migration/rollback, kịch bản demo và giới hạn: [LOGISTICS_JOURNEY_RELEASE.md](LOGISTICS_JOURNEY_RELEASE.md).

## 2026-12-08 — Rà soát bằng chứng và hồ sơ hướng nghiệp

- Nhánh `codex/logistics-evidence-upgrade`, base `7a0576a39f0972eaa4a705a6ae257859d592a465`. Chưa merge hoặc deploy production.
- Báo cáo khảo sát có tóm tắt dễ đọc từng bài và tổng hợp 5 bài; ngành gợi ý nhanh chỉ hiển thị khi liên kết danh mục đã được duyệt và không có xung đột. Điểm kỳ thi tự khai được nhập trong form hồ sơ học tập, không dùng để dự đoán trúng tuyển.
- Game 3D tiếp tục báo cáo hành vi quan sát, hỗ trợ và tự phản tư riêng; một ca mô phỏng không đủ để kết luận phù hợp ngành.
- Kiểm tra tại repo: typecheck, 18 unit test, build, 24 asset hợp lệ; 9 ca kiểm thử báo cáo tích lũy và các suite PHP regression đã chạy đạt. Không kiểm thử trình duyệt trong đợt này theo quy định AGENTS.md hiện hành.

## 2026-12-08 — Phase 1 hiệu năng

- Nhánh `codex/logistics-evidence-upgrade`, base `622a3ce1677094f5d604a3b9325998798b4a43a4`. Trang giới thiệu không tự tải iframe game; tải kho 3D và xác định tài khoản chạy song song.
- Kiểm kê build và giới hạn đo đạc: [PERFORMANCE_PHASE1.md](PERFORMANCE_PHASE1.md). Không đo hoặc triển khai production.

## 2026-12-08 — Phase 2 kế hoạch từ hồ sơ

- Báo cáo 5 bài nay có lựa chọn ngành và ba nhiệm vụ theo tháng dựa trên hồ sơ tự khai, có kiểm tra ngành và chống thêm trùng ở server.
- Chi tiết, kiểm thử và giới hạn dữ liệu: [ASSESSMENT_PLAN_PHASE2.md](ASSESSMENT_PLAN_PHASE2.md). Chưa triển khai production.

## 2026-12-08 — Phase 4 thử nghiệm Logistics 3D với học sinh

- Đã chuẩn bị kịch bản, hai phiếu kiểm tra hiểu quy trình trước/sau, phiếu quan sát và tiêu chí chọn việc cần sửa. Chưa có học sinh thực hiện ca trong đợt này.
- Sửa gợi ý lưu kho cho ca xe nâng và bắt đầu lại từ mức gợi ý đầu khi chuyển bước. Typecheck, 19 kiểm thử game, build và kiểm tra phát lại nghiệp vụ PHP trọn ca đều đạt.
- Hướng dẫn tổ chức: [LOGISTICS_PLAYTEST_PHASE4.md](LOGISTICS_PLAYTEST_PHASE4.md).

## 2026-12-08 — Phase 5 khả năng đọc và thao tác trên thiết bị thật

- Cải thiện khả năng đọc báo cáo trên màn hình hẹp, bổ sung điều khiển xe nâng cảm ứng và trạng thái tải. Bản lưu khôi phục vị trí đi bộ hoặc trạng thái xe, bước phản tư và lối xem lại báo cáo.
- Typecheck, 22 kiểm thử game, build, phát lại nghiệp vụ trọn ca, kiểm thử tích hợp Logistics và báo cáo PHP, cùng kiểm tra HTTP local đều đạt. Chờ kiểm tra thực tế bố cục, vùng chạm, console và khả năng chơi tiếp trên thiết bị.
- Phiếu nghiệm thu: [REAL_DEVICE_PHASE5.md](REAL_DEVICE_PHASE5.md).

## 2026-12-12 · Phân luồng kiện, nhận diện kho và HUD

- Lát cắt IN-01 thêm băng chuyền procedural, bảng điều khiển kiểm tình trạng kiện và hai luồng lưu kho/cách ly. Chọn sai giữ nguyên vị trí kiểm đếm. Xác nhận sau khi kiểm đủ dùng sự kiện RECEIVE_COUNT và bộ xác thực WMS hiện hữu. Tiến độ xem từng kiện được giữ trong phiên chơi, số đếm đã xác nhận tiếp tục dùng cơ chế lưu ca hiện hữu.
- Kho có sàn bê tông, vật liệu kim loại sơn, cao su và carton, vạch đi bộ, ánh sáng nền và một shadow map cho vật thể tĩnh ở cấu hình tiêu chuẩn. Chế độ nhẹ bỏ texture bê tông và shadow map. Mười bốn con lăn dùng chung một mesh gốc. Giữ bố cục sáu khu, cơ chế xe nâng, đơn hàng, và tiến độ lưu.
- HUD thêm keycap E bề mặt sáng, bảng tối tương phản, progress có tên, phím M mở WMS, và giữ Tab làm phím tắt khi đang khóa con trỏ. Modal giữ vòng focus. Báo cáo có số đếm đạt/cách ly và hoạt động phản tư về đường đi của một kiện lỗi.
- Tài nguyên do mã sinh ở runtime được ghi trong phần proceduralAssets. Trình xác thực trên bản làm việc riêng báo 24 tài nguyên hiện có, 0 lỗi, 1.570,5 KiB. Không thêm tệp GLB, texture tải qua mạng hay âm thanh bên thứ ba.
- Đã chạy TypeScript check, 25 kiểm thử Vitest và build local. Vite báo chunk Babylon chính vượt 500 kB. NullEngine kiểm tra cấu trúc băng chuyền, va chạm và chia sẻ material. Kiểm tra hiển thị, cảm giác điều khiển và FPS trên thiết bị học sinh chưa thực hiện.

## 2026-12-12 — Kho Logistics theo thiết kế công nghiệp

- Dựng lại cửa dock, sân xe, kệ pallet, trạm nhập và phân luồng, bàn in nhãn và tập kết. Kiện và thiết bị diễn hoạt theo thao tác được xác nhận trong ca.
- Bổ sung PBR, bóng tiếp xúc, HDR cho High, âm thanh máy, HUD tương phản và ba preset đồ họa. Bản build giảm từ 7,14 MB xuống 4,59 MB sau khi giới hạn các import Babylon.js.
- [Thiết kế, manifest và kịch bản kiểm thử thủ công](LOGISTICS_INDUSTRIAL_WAREHOUSE.md). Nghiệm thu trực quan, FPS thiết bị và triển khai production đang chờ.
