# AGENTS.md — JOBSIMU 3D: NGƯỜI THẦY SAU TIẾNG TRỐNG TRƯỜNG

> **Tài liệu thiết kế chính hiện hành:** [`docs/TEACHER_8A_REDESIGN.md`](file:///home/minhphuc/jobsimu/docs/TEACHER_8A_REDESIGN.md) (cập nhật định hướng từ GDD gốc [`docs/game3d.md`](file:///home/minhphuc/jobsimu/docs/game3d.md))  
> **Repository:** `vangminhphuc209-gif/jobsimu`  
> **Mục tiêu ưu tiên:** Hoàn thiện **Vertical Slice — Một tiết Khoa học tự nhiên Lớp 8A (Trường THCS Bình Minh)** bằng **Unity 6 (`JobSimu3D/`)** góc nhìn thứ nhất, xác định và kiểm thử được.

---

## 1. NGUYÊN TẮC KIẾN TRÚC BẤT BIẾN (ARCHITECTURAL INVARIANTS)

Mọi Agent (Orchestrator và Subagents) **BẮT BUỘC** tuân thủ các nguyên tắc bất biến sau:

1. **Bảo toàn ứng dụng PHP Legacy & Bản chuyển tiếp Babylon.js:**
   - **KHÔNG** viết lại hoặc phá vỡ cấu trúc hiện tại của website Hướng Nghiệp 360 (`index.php`, `app/bootstrap.php`, `app/functions.php`, `app/simulations.php`, `app/simulation-controller.php`, `app/simulation-3d.php`).
   - Giữ `game/` (Babylon.js) như bản cũ trong giai đoạn chuyển tiếp; **KHÔNG** xóa `game/` và **KHÔNG** tự ý trỏ cổng website sang Unity khi chưa có phê duyệt riêng.
   - Giữ nguyên khóa fail-closed của `api/game/*` (`503 GAME_SYNC_UNAVAILABLE`); **KHÔNG** mở lại API game cũ đang bị khóa và **KHÔNG** sửa đổi bảng cũ trong `database/schema.sql`.

2. **Unity `JobSimu3D/` là bản game 3D chính:**
   - Toàn bộ mã nguồn và scene 3D chính nằm trong `JobSimu3D/` (Unity 6 URP, New Input System, góc nhìn thứ nhất), scene vận hành chính là `JobSimu3D/Assets/_JobSimu/Scenes/SharedFrameworkDemo.unity`.
   - Chưa mở rộng sang nghề khác (Lập trình viên, Bác sĩ, Công an chỉ giữ định danh) và chưa xây cả ngày làm việc trước khi một tiết học 45 phút đạt nghiệm thu.

3. **Gameplay xác định & Không dùng LLM trong vòng chơi:**
   - Toàn bộ trạng thái học sinh, đánh giá năng lực, chuyển giai đoạn và điều khiển nhiệm vụ chạy xác định (deterministic) trong C# (`ScenarioSession`), có thể replay và kiểm thử tự động.
   - Tuyệt đối không dùng `eval()`, không dùng LLM quyết định trạng thái học sinh, chấm năng lực hay điều phối nhiệm vụ.

4. **Lưu cục bộ trung thực & chống giả mạo:**
   - Tiến độ và phản tư lưu cục bộ trên thiết bị (`LocalSaveStore`), ghi rõ chưa đồng bộ tài khoản.
   - Không dùng dữ liệu lưu do client tự khai làm bằng chứng năng lực được server xác thực; luôn bảo toàn bản lưu lỗi (`.corrupt`), không ghi đè bằng phiên trống hay autosave.

5. **Không dùng chỉ số đánh giá đơn lẻ (No Single-Score Metric):**
   - Tuyệt đối cấm kết luận kiểu "Bạn phù hợp nghề giáo viên X%" hoặc "Bạn không phù hợp nghề", và không hiển thị chỉ số bí mật (như "thấu cảm 80", "hiểu bài 60") trên đầu nhân vật.
   - Báo cáo cuối tiết mang tên **"Hồ sơ trải nghiệm nghề giáo viên — phiên thử nghiệm"**, tách rõ dữ liệu quan sát, tự báo cáo của người chơi và suy luận hệ thống giới hạn trong phiên đó, kèm giải thích thay thế khách quan.

6. **Chuẩn mực Sư phạm & An toàn Tâm lý Học đường:**
   - Không thưởng điểm cho hành vi sỉ nhục học sinh, không gán nhãn cố định về năng lực/tính cách hay tự chẩn đoán y khoa/tâm lý cho học sinh (hồ sơ ban đầu chỉ là trạng thái khởi đầu theo tình huống).
   - Không đánh đồng học sinh im lặng với "không hiểu bài", và không lấy câu trả lời đúng của một học sinh để kết luận cả lớp đã hiểu.

---

## 2. BỐI CẢNH & VÒNG LẶP CHUẨN (THCS BÌNH MINH — LỚP 8A)

- **Bối cảnh thống nhất:** Trường THCS Bình Minh hư cấu tại Việt Nam; người chơi là giáo viên mới phụ trách một tiết **Khoa học tự nhiên Lớp 8A** (45 phút: `07:30–08:15`, kèm khoảng chuẩn bị `07:10–07:30`) dưới sự hướng dẫn của **Cô Mai**.
- **Chủ đề tiết học:** Điều tra vì sao một số vị trí trong sân trường đọng nước sau mưa, thông qua quan sát và so sánh mẫu.
- **Tuyên bố trung thực:** Đây là tình huống thiết kế trải nghiệm nghề; chưa tự tuyên bố đã phù hợp chương trình chính thức hay được giáo viên chuyên môn thẩm định. Mục tiêu thời gian chơi thực 20–30 phút cần được đo bằng playtest.
- **Vòng lặp 6 giai đoạn (có điều kiện chuyển rõ ràng, không auto-chuyển sau 1 thao tác):**
  1. **A. Nhận nhiệm vụ (`Briefing`)** — Cô Mai nêu mục tiêu, người chơi có thể hỏi thêm thông tin mà cô thực sự có cơ sở biết.
  2. **B. Chuẩn bị (`Preparation`)** — Đọc bài cũ, kiểm tra học liệu/thiết bị, chuẩn bị trình chiếu/bản in/thẻ nhóm; được phép phối hợp nhiều phương án nếu còn thời gian và vật liệu.
  3. **C. Mở đầu tiết học (`Opening`)** — Nêu nhiệm vụ và kiểm tra học sinh hiểu yêu cầu trước khi làm việc nhóm.
  4. **D. Điều hành lớp (`Facilitating`)** — Thực hiện nhiều hành động trên 4 nhóm (12 học sinh: Linh, Nam, Hà, Minh + 8 học sinh nền), xem bài làm, hỏi làm rõ, gợi ý/chia nhỏ, minh họa, giao mở rộng, kiểm tra chéo, quay lại kiểm tra bằng ví dụ mới.
  5. **E. Kiểm tra việc học (`CheckingLearning`)** — Thu bài làm, giải thích miệng hoặc phiếu ngắn (nêu rõ giới hạn từng nguồn) và điều chỉnh cách dạy dựa trên kết quả kiểm tra.
  6. **F. Phản tư (`Reflection`)** — Xem lại diễn biến, chọn bài làm/sự kiện làm bằng chứng, ghi điều giữ lại/thay đổi/cần thử ở tiết sau và nhận phản hồi từ Cô Mai có dẫn lại sự kiện cụ thể.

---

## 3. QUYỀN TỰ CHỦ VÀ PHẠM VI THỰC THI

Chủ dự án cho phép Agent tự sửa, kiểm thử, commit, push, merge vào nhánh mặc định và triển khai website lên cPanel production (https://huongnghiepptnt.4devvn.com/) trong phạm vi nhiệm vụ được giao. Không yêu cầu chủ dự án review PR, bấm merge hay upload ZIP trong quy trình thông thường. PR nếu cần chỉ phục vụ CI và nhật ký; Agent tự merge khi đạt các điều kiện bên dưới. Không coi quyền này là quyền vượt qua bảo vệ nhánh, mở rộng quyền truy cập, phát sinh chi phí hoặc thay đổi mục tiêu sản phẩm.

## 4. QUY TRÌNH BẮT BUỘC: BACKUP → TEST → COMMIT → MERGE → DEPLOY → VERIFY

1. Kiểm tra git status, remote, nhánh mặc định, commit đang chạy production và cấu hình triển khai thực tế. Không ghi đè thay đổi chưa commit của người dùng. Đồng bộ an toàn, tạo nhánh nhiệm vụ khi cần.
2. Trước mỗi lần merge hoặc cập nhật trực tiếp nhánh mặc định, lưu bản code trước thay đổi bằng ref/nhánh backup có timestamp UTC và SHA; push lên GitHub, xác minh remote ref tồn tại. Sau merge lưu SHA kết quả và ref backup/release riêng cho phiên bản mới. Không force-push, reset lịch sử công khai hoặc xóa backup để xử lý xung đột.
3. Tự kiểm tra diff, PHP lint, unit/integration/regression tests, frontend responsive, luồng đăng nhập và chức năng liên quan; kiểm tra secrets và quyền truy cập. Không bỏ qua lỗi hoặc giả báo kết quả test. Chạy CI bắt buộc nếu repo có cấu hình. Tự sửa lỗi và kiểm thử lại trước merge.
4. Commit có nội dung rõ ràng; push; tự merge khi kiểm thử đạt và không có xung đột. Xác minh SHA thực tế trên nhánh mặc định. Nếu branch protection yêu cầu điều kiện chưa đạt, đáp ứng điều kiện hợp lệ; không vô hiệu hóa bảo vệ.
5. Đối với mỗi phiên bản production, trước khi thay đổi server, sao lưu toàn bộ mã đang chạy, cấu hình runtime và dữ liệu cần thiết (database, uploads, dữ liệu người dùng), bằng cơ chế backup nhất quán phù hợp với server. Lưu ngoài document root, quyền truy cập hạn chế, mã hóa khi chứa dữ liệu nhạy cảm; có bản thứ hai ở kho riêng/offsite đã được cấp quyền. Kiểm tra archive, checksum SHA-256, khả năng đọc và phục hồi. Không đưa config, .env, SQL dump hay dữ liệu học sinh lên repo công khai hoặc artifact công khai. Nếu không xác minh được backup, không deploy.
6. Tự deploy qua kênh được cấu hình và cấp quyền: SSH/SFTP, cPanel Git Version Control hoặc CI/CD có credentials an toàn. Ưu tiên release staging và chuyển đổi atomic nếu hosting hỗ trợ; nếu không, dùng danh sách file rõ ràng, snapshot và phương án phục hồi. Không ghi đè config.php, .env, uploads, database runtime; không dùng thao tác xóa hàng loạt. Không đưa .git, tests, backup, log, secrets vào public_html. Chỉ chạy migration tương thích ngược, không phá dữ liệu, có backup và kiểm thử; migration phá hủy hoặc không thể đảo ngược cần phê duyệt riêng.
7. Sau deploy, kiểm tra HTTPS, health endpoint, HTTP status, PHP error logs, trang chủ, đăng nhập và luồng bị sửa, responsive khi có browser, kiểm tra file nhạy cảm bị chặn truy cập. Xác minh đúng SHA/release đang chạy. Không khẳng định đã kiểm thử browser nếu không có browser.
8. Nếu post-deploy thất bại, tự rollback về release tốt gần nhất và kiểm tra lại. Không restore database mù quáng làm mất dữ liệu phát sinh; ưu tiên rollback code tương thích hoặc migration đảo ngược đã kiểm chứng. Nếu rollback có nguy cơ mất dữ liệu, dừng thao tác phá hủy và báo sự cố.
9. Ghi manifest cho mỗi merge/deploy: timestamp, task, SHA trước/sau, backup refs, backup ID/vị trí không nhạy cảm, checksum, kết quả test, deploy, rollback và URL kiểm chứng. Mỗi phiên bản merge phải có bản lưu riêng; không ghi đè backup cũ. Giữ ref code lâu dài; giữ backup production tối thiểu 90 ngày và ít nhất 10 release gần nhất (không tự xóa khi chưa có chính sách lưu trữ được chủ dự án chấp thuận).

## 5. CREDENTIALS VÀ TỰ ĐỘNG HÓA

Dùng secret manager, GitHub Actions Secrets, SSH key có phạm vi tối thiểu hoặc cấu hình môi trường local được bảo vệ. Không lưu giá trị bí mật trong AGENTS.md, git, ZIP deploy, log hoặc câu trả lời. Được sử dụng credentials đã cấp cho mục đích triển khai; không yêu cầu nhập lại nếu đã có. Không tự tạo hoặc giả định credentials, host, document root hay quyền truy cập. Nếu chưa có kênh deploy hoặc backup, tự xây dựng script/workflow và tài liệu cấu hình phù hợp repo, kiểm thử dry-run; chỉ yêu cầu người dùng thực hiện bước cấp quyền một lần thực sự cần thiết. Không coi việc sửa AGENTS.md là đã thiết lập CI/CD.

## 6. NGOẠI LỆ VÀ BÁO CÁO

Chỉ dừng khi thiếu quyền/công cụ thực tế, backup không đạt, test không đạt sau khi đã thử khắc phục, xung đột không giải được an toàn, hoặc thao tác vượt phạm vi như phá hủy dữ liệu, thay đổi lịch sử Git, mở lại API game bị khóa, chuyển routing Unity, thay đổi nhạy cảm về an toàn học đường hoặc chi phí ngoài phạm vi. Giữ nguyên các bất biến kiến trúc và gameplay tại mục 1–2. Không yêu cầu review thủ công cho các thay đổi thông thường.

Báo cáo cuối nhiệm vụ phải nêu trạng thái thực tế: commit SHA, merge SHA, backup trước/sau, test, deploy, health check, rollback nếu có, blocker còn lại. Không kết thúc bằng hướng dẫn upload ZIP thủ công nếu kênh deploy tự động đã khả dụng. Không giả nhận thành công hay hứa chạy nền. Nếu bị chặn, nêu chính xác bước đã hoàn thành, bước bị chặn và hành động tối thiểu để mở khóa.
