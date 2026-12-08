# Phase 1 — Kiểm kê và giảm thời gian chờ tải

Ngày: 08/12/2026. Phạm vi: mã nguồn và build tại máy phát triển; chưa đo production hay trải nghiệm trình duyệt.

## Số liệu nền

| Hạng mục | Kết quả |
|---|---:|
| HTML mở game | 2.373 byte |
| JavaScript game chính | 106.549 byte, gzip khoảng 33,79 KB |
| JavaScript Babylon dùng chung | 5.346.651 byte, gzip khoảng 1.181,26 KB |
| Assets 3D/âm thanh được kiểm định | 24 tệp, tổng khoảng 1.570,5 KB |
| HTTP local phục vụ HTML tĩnh | 5 lần: TTFB 0,8–4,6 ms; không đại diện production |

## Thay đổi

- Trang giới thiệu Logistics chỉ tải game sau khi học sinh chọn **Bắt đầu mô phỏng 3D**. Trước đó iframe tự tải game trên trang giới thiệu.
- Trong game, truy vấn xác định tài khoản và tải mô hình kho chạy đồng thời. Trước đó truy vấn tài khoản hoàn tất rồi mới bắt đầu tải mô hình; thời gian chờ tuần tự có thể tới 8 giây khi API chậm.

## Kiểm chứng và giới hạn

- TypeScript typecheck, 18 unit test, build và kiểm tra 24 assets đạt. PHP lint, kiểm thử validator Logistics và security/performance đạt.
- Chưa có số liệu cải thiện thời gian thực trên desktop/mobile. Cấu hình local hiện trỏ tới cơ sở dữ liệu từ xa; không chạy benchmark trang PHP hoặc tải lặp trên cơ sở dữ liệu đó.
- Gói Babylon gzip 1,18 MB còn là chi phí tải ban đầu lớn nhất. Bước tiếp theo: đo bằng công cụ mạng trên môi trường thử nghiệm có dữ liệu riêng, rồi tách import Babylon theo module và so sánh build cùng thời gian tải thực tế.
