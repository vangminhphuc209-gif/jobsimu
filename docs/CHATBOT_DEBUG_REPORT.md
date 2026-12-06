# Báo cáo debug JobSimu — 2026-12-06

## Trạng thái

Ngày 2026-12-06, sau xác nhận của người dùng, đã tạo và kiểm tra backup mới trên hosting, rồi **khôi phục riêng file catalog tình huống vào đúng webroot production**. Catalog và view production đọc đủ 9 tình huống, không phát PHP warning/error trong kiểm tra CLI. Các bản sửa PHP/chatbot local vẫn chưa triển khai; chưa xác minh phản hồi provider hoặc toàn bộ luồng học sinh/quản trị đã đăng nhập.

## Kết quả khôi phục production — 2026-12-06

- **Backup đã tạo:** `/home/huongngh/jobsimu-backup-20261206-catalog-final`, ngoài `public_html`, thư mục quyền `0700`; archive và SQL quyền `0600`. Có `source.tar.gz` (~4,2 MB), `database.sql` (~852 KB), danh sách bảng/file, `runtime-before.sha256`, `SHA256SUMS` và dấu xác minh `VERIFIED`. Bản source không nén cũng được giữ trong thư mục backup.
- **Database:** 49 bảng InnoDB; dump qua `mysqldump --single-transaction --quick --routines --events --triggers --hex-blob --no-tablespaces`. Lệnh thành công, dump có đủ 49 câu `CREATE TABLE`, dữ liệu `INSERT INTO` và dấu hoàn tất. Không chạy migration hay câu SQL cập nhật dữ liệu.
- **Source/runtime:** tar chứa toàn bộ webroot, bao gồm `config.php`, `.htaccess`, file ẩn và bản ứng dụng lồng. `tar -df` đối chiếu archive với source ban đầu thành công; gzip integrity và tất cả checksum PASS. Hash config và `.htaccess` giữ nguyên sau khôi phục. **Chưa diễn tập restore DB sang môi trường riêng**; không đồng nhất kiểm tra toàn vẹn với kiểm thử phục hồi đầu-cuối.
- Hosting không cho phép `proc_open()` trong PHP CLI; đã dùng trực tiếp công cụ shell sẵn có, **không bật lại hàm bị chặn hoặc hạ bảo mật**. File tùy chọn MySQL tạm quyền riêng tư đã được xóa bằng trap; không đưa mật khẩu vào command line hay output. Hai thư mục thử backup rỗng đã được dọn, không dùng chúng làm bản backup hợp lệ.
- **Thay đổi production duy nhất:** tạo đường dẫn còn thiếu `data/career-conversations/` và thêm `scenarios.json` từ bản lồng đã xác minh. File đích được công bố nguyên tử bằng hard link từ file tạm đã kiểm tra, từ chối ghi đè nếu đích đã tồn tại; file tạm được xóa. Không di chuyển/xóa bản nguồn, không chép đè PHP, config, `.htaccess` hoặc bảng dữ liệu.
- SHA-256 file nguồn, file khôi phục và bản local cùng là `4595f7391805c9029efbd3bf2d4fa13c102011c39ea2d5a63a2b39447b13355f`.
- **Kiểm tra sau sửa:** gọi trực tiếp catalog và render view production qua CLI với warning chuyển thành exception: **9 tình huống, 9 liên kết, không warning/error**. HTTPS trang chủ **200**; truy cập trực tiếp `/data/career-conversations/scenarios.json` **403**; AI roadmap ở chế độ khách **302**. Chưa kiểm thử đầy đủ trang AI roadmap bằng tài khoản học sinh trong lần này.
- **Rollback hẹp:** nếu cần, sau khi đối chiếu hash để chắc file không có thay đổi mới, chuyển riêng file catalog vừa thêm về khu vực riêng ngoài webroot; không restore toàn DB hay đè toàn source cho thay đổi một file. Việc rollback sẽ tái lập tình trạng thiếu catalog cũ, nên chỉ thực hiện khi có lý do rõ ràng. Backup đầy đủ vẫn được giữ nguyên.
- Ảnh xác minh local: `/tmp/jobsimu-catalog-repaired-20261206.jpg`.

## Chẩn đoán hosting — lần tiếp tục 2026-12-06

