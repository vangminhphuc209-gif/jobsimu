# Logistics 3D và hướng dẫn hành trình — bản triển khai 05/12/2026

## Phạm vi và mốc gốc

- Nhánh: `feat/logistics-journey-guidance`.
- Base: `eadcf3894eae52f7214a8eb597f69ca482411de9`.
- Đã kiểm tra trực tiếp PR #22: **merged**, không phải PR đang mở. `main` vẫn ở merge commit này khi bắt đầu và khi tiếp tục phiên làm việc.
- Working tree ban đầu sạch. Không kế thừa thay đổi chưa commit của người dùng; không reset, clean hoặc stash.
- Teacher Simulator, `api/game` fail-closed, kết quả đánh giá và dữ liệu tuyển sinh được giữ nguyên.
- Hạn yêu cầu: 08/12/2026, Asia/Bangkok. Ưu tiên trước hạn là luồng hoạt động được và bằng chứng kiểm thử; không coi ngày bàn giao là bằng chứng chất lượng.

## Danh sách nghiệm thu

| Phần | Tiêu chí | Trạng thái |
|---|---|---|
| Baseline | Typecheck, 9 kiểm thử Logistics cũ và build trước thay đổi | Đã chạy đạt trong phiên đầu |
| PHP regression | 12 suite liên quan trên DB thử biệt lập | Đạt trên bản sửa |
| Hướng dẫn | Spotlight, mũi tên, mục tiêu bấm được, Escape, cleanup | Đã kiểm tra trình duyệt ở 1440/768/360 px |
| Bài đánh giá | Đăng nhập → Holland → điều kiện → Big Five → CAAS → MBTI → EQ → báo cáo | Đã thao tác thật bằng Playwright; kết quả được server lưu |
| Tiến trình | Lấy bài đầu tiên còn thiếu từ cấu hình hiện có; không hoàn thành bài bằng nút tour | Đã kiểm thử PHP và HTTP |
| Đồng bộ tour | Tài khoản/phiên bản riêng, revision chống tab cũ ghi lùi, fallback khi API lỗi | Đã triển khai; stale revision đã kiểm thử HTTP |
| Pallet | Một nơi sở hữu; quét, nhận, đặt, cách ly; WMS cập nhật từ reducer | Đạt unit tests; trình duyệt đã lái/nhận/đặt PAL-NB-GOOD, tạm dừng, rời xe và tải lại |
| API Logistics | Kiểm tra trình tự, IDOR/CSRF, retry, transaction, finish idempotent, bỏ điểm client | Đã kiểm thử qua HTTP thật |
| Báo cáo | Điểm nhiệm vụ, minh chứng, hiểu công việc, tự khai tách riêng | Đã triển khai; không có phần trăm phù hợp nghề |
| Xe kéo | Kiểm tra và điều phối an toàn hiện có | Chưa triển khai lái xe kéo/rơ-moóc động |
| Production | Backup xác minh, deploy, kiểm tra sau deploy | Chưa thực hiện; chưa có kênh triển khai được xác minh |

## Kiến trúc và trạng thái game

`game-logistics/src/domain/transport.ts` định nghĩa ba pallet có ID ổn định, số lượng, đích và vị trí nhập. `GameState.transport` chứa một xe nâng và bảng sở hữu pallet:

- `receiving`: ở khu nhập, chưa thuộc xe/kệ.
- `forklift`: `vehicle.load` tham chiếu đúng pallet đó.
- `stored`: đặt tại ô lưu kho/cách ly, xe không còn giữ pallet.

`PALLET_LOAD` kiểm tra đã quét/kiểm đếm, chưa có tải, khoảng cách đầu càng, góc tiếp cận và độ cao. `PALLET_DROP` kiểm tra tải hiện tại và ô đích; sau đó gọi logic cập nhật tồn kho hiện có trong cùng một reducer transition. Giao diện WMS không được cất hàng trực tiếp với phiên mới. Animation chỉ đọc state.

