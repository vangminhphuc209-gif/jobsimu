# Logistics 3D · Trung tâm phân phối Bình An

## Thiết kế

Cảnh cũ có vách kín sau các mô hình cửa dock, vật thể công nghiệp ít chi tiết và ánh sáng gần đồng đều. Các trạm đóng gói và xuất kho chủ yếu là điểm mở WMS. Bản mới dùng kiến trúc kho phân phối bán hiện thực trong không gian 30 × 22 m, trần 5 m. Tông bê tông và thép xám giúp nhận diện khối kiến trúc. Sơn vàng đánh dấu vùng xe, xanh xám đánh dấu lối đi bộ, ánh sáng ấm tập trung ở bàn đóng gói. Biển tương phản có mã trạm và tên tiếng Việt.

```text
BẮC   Sân xe nhập và dock IN-01
┌───────────────────────┬────────────────────────────────────┐
│ A  Văn phòng WMS      │ B  Chứng từ → quét → chia hai luồng │
│    Quét thử           │    Hàng đạt ↓      Hàng lỗi ↘      │
├───────────────────────┴────────────────────┬───────────────┤
│ C  Ô pallet → Kệ A01, B01, C01 → Lấy hàng  │ D  HOLD-01    │
│    Lối đi bộ phía tây     Lối xe nâng      │    Kiểm tra   │
│              Vạch qua đường                │    thiết bị   │
├─────────────────────────────────┬──────────┴───────────────┤
│ E  Cân → đóng thùng → in nhãn    │ F  Ô SO-101 và SO-102    │
│    Băng cao su PACK-01          │    Bàn con lăn OUT-01    │
└─────────────────────────────────┴──────────────────────────┘
NAM   Sân xe xuất và container
```

Hướng -Z là hướng về cửa nhập và hướng xe nâng ở tư thế xuất phát. Các xe đỗ ngoài cao độ nền kho. Tấm chắn, thanh gờ và collider thấp bảo vệ mép dock. Khung kệ, chân máy, vạch lưu thông và điểm đặt pallet giữ tỷ lệ theo mét. Nhãn tương tác ở gần người chơi. Trạng thái ca nằm góc trên phải và nhiệm vụ hiện tại nằm góc trên trái. Desktop có tâm ngắm và thanh phím điều khiển. Điện thoại dùng cần kéo và nút chạm.

## Trình tự trải nghiệm

1. Nhận bàn giao, mở WMS và quét thử. Tại IN-01, đối chiếu số trên chứng từ, kiểm tình trạng bìa/tem và xác nhận luồng lưu kho hoặc cách ly. Chọn sai luồng giữ nguyên số đã kiểm để người chơi sửa.
2. Quét pallet, kiểm tra thiết bị, đưa hàng đạt đến A01/B01 và lô lỗi đến HOLD-01. Số tồn thay đổi khi reducer chấp nhận đặt hàng đúng vị trí.
3. Lấy đúng mã và số lượng cho SO-101. Tại PACK-01, dùng cân mô phỏng để so sánh khối lượng cả bì và thể tích có chèn lót. Chọn quy cách thùng và in nhãn sau khi đã lấy đủ. Đóng gói thành công kích hoạt kiện qua đoạn băng cao su và cập nhật ô tập kết theo bản lưu.
4. Xử lý thiếu hàng SO-103 và bàn giao hai đơn có nhãn tại OUT-01. WMS cung cấp mã đơn, nơi nhận và trạng thái kiện. Xác nhận xuất kích hoạt bàn con lăn. Đây là diễn hoạt theo sự kiện của ca. Kết quả vẫn có thể đọc từ WMS hoặc báo cáo khi bật giảm chuyển động.
5. Phản tư về nhiệm vụ, điểm khó và điều hứng thú. Báo cáo dùng các sự kiện đã ghi để diễn giải quyết định, bên cạnh phần tự đánh giá. Thời gian thao tác chỉ phục vụ mô tả trải nghiệm.

## Manifest và vận hành tài nguyên

| Tài nguyên | Nguồn và quyền sử dụng | Dung lượng / tối ưu |
|---|---|---|
| Cảnh tĩnh, khung nhà, cửa dock và xe tải | Hình học gốc JobSimu trong `warehouseShell.ts` | Dựng khi chạy. Gộp hình theo khu/vật liệu, collider riêng và ma trận cố định |
| Kệ, pallet, carton, cân, máy in, máy dán thùng, bàn con lăn và kệ bảo trì | Hình học gốc JobSimu trong `workstations.ts` | Dựng khi chạy. Chia sẻ bề mặt và decal. Gộp chi tiết tĩnh theo trạm |
| Xe nâng và xe kéo | Hình học gốc JobSimu trong `equipmentBuilder.ts` | Dựng khi chạy. Thân gộp theo vật liệu, bánh xoay quanh trục, càng và carriage có vị trí riêng. Hull dùng cho va chạm |
| Máy quét, băng con lăn và chia luồng | Hình học gốc JobSimu trong `receivingConveyorBuilder.ts` | Dựng khi chạy. 18 con lăn dùng chung hình học. Tái sử dụng một kiện cho hai hướng |
| Thiết bị văn phòng, nhân vật, kiện tham chiếu và container | Các GLB Kenney CC0 1.0 đã ghi trong manifest gốc | Xem file theo từng ID để tra dung lượng, checksum và kết quả glTF |
| Sơn phủ, bê tông, vân gỗ, kraft, decal, HDR và ba loop âm thanh | Tài nguyên gốc JobSimu, sinh cục bộ bằng Python, Pillow và FFmpeg | 14 tệp, 138.941 byte. WebP 256 px, PNG dùng chung, HDR 128 × 64 cho High, Vorbis mono 22,05 kHz |