- cPanel Domains xác nhận `huongnghiepptnt.4devvn.com` và `huongnghiepptnt.com` cùng document root `/home/huongngh/public_html`. Địa chỉ `.4devvn.com` tải được trong Chrome; `.com` báo `ERR_NAME_NOT_RESOLVED` tại lần kiểm tra này, chưa kết luận nguyên nhân DNS toàn cục.
- Terminal sau khi được người dùng xác nhận cho phép kiểm tra chỉ đọc đã xác định file nằm tại **`/home/huongngh/public_html/public_html/data/career-conversations/scenarios.json`**, không phải đường dẫn ứng dụng cần là `/home/huongngh/public_html/data/career-conversations/scenarios.json`. Thư mục lồng còn chứa `app`, `assets`, `database`, `index.php` và các file ứng dụng khác: dấu hiệu gói triển khai được đặt lồng thêm một cấp `public_html`. Chưa so sánh nội dung/hash giữa hai bản, không tự ý di chuyển hoặc giải nén đè.
- PHP CLI hosting là **8.1.34**, có PDO `mysql,odbc,pgsql,sqlite` và extension `curl`, `mbstring`, `json`, `openssl`. Đây là thông tin CLI, chưa xác minh phiên bản PHP xử lý request web.
- Error log ghi lỗi thiếu `data/career-conversations/scenarios.json`, tiếp theo là `json_decode(false, ...)` gây fatal tại `app/career-conversations.php:7`. Bản ghi mới nhất quan sát được: **2026-12-05 19:52:00 Asia/Ho_Chi_Minh**, qua trang AI roadmap. Đây là bằng chứng lỗi triển khai thiếu dữ liệu, không phải bằng chứng AI hết quota.
- Log cũng có lỗi lịch sử `journey_strip_accents()` (2026-11-23), cú pháp PHP và PDO unbuffered query (2026-11-22). Chưa tái hiện lại nên không coi các lỗi này là lỗi hiện hành đã được xác nhận.
- Bản sửa local mới kiểm tra file tồn tại/đọc được, JSON và cấu trúc dữ liệu trước khi dùng. Khi catalog thiếu hoặc hỏng, hiển thị **Đang chuẩn bị**, không quảng bá 9 tình huống; vẫn giữ các hướng dẫn website. Selector tình huống không có dữ liệu tiếp tục bị từ chối.
- **Khắc phục triển khai bắt buộc:** sau backup và đối chiếu mã server, bổ sung file versioned `data/career-conversations/scenarios.json` vào đúng document root, đồng thời cập nhật hai file `app/career-conversations.php` và `app/career-conversations-view.php`. Guard chống lỗi không thay thế việc khôi phục dữ liệu. Giữ chặn HTTP cho `data/`; không ghi đè runtime config.
- Kiểm kê chỉ đọc thư mục backup ngày 2026-10-30 thấy mã nguồn, `.env`, `deployment-package.zip` (2.307.347 byte), `database/schema.sql` và một migration SQL. Chưa thấy database dump hiện hành trong danh sách file `.sql`, `.gz`, `.sqlite`, `.zip`; chưa mở nội dung archive. Schema/migration không chứng minh đã sao lưu dữ liệu người dùng. Chưa xác minh bản backup đầy đủ, không dùng làm điều kiện triển khai.

### Đối chiếu sau khi đăng nhập lại — 2026-12-06

- Đã mở lại Terminal thành công và tiếp tục kiểm tra chỉ đọc. Kết nối DB qua PDO với cấu hình production **OK**; tổng `data_length + index_length` trong `information_schema.tables` khoảng **2,69 MB**. Không chạy bootstrap/migration, không đọc hoặc in hồ sơ người dùng, không in credential.
- Catalog trong thư mục lồng là JSON hợp lệ, **9 tình huống / 3 nghề**. SHA-256 `4595f7391805c9029efbd3bf2d4fa13c102011c39ea2d5a63a2b39447b13355f` khớp chính xác file versioned local. Có thể khôi phục riêng file này vào đường dẫn ứng dụng cần sau khi hoàn thành backup, không cần chép toàn bộ bản lồng.
- Hai file `app/career-conversations.php` và `app/career-conversations-view.php` đang chạy giống bản lồng và khớp `HEAD` local trước bản sửa chống thiếu dữ liệu. `app/chat-providers.php`, `app/may-chat-api.php`, `index.php` **khác** giữa webroot và bản lồng; không giải nén đè toàn bộ.
- `.htaccess` webroot có chặn `data/`, `app/`, `database/`, config và các định dạng nhạy cảm; có handler cPanel `ea-php81`. Bản lồng có `.htaccess` riêng, chưa kiểm tra hiệu lực HTTP thực tế của nó. Không ghi đè khối handler cPanel khi triển khai.
- DB không có giá trị cho `groq_api_key`, `cloudflare_api_token`, `cloudflare_account_id`; các tên cấu hình AI tìm thấy gồm `openai_api_key`, `openai_model`. Không in giá trị. Mã provider production không có hàm `chat_provider_get_raw_config()` mà script chẩn đoán local hiện dùng, nên **không kết luận cả hệ thống AI thiếu khóa hoặc hết quota** từ kiểm tra này; cần đối chiếu logic resolver production và nguồn cấu hình khác.
- `deployment-package.zip` trong backup cũ chỉ liệt kê `database/schema.sql` và `database/seed.sql` trong các định dạng dump đã tìm. Chưa có bằng chứng dump dữ liệu DB hiện hành. Webroot khoảng **16 MB**, backup cũ khoảng **3,2 MB**; có sẵn `/bin/mysqldump`, `/bin/tar`, `/bin/gzip`.
- **Bước ghi đã được xác nhận và hoàn thành sau phần đối chiếu này:** xem mục Kết quả khôi phục production. Chỉ catalog được khôi phục, không triển khai các bản sửa PHP/chatbot local.