Xe dùng chuyển động kinematic tốc độ thấp, kiểm tra thân/đầu càng với vật cản, dừng khi mở menu, kiểm tra vị trí rời xe. Không mô phỏng vật lý tải trọng hoặc cấp chứng chỉ vận hành. Pallet đặt vào **ô sàn trước kệ**, không đưa lên tầng kệ cao. Khối lượng kiện không phải mô hình vật lý đã hiệu chuẩn.

Sửa offset collider camera: Babylon lấy eye position trừ bán trục ellipsoid rồi cộng offset. Với bán trục 0,85 m, offset +0,05 m giữ mắt ở khoảng 1,65 m; offset cũ -0,8 m khiến mắt dâng lên khoảng 2,5 m khi va chạm sàn. Trình duyệt đã xác minh tầm mắt sau sửa.

Bản mới có bàn phím xoay đầu `Q/C`, nhìn lên/xuống `I/K`, ngoài chuột; đặt focus lại canvas sau đóng modal. Xe: `W/S` tiến/lùi, `A/D` rẽ, `R/F` nâng/hạ, `G` nhận/đặt, `E` vào/ra, Space dừng. Luyện lái có thể thực hiện đầu ca, trước nhận hàng.

## Server và lưu phiên

- Scenario mới: `logistics-v1.1`; rubric/report: `logistics-rubric-v3` / `logistics-report-v3`.
- `app/logistics-validator.php` replay sự kiện đã lưu, xác minh chuỗi nghiệp vụ và tính điểm từ mốc nhiệm vụ. Không đọc `client_summary` để chấm điểm.
- Các endpoint events/finish khóa dòng phiên trong transaction, kiểm tra ownership, CSRF và phiên bản; retry cùng seq/id/nội dung là no-op. Cùng seq nhưng nội dung khác bị từ chối. Sequence có thể có khoảng trống do thao tác bị từ chối cục bộ; phải tăng đối với sự kiện mới.
- Finish chỉ nhận khi replay tới `completed` và last_seq khớp; báo cáo đã có được trả nguyên vẹn khi retry. Không dùng `REPLACE` ghi lại báo cáo.
- Client gửi theo hàng đợi, retry đúng định danh; finish đợi hàng đợi. Journal nằm trong bản lưu để refresh có thể gửi lại. Lỗi đồng bộ giữ bản cục bộ, không mở khóa nghiệp vụ website.
- Save mới có namespace theo user ID hoặc guest, độc lập với khóa v1 cũ. Không xóa/ghi đè bản v1; không tự coi bản lưu cũ là phiên v1.1 đã xác minh. Phục hồi bản v1 qua bản phát hành cũ nếu cần.
- Phân biệt rõ: **nghiệp vụ server xác minh**, **tọa độ/va chạm do client báo**, **câu trả lời tự khai**. Không tuyên bố chống gian lận tuyệt đối. Server chưa mô phỏng liên tục quỹ đạo lái xe.
- Thao tác sai được ghi tại thiết bị; số lần sửa thao tác trong báo cáo client không phải bộ đếm server đã xác minh.

## Đánh giá và giới hạn

Điểm hoàn thành tối đa 100: kiểm đếm 15, lưu kho/cách ly 15, lấy hàng 15, đóng gói 10, báo cáo/đề xuất ngoại lệ 15, bàn giao 10, kiểm tra xe nâng 10, điều phối xe kéo 10. Mốc hoàn thành không cộng lặp; không trừ điểm chỉ vì thao tác chậm hoặc dùng gợi ý.

Hai câu kiểm tra hiểu công việc tách khỏi 100 điểm: tồn khả dụng `20−6=14`, hàng hỏng phải cách ly. Không chọn đủ thì ghi chưa đủ dữ liệu. Hứng thú và phản tư là dữ liệu tự khai. Nhận xét có minh chứng thao tác, không suy ra tính cách từ một hành động.

