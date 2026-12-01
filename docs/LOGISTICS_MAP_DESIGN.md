# LOGISTICS MAP DESIGN — TRUNG TÂM PHÂN PHỐI 30×22m

- **Kích thước:** 30m (X: 0..30) × 22m (Z: 0..22), trần cao 5m (Y: 0..5).
- **Quy ước tọa độ:** 1 unit = 1m, Y-up, lối đi chính tối thiểu 2.5m.
- **6 khu vực chính (`layout-v1.json`):**
  1. **Vùng A — Văn phòng điều phối (`x: 0..9, z: 0..6`):** Điểm spawn an toàn `(3, 0, 3)`, bàn làm việc, máy tính WMS (`WMS-PC-01`), bảng thông báo, NPC Quản lý kho.
  2. **Vùng B — Khu nhập hàng & Kiểm đếm (`x: 9..30, z: 0..6`):** Cửa nhập hàng `IN-01`, `IN-02`, bàn kiểm đếm, pallet hàng chờ nhập, máy quét mã.
  3. **Vùng C — Kho lưu trữ (`x: 0..22, z: 6..16`):** Kệ `A01–A04` (Sổ tay / Văn phòng phẩm), kệ `B01–B04` (Bình nước / Đồ dùng), lối đi rộng >= 2.5m, biển mã kệ tiếng Việt.
  4. **Vùng D — Khu cách ly QC (`x: 22..30, z: 6..16`):** Khu `HOLD-01` có vạch cảnh báo vàng/đỏ, rào chắn an toàn, thùng hàng lỗi.
  5. **Vùng E — Khu đóng gói & Cân/Nhãn (`x: 0..18, z: 16..22`):** Bàn đóng gói `PACK-01`, băng chuyền nhỏ, cân điện tử, máy in nhãn ảo.
  6. **Vùng F — Khu xuất hàng & Giao nhận (`x: 18..30, z: 16..22`):** Cửa xuất `OUT-01`, `OUT-02`, pallet chờ xuất, NPC Nhân viên giao nhận.
