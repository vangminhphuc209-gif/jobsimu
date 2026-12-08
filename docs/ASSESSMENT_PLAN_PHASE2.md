# Phase 2 — Từ báo cáo khảo sát đến kế hoạch 3 tháng

Ngày: 08/12/2026. Nhánh: `codex/logistics-evidence-upgrade`.

- Báo cáo tổng hợp cho học sinh chọn tối đa hai ngành từ liên kết nghề–ngành trong danh mục. Liên kết đang chờ duyệt được gắn nhãn rõ và không hiển thị nếu đã đánh dấu xung đột.
- POST lưu kế hoạch xác minh CSRF, tài khoản và danh sách ngành hợp lệ ở server. Nhiệm vụ trùng tiêu đề trong cùng tháng không được thêm lần nữa.
- Ba tháng gồm: tìm hiểu công việc, rèn một môn học từ điểm tự khai (hoặc nhập điểm nếu thiếu), đối chiếu hai cơ sở đào tạo và nguồn tuyển sinh. Kỳ thi riêng chỉ được nêu là dữ liệu tự khai; không tính khả năng trúng tuyển.
- Kế hoạch là gợi ý để học sinh điều chỉnh, không kết luận mức độ phù hợp ngành. Các liên kết đang chờ duyệt cần được kiểm tra nguồn trước khi dùng cho quyết định tuyển sinh.
- Kiểm thử: `tests/assessment-plan-test.php`, `tests/cumulative-assessment-feedback-test.php`, `tests/user-roadmap-test.php`; PHP lint và `git diff --check` đạt. Chưa kiểm thử giao diện trên trình duyệt theo quy định dự án.