SO-103 có hai phương án: giữ đơn chờ bổ sung hoặc **đề nghị** giao 14 cuốn chờ xác nhận. Đề nghị chưa làm giảm tồn kho và chưa được ghi thành hàng đã giao. Đây là giới hạn nghiệp vụ có chủ ý; quy trình phê duyệt, lấy/đóng gói/xuất phần hàng SO-103 chưa được mô phỏng đầy đủ.

## Hướng dẫn website

- `app/journey-tour.php`: resolver dựa vào `assessment_get_journey_progress()` và cấu hình bài hiện có. Holland đã lưu nhưng chưa có điều kiện thì tiếp tục `constraints&id=...`, không bắt làm lại.
- `assets/js/journey-tour.js`: một renderer dùng chung, bốn vùng che quanh DOM target, tooltip giữ trong viewport, mũi tên, theo dõi scroll/resize/VisualViewport/DOM, timeout/fallback và cleanup.
- `data-tour`: `assessment-start`, `assessment-result`, `assessment-next`, `simulation-start`, `journey-action`.
- Mỗi cấu hình bước có id/version/route/selector/title/content/placement/action/fallback. Điều kiện xuất hiện tính phía PHP; điều kiện hoàn thành nghiệp vụ thuộc hệ thống hiện có, không thuộc renderer.
- `journey_tour_progress` lưu trạng thái hướng dẫn và những trang thông tin đã ghé; **không** lưu/ghi kết quả đánh giá. Revision chống request từ tab cũ ghi đè.
- Không phủ tour khi trả lời bài/điền điều kiện hoặc trong trang game 3D. Kết quả từng bài và báo cáo tổng hợp không tự bị che. Có nút mở lại và tiếp tục hành trình.
- Xem trang báo cáo/tra cứu/so sánh chỉ được tính là đã ghé xem trong tour, không chứng minh học sinh đã đọc hiểu hoặc tạo bản so sánh.
- Website chỉ tính Logistics hoàn tất khi có report `server-validated`. Các phiên cũ `client-reported` không bị sửa nhưng cũng không được nâng thành đã xác minh.

## Migration và rollback

Áp dụng `database/migrations/2026_21_journey_tour.sql` sau backup đã xác minh. Bảng cộng thêm, `CREATE TABLE IF NOT EXISTS`, có thể áp dụng lại. Môi trường chưa có Logistics cần migration `2026_20` trước. Không tự chạy migration production trong lượt triển khai này.

Rollback source theo commit triển khai trước, giữ bảng tour và các báo cáo mới để không mất dữ liệu. Không cần DROP bảng để rollback giao diện. Bản game cũ không hỗ trợ save v1.1 nhưng save v1 cũ vẫn giữ riêng. Trước rollback API cần kiểm tra phiên đang chơi và triển khai đồng bộ PHP + game build; không trộn hai giao thức.

## Assets

Không tải thêm assets bên ngoài cho tính năng. Xe nâng/xe kéo gốc procedural, pallet có nhãn và ô đích mới đều tạo bằng mã nguồn dự án. 24 GLB/audio hiện có giữ nguyên; nguồn/giấy phép của chúng giữ theo hồ sơ assets hiện tại. `npm run assets:validate` đạt, 0 lỗi; tổng assets kiểm tra 1570,5 KB. Không đồng nghĩa toàn bộ hình ảnh đã đạt chất lượng trình diễn.

## Chạy và kiểm thử

```bash
cd game-logistics
npm ci
npm run typecheck
npm test
npm run assets:validate
npm run build
cd ..
php -S 127.0.0.1:8000 -t .
```

Cần PHP có PDO MySQL/mbstring, MariaDB/MySQL thử nghiệm, config/environment trỏ đúng DB thử và migrations liên quan. Không dùng production DB cho các test tạo fixture.

