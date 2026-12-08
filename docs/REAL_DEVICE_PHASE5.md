# Phase 5 — Khả năng đọc và thao tác trên thiết bị thật

Ngày 08/12/2026. Tiếp nối năm ưu tiên nâng cấp của JobSimu. Bản sửa đã qua kiểm thử local. Các ca thao tác trực tiếp bên dưới đang chờ chạy trên thiết bị thật.

Báo cáo hướng nghiệp tăng khả năng xuống dòng cho nhãn, liên kết và nút ở màn hình hẹp. Báo cáo Logistics tăng cỡ chữ cho nhãn trạng thái và đặt trạng thái đồng bộ ngay cạnh kết quả. Bảng WMS có vùng cuộn riêng.

Game cho phép lái xe nâng bằng cần cảm ứng, giữ Nâng hoặc Hạ để chỉnh càng, và bấm Nhận / đặt để chuyển pallet. Phím điều khiển máy tính vẫn dùng được. Khi một ngón nhấc lên, chỉ thao tác của ngón đó dừng. Mở menu hoặc rời màn hình sẽ dừng các thao tác đang giữ.

Game báo từng bước tải và có lối tải lại ở chế độ nhẹ. Menu bắt đầu có thể mở trong khi game phát lại sự kiện đã lưu để đồng bộ bằng tài khoản. Trên cùng trình duyệt và tài khoản, game mở lại bước đã lưu, vị trí đi bộ hoặc trạng thái xe đang chở pallet. Có lối xem lại báo cáo đã hoàn thành. Câu trả lời đang nhập trong form chỉ được lưu sau khi gửi.

## Phiếu kiểm tra thủ công

Dùng bản build của đúng SHA cần thử. Ghi điện thoại, hệ điều hành, trình duyệt, chiều màn hình, độ rộng CSS và trạng thái đăng nhập. Tối thiểu chạy trên một điện thoại Android khoảng 360px, một iPhone nếu có, và máy tính ở 1440px. Thử thêm xoay ngang trên điện thoại. Với ca kiểm tra tốc độ tải, chạy một lần chưa có cache và một lần mở lại. Dùng tài khoản kiểm thử hoặc chế độ chơi cục bộ phù hợp, tránh trộn dữ liệu của hai loại lượt.

| Ca | Thao tác trên thiết bị | Điều kiện đạt | Kết quả |
|---|---|---|---|
| Báo cáo 360px và 1440px | Mở báo cáo tổng hợp với tài khoản có ít nhất một bài và với tài khoản đã làm đủ. Đọc tên ngành dài, chọn hai ngành, cuộn tới hồ sơ học tập và mở báo cáo Logistics. Thử phóng chữ. | Đọc được nhãn và đoạn văn, nút chạm được và La Bàn không che thao tác chính. Trang không cuộn ngang, bảng WMS có thể cuộn ngay trong vùng bảng. | Chờ thử |
| Tải game | Mở lần đầu trên mạng chậm, tải lại chế độ nhẹ từ màn hình chờ, thử ngắt và nối lại mạng giữa các lượt. | Trạng thái tải rõ ngay trước khi kho hiện. Menu xuất hiện sau khi kho và tài khoản sẵn sàng, kể cả khi phát lại tiến độ còn chạy. Ghi thời gian thực tế và lỗi giao diện hoặc console nếu có. | Chờ thử |
| Điều khiển | Vừa kéo cần di chuyển vừa vuốt nhìn, nhấc một ngón rồi đổi hướng. Mở WMS, đóng lại, chuyển ứng dụng rồi quay lại. | Giữ được ngón còn lại, không xoay kép và không tự trôi sau khi mở menu hoặc chuyển ứng dụng. | Chờ thử |
| Xe nâng | Tiếp cận pallet bằng cảm ứng, quét nhãn, lên xe, lái và giữ Nâng/Hạ. Bấm Nhận / đặt tại pallet và ô sàn đúng. Thử máy tính bằng WASD, R/F, G và E. | Di chuyển, nâng hạ, nhận và đặt được. Nhả nút thì càng dừng. Tồn kho chỉ đổi sau thao tác hợp lệ. | Chờ thử |
| Chơi tiếp | Rời trang lúc đi bộ, lúc đang chở pallet và ở bước phản tư trước khi gửi. Quay lại bằng nút Quay lại rồi thử lại bằng cách mở mới đường dẫn game. Sau khi xem báo cáo, tải lại và bấm Xem lại báo cáo. | Giữ bước và vị trí đi bộ hoặc trạng thái xe. Mở đúng màn phản tư và xem lại được báo cáo. Ghi riêng trường hợp đã gửi và chưa gửi câu trả lời. | Chờ thử |
| Lỗi lưu | Dùng hồ sơ thử riêng có lưu trữ bị chặn. Chơi và thử đổi chất lượng trong menu. Thử huỷ xác nhận khi bấm Chơi lại. | Có thông báo khi không lưu được. Đổi chất lượng không tải lại khi chưa ghi được checkpoint. Huỷ chơi lại vẫn giữ bản lưu. | Chờ thử |

Nếu đo chiều rộng bằng console thủ công, ghi `document.documentElement.scrollWidth` và `window.innerWidth`. Trang đạt khi giá trị thứ nhất không vượt giá trị thứ hai. Ghi mẫu máy, chiều màn hình, bước tái hiện và nội dung thông báo của từng lỗi, cùng kết quả sau khi sửa. Việc gọi HTTP và kiểm thử logic không đo được tràn ngang, vùng chạm, lỗi console hay hiệu năng WebGL trên máy thật.