[Manifest tài nguyên mới](../game-logistics/public/assets/manifests/industrial-media.json) · [Manifest tài nguyên có sẵn](../game-logistics/public/assets/manifests/asset-manifest.json) · [Giấy phép Kenney](ASSET_LICENSES.md)

Bản dựng dùng PBR cho bê tông, kraft, gỗ, thép sơn và cao su. Normal map lấy từ dữ liệu bề mặt, nạp theo preset. Roughness và metalness nằm ở material. Bóng tiếp xúc dùng miếng alpha dùng chung, Medium/High thêm một shadow map cho máy và kệ. High tải môi trường HDR có dải đèn mái và ánh sáng cửa, rồi lọc phản chiếu.

| Preset | Khung hình nội bộ | Bóng | Bề mặt |
|---|---|---|---|
| Low | 0,50× mỗi chiều | Bóng tiếp xúc | Base color |
| Medium | 0,74× mỗi chiều | Bóng tiếp xúc và bản đồ 1024² | Base color + normal |
| High | 1,00× mỗi chiều, MSAA theo WebGL | Bóng tiếp xúc và bản đồ 2048² | Base color + normal, HDR/IBL, thêm giằng mái |

Ngân sách của phần cảnh procedural High là ≤175 mesh hiển thị và ≤25.000 tam giác tính cả con lăn lặp. Bài kiểm tra ghi 162 mesh, 18.860 tam giác thuộc fixture dựng cảnh, chưa tính GLB, biển DynamicTexture và pallet do controller tạo. Ngân sách đề xuất khi đo trên thiết bị là ≤15 MB tải ban đầu, ≤4 MiB cho texture bề mặt tự sinh sau giải nén và mipmap, và ≤200 lệnh vẽ trong một khung hình High thông thường. Chỉ số lệnh vẽ tăng theo góc quan sát và lần cập nhật bóng.

## Kiểm thử và nghiệm thu bằng mắt

TypeScript, 31 kiểm thử Vitest và 12 bộ kiểm thử PHP đạt. Kiểm thử NullEngine dựng scene Medium từ các GLB thật, kiểm tra hình học, tầm quét, vật cản và trạng thái tập kết. Tỷ lệ tương phản của keycap E theo token CSS là 10,22:1. Validator kiểm 24 tài nguyên đã có. Manifest mới kiểm 14 checksum, định dạng ảnh và audio. Hai bản build cùng cấu hình Vite có kích thước 7,14 MB trước nâng cấp và 4,59 MB sau nâng cấp. Chunk Babylon dùng chung giảm từ 1.181,32 kB xuống khoảng 418 kB gzip. Vite vẫn cảnh báo về kích thước chunk này theo ngưỡng mặc định tính trên byte minify.

Chạy local và mở thủ công bằng trình duyệt

```bash
npm --prefix game-logistics run dev -- --host 127.0.0.1
```

Mở `http://127.0.0.1:5174/?quality=medium&stats=1`. Thử `low` và `high` để đổi preset. Dùng bản dev để đọc FPS và lệnh vẽ ở góc màn hình. Có thể vào trực tiếp bản build tại `http://localhost:8000/game-logistics/dist/` khi chạy PHP local. Bật đăng nhập và đồng bộ trên môi trường thử riêng nếu cần kiểm thử tài khoản.

| Cảnh cần ghi | Việc cần xác nhận |
|---|---|
| Desktop 1.440 px, Medium và High | Từ văn phòng nhìn vào dãy kệ. Chụp thêm cận cảnh bê tông, kiện và ánh sáng tại PACK-01. Soi chữ E khi hướng vào vùng sáng và tối |
| IN-01 | Quét, thử đưa một kiện vào luồng sai và sửa lại. Đóng WMS hoặc quan sát mép màn hình để thấy kiện, gạt chia luồng và con lăn. Ghi lại nếu kiện xuyên vào máy hoặc biến mất trước máng |
| Lối xe nâng | Lái qua khe giữa kệ, nhấc pallet, đặt đúng ô rồi thử tải lại. Quan sát bánh, càng, camera và khả năng lùi/rời xe |
| PACK-01 đến OUT-01 | Đóng một đơn, đóng WMS để thấy kiện qua băng. Đọc mã ô tập kết, tải lại, thử bàn giao đúng nhãn và quan sát con lăn |
| Mobile 360 px, Low | Thử cần kéo, vuốt nhìn, mở WMS, cuộn bảng, đóng WMS và lái xe nâng. Kiểm tra tràn ngang, bàn phím ảo, vùng chạm và thông báo |
| Cài đặt và hiệu năng | Xem focus, hover, trạng thái nút khóa, giảm chuyển động, mute, âm lượng và đổi preset có lưu ca. Sau khi tải xong, đi cùng một tuyến 60 giây cho mỗi preset và ghi dải FPS, cấu hình máy, trình duyệt, kích thước màn hình |

Gửi 3 ảnh tại IN-01, dãy kệ và PACK-01 cùng một video ngắn ghi thao tác nâng pallet hoặc bàn giao. Kèm thông số thiết bị và preset để tái hiện. Chất lượng hình ảnh, console WebGL, tràn ngang, âm thanh khi chơi và mục tiêu 30/60 FPS cần xác nhận trên thiết bị. Bài học với học sinh cần playtest riêng.
