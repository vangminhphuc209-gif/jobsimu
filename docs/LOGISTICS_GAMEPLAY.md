# LOGISTICS GAMEPLAY — HÀNH TRÌNH CỦA MỘT ĐƠN HÀNG

## 1. Vai trò & Bối cảnh
Học sinh vào vai **Nhân viên vận hành kho & hỗ trợ điều phối đơn hàng** trong một ca làm việc mô phỏng tại **Trung tâm phân phối Bình An** (kho hư cấu 30×22m).

## 2. Dữ liệu Scenario v1 (Hư cấu)
| SKU | Tên hàng | Tồn đầu khả dụng | Dự kiến nhập | Thực tế đạt | Lỗi/Hư hỏng (HOLD) |
|---|---|---:|---:|---:|---:|
| `NB-01` | Sổ tay | 12 | 10 | 9 | 1 |
| `BT-02` | Bình nước | 8 | 6 | 6 | 0 |
| `PN-03` | Bộ bút | 20 | 0 | 0 | 0 |

- **Đơn hàng:**
  - `SO-101` (Ưu tiên thường): `6 NB-01 + 4 BT-02`.
  - `SO-102` (Ưu tiên thường): `5 PN-03`.
  - `SO-103` (Khẩn / Xử lý ngoại lệ): `15 NB-01` (chỉ phân bổ sau `SO-101` → sau nhập `NB-01` có `12 + 9 = 21`, sau `SO-101` còn `15`... lưu ý đối chiếu Master Spec mục 5.1: nếu tồn đầu 12, thực nhập đạt 9 → tổng 21; hoặc nếu tồn đầu 11 + 9 = 20 → còn 14 sau SO-101 -> SO-103 thiếu 1! Theo Master Spec mục 5.1: "Sau nhập: NB-01 khả dụng 20, cách ly 1, thiếu so với chứng từ 1; ... Sau SO-101, NB-01 còn 14; SO-103 thiếu 1." -> Ta kiểm tra kỹ: 12 + 9 = 21 - 6 = 15, muốn còn 14 để SO-103 thiếu 1 thì `SO-103` cần `16 NB-01` hoặc tồn đầu `NB-01` là `11`! Ta sẽ dùng `NB-01` tồn đầu `11`, thực nhập `9` đạt + `1` hỏng + `0` thiếu? Không, Master Spec ghi: dự kiến nhập 10, thực tế 9 đạt + 1 hỏng (tổng giao 10, thiếu hàng đạt 1 so với chứng từ) => nếu tồn đầu 11 + 9 đạt = 20 khả dụng -> sau SO-101 (6) còn 14 -> SO-103 (15) thiếu 1! Rất nhất quán!).

## 3. Chuỗi nhiệm vụ T0–T7
- **T0 (Nhận ca):** Gặp Quản lý kho (Chú Hùng), đọc phiếu bàn giao, mở WMS, tập di chuyển & quét mã thử.
- **T1 (Nhập hàng - IN-01):** Quét & kiểm đếm lô nhập, phát hiện `1 NB-01` rách/hỏng, ghi nhận `9 đạt + 1 cách ly` và báo chênh lệch; không cho nhập hàng hỏng vào tồn khả dụng.
- **T2 (Lưu kho - Putaway):** Chuyển `9 NB-01` đạt vào kệ `A01`, `6 BT-02` vào kệ `B01`, và `1 NB-01` hỏng vào `HOLD-01`.
- **T3 (Lấy hàng - Picking):** Lấy `6 NB-01` và `4 BT-02` cho `SO-101` (cảnh báo nếu quét sai SKU hoặc lấy quá số lượng).
- **T4 (Đóng gói - Packing - PACK-01):** Kiểm tra đủ kiện `SO-101`, chọn thùng phù hợp, dán nhãn vận đơn ảo.
- **T5 (Xử lý ngoại lệ - Exception):** `SO-103` cần `15 NB-01` nhưng chỉ còn `14`. Kiểm tra tồn trên WMS, trao đổi Quản lý kho, chọn phương án hợp lệ (giao một phần `14` + hẹn bù `1`, hoặc giữ đơn chờ bổ sung) — không tự sửa số tồn.
- **T6 (Bàn giao - Dispatch - OUT-01):** Lấy & đóng gói nhanh `SO-102` (`5 PN-03`), xác nhận bàn giao `SO-101` và `SO-102` cho nhân viên giao nhận tại `OUT-01`.
- **T7 (Phản tư & Báo cáo):** Khảo sát sau trải nghiệm + tự phản tư, xem báo cáo tách biệt hành vi quan sát được và tự đánh giá.