### Kết quả kiểm thử local và giao diện

- PASS: `php tests/career-conversations-test.php` — catalog hiện có, file thiếu, JSON hỏng, sai cấu trúc và ID trùng. Phần kiểm tra lịch sử bằng SQLite bị bỏ qua vì PHP local chỉ có PDO MySQL.
- PASS: `php tests/career-conversations-unavailable-test.php` — mô phỏng triển khai thiếu toàn bộ thư mục dữ liệu trong thư mục tạm; view không phát warning/fatal, có nhãn Đang chuẩn bị, giữ hướng dẫn và từ chối selector không tồn tại.
- PASS: bốn bộ `chat-providers`, `may-chat`, `may-knowledge`, `may-actions`; ba test Node chatbot client; PHP lint hai file ứng dụng thay đổi; `git diff --check`.
- Chưa chạy được HTTP integration: `python3 tests/career-conversations-http.py` dừng ở khởi động server; PHP local không có driver PDO SQLite mà fixture yêu cầu. Không báo bộ này PASS.
- Trang chủ production với widget mở: desktop `innerWidth=1440`, `scrollWidth=1425`; mobile `innerWidth=360`, `scrollWidth=350`. Không tràn ngang ở hai trạng thái này; không thấy warning/error trong console được công cụ ghi nhận. Đã xem ảnh cả hai kích thước và trả viewport về mặc định. Chưa gửi câu hỏi thử hoặc kiểm tra các trang đăng nhập.
- Giai đoạn chẩn đoán chỉ đọc không thay đổi file/DB/DNS hay tạo API token. Giai đoạn khôi phục sau xác nhận đã tạo backup và thêm riêng catalog như ghi ở đầu báo cáo. Không đọc trình quản lý mật khẩu hoặc yêu cầu gửi mật khẩu trong chat.

## Sửa Trợ lý La Bàn

### Xác minh bổ sung và phạm vi triển khai chatbot — 2026-12-06

- Đã kiểm tra lại bằng Terminal cPanel: `chat_provider_config()` trả **0 provider** trong PHP CLI; `.env` tại webroot vẫn chưa tồn tại. Mã provider production chỉ đọc `getenv()`; bootstrap production đã có bộ nạp `.env`. Chưa đo trực tiếp cấu hình trong PHP web, chưa có bằng chứng nhà cung cấp hết quota hay credential local còn hợp lệ.
- Đã đối chiếu SHA-256 với lịch sử Git: `app/chat-providers.php` khớp bản `f313f2cab7`; `app/may-chat-api.php` khớp `5c1cf479dd`; `app/may-telemetry.php` khớp `f313f2cab7`; `assets/js/may-chatbot.js` khớp HEAD trước sửa. Admin production khớp `5c1cf479dd` và chưa cần thay để phục hồi chat.
- Gói hẹp chuẩn bị gồm **4 file**: `app/chat-providers.php`, `app/may-chat-api.php`, `app/may-telemetry.php`, `assets/js/may-chatbot.js`. Provider giữ API hàm cũ, bổ sung resolver, xác minh phản hồi, failover và chẩn đoán đã làm sạch; API/telemetry thêm nguyên nhân lỗi; JS thêm retry không nhân đôi câu hỏi. Không đưa thay đổi admin, tour, catalog guard hay Logistics vào gói này.
- Gói local: `zip/chatbot-production-minimal-2026-12-06.zip`, kèm manifest hash trước/sau trong archive; không chứa credential. Đây chỉ là gói chuẩn bị, **chưa upload hoặc deploy**.
- Chạy lại provider tests, may-chat tests, 3/3 Node client tests và `git diff --check`: PASS. Chưa có kiểm thử sau deploy, chưa kiểm thử provider trực tiếp từ hosting với credential.
- Trước khi chuyển credential qua Chrome cần xác nhận cụ thể cho Groq API key và Cloudflare token/account ID từ `.env` local tới hosting cPanel của website. Đây là yêu cầu truyền dữ liệu nhạy cảm của công cụ browser, không phải thiếu đăng nhập cPanel. Chỉ tạo cấu hình mới nếu đích còn vắng; không ghi đè runtime config.
- Sau xác nhận: tạo và xác minh backup mới source + DB + runtime ngoài webroot, kiểm tra hash trước deploy, staging và lint bằng PHP hosting, cập nhật riêng 4 file với bản rollback; tạo cấu hình được bảo vệ; probe provider bằng câu thử tổng hợp rồi kiểm tra widget desktop/mobile. Không kết luận sửa xong chỉ vì thông báo lỗi đổi.