```bash
php tests/journey-tour-test.php
php tests/logistics-validator-test.php
# Cần hai tài khoản thử biệt lập, không sử dụng tài khoản học sinh thật:
TEST_PASSWORD='...' node tests/logistics-http.mjs
TEST_PASSWORD='...' node tests/browser/journey.mjs
GAME_URL=http://127.0.0.1:8000/game-logistics/dist/ node tests/browser/logistics.mjs
```

Các script Node cần Playwright; dùng `PLAYWRIGHT_MODULE` nếu không cài tại root và `CHROMIUM_PATH` nếu browser không ở cache mặc định. Evidence mặc định ở `test-results/` (gitignored). `?diagnostics=1` chỉ trả bản sao trạng thái đọc để điều hướng test; không có setter hay lệnh sửa gameplay. Các bài HTTP/reducer không được mô tả là end-to-end gameplay.

Trong môi trường Work đã chạy PHP 8.4.28 và MariaDB 11.8.9 cục bộ, Chromium headless shell 156 với SwiftShader. Chromium thường không khởi động vì hạn chế UNIX socket; headless shell với single-process chạy được. Đây không phải cấu hình đại diện cho GPU máy trình diễn. Không suy ra FPS trên máy học sinh từ môi trường này.

Kết quả bổ sung: 14/14 Vitest đạt; PHP resolver hành trình và replay Logistics đạt; HTTP kiểm tra toàn ca giả lập, đồng thời/retry/IDOR/CSRF đạt. Browser Logistics dùng phím thật đã hoàn thành hướng dẫn đầu ca và vận chuyển pallet NB đạt tới A01; đã kiểm tra nâng/hạ, từ chối đặt khi càng cao, pause, rời xe và phục hồi pallet sau tải lại. Đây chưa phải bằng chứng toàn ca 3D. Bản lưu lỗi cấu trúc hoặc mâu thuẫn quyền sở hữu pallet được giữ dự phòng và không nạp vào game.

Build còn cảnh báo Babylon bundle lớn (chunk khoảng 5,35 MB trước gzip). Chưa xác nhận thời gian tải và FPS ổn định trên thiết bị trình diễn.

## Kịch bản trình diễn mục tiêu 3–5 phút

1. Đăng nhập, mở lại hướng dẫn và cho thấy bài còn thiếu.
2. Trong ca mới: gặp quản lý, quét kiện mẫu, mở WMS.
3. Quét pallet, đối chiếu lô, kiểm tra an toàn xe nâng.
4. Nhận pallet, nâng/hạ và đặt đúng ô; chỉ ra tồn kho đã cập nhật.
5. Trình bày hai phương án ngoại lệ và giới hạn đề nghị giao một phần.
6. Xem báo cáo nhiệm vụ/minh chứng/tự khai, trở về hành trình website.

Đây là kịch bản mục tiêu; không tuyên bố một video demo hoàn chỉnh đã được quay. Không thay dữ liệu thật để dựng cảnh như đã hoàn thành ca.

## Phần cần tiếp tục kiểm chứng trước production

- Toàn ca bằng trình duyệt, bao gồm mọi pallet, lấy/đóng gói/bàn giao và báo cáo đã xác minh trong cùng một phiên.
- Thiết bị trình diễn thực tế, cảm nhận điều khiển, bố trí kho và thử với học sinh mới.
- Xe kéo/rơ-moóc có điều khiển; phê duyệt và xuất một phần SO-103.
- Di chuyển xe bằng cảm ứng; hiện có chỉ dẫn dùng bàn phím cho xe, không quảng bá mobile là gameplay đầy đủ.
- Lưu vị trí người đi bộ qua refresh (vị trí xe/pallet được lưu); hỗ trợ nâng cấp save v1 sang v1.1 nếu cần tiếp tục ca cũ.
- Backup production, thử khôi phục, deploy và hậu kiểm. Chưa có minh chứng đã triển khai website công khai.