- Phản hồi rỗng từ provider chính được thử qua dự phòng; giữ dừng ở HTTP 403/refusal/content_filter theo chính sách dự án.
- Health check dùng cùng payload với chat và yêu cầu có câu trả lời thật. Tham số reasoning chỉ gửi cho GPT-OSS hỗ trợ.
- Ghi metadata từng provider (HTTP, errno, nhóm lỗi) vào log quản trị, không ghi raw upstream response hoặc khóa API.
- Thông báo dịch vụ không còn quy chung thành hết quota hoặc khẳng định câu hỏi đã được lưu server.
- Widget có nút retry khi provider unavailable; không lưu thông báo lỗi như câu trả lời AI, không nhân đôi câu hỏi retry và không gửi lặp câu hỏi trong history.
- Thêm CLI `scripts/diagnose-chat.php`, tài liệu và kiểm thử tự động.

## Kết quả đã xác minh

- `php tests/chat-providers-test.php`: PASS (failover, auth, quota, response validation, refusal, metadata và loại bỏ raw lỗi).
- `php tests/may-chat-test.php`: PASS; các file quota/cooldown/telemetry được cô lập trong thư mục tạm.
- `node tests/may-chatbot-client-test.cjs`: 3/3 PASS bằng DOM giả.
- PHP lint: 101 file, 0 lỗi tại lần kiểm tra toàn bộ.
- Logistics: TypeScript PASS, 4/4 unit tests PASS; production build PASS ở bước trước, có cảnh báo bundle lớn.
- `git diff --check`: PASS.
- Live probe tại môi trường agent: Groq và Cloudflare đều có cấu hình env, HTTP 0 / cURL errno 6 (DNS), không truy cập được database.

## Giới hạn và bước tiếp theo

Ở lần làm việc trước, MCP browser inventory báo `The browser access host is unavailable`; tình trạng này đã được gỡ ở lần tiếp tục 2026-12-06 qua Chrome. Công cụ đọc web vẫn không trả nội dung production, nhưng Chrome đã tải được địa chỉ `.4devvn.com`. Trước đó `.env` local chỉ có cấu hình AI, chưa tìm thấy cấu hình cPanel/SSH. Đây không phải bằng chứng hosting production bị lỗi DNS upstream hay hết quota.

Đã hoàn thành backup và khôi phục riêng catalog sau xác nhận. Còn cần kiểm thử AI roadmap bằng tài khoản học sinh và chẩn đoán AI theo đúng mã provider production, rồi kiểm tra guest/student chat, retry, admin log cùng các luồng chính. Không chép đè toàn bộ thư mục lồng lên webroot, không ghi đè `config.php`, không tự tạo token hoặc thay đổi quyền truy cập. Các bản sửa guard/AI local chưa được triển khai trong phạm vi sửa một file đã duyệt.

## Phạm vi gói

`zip/chatbot-debug-fix-2026-12-06.zip` chứa riêng 10 file code/tài liệu/test AI và manifest SHA-256; không có config.php, .env, DB, API key, node_modules hoặc bản sửa tour chưa triển khai. Không giải nén đè production trước khi hoàn thành backup và xác minh khác biệt code trên server.

Các chỉnh sửa tour từ bước debug trước vẫn ở workspace: sửa bảng tâm trắc, bổ sung đọc career_action_plans, hủy tác vụ hiển thị overlay cũ và mã hóa JSON nhúng script. Chúng mới được kiểm tra cú pháp, chưa kiểm chứng với DB/browser thật, không nằm trong gói sửa AI.
