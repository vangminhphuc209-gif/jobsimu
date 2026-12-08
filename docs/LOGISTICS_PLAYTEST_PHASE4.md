# Phase 4 — Chơi thử ca Logistics 3D với học sinh

Trạng thái ngày 08/12/2026: Sẵn sàng tổ chức thử nghiệm. Số học sinh đã chơi trong phase này: **0**. Chưa có kết quả thời gian, điểm mắc kẹt hay mức hiểu trước và sau.

## Tổ chức

- Mời 6–8 học sinh THPT chưa chơi ca này. Nếu có thể, chọn học sinh từng chơi và ít chơi game 3D. Giáo viên phụ trách tổ chức theo quy trình đồng ý của nhà trường, phụ huynh và học sinh. Học sinh có thể dừng bất cứ lúc nào.
- Chạy một lượt tập cho người quan sát để kiểm tra đúng build, đường vào game, âm thanh, phím điều khiển và cách bấm giờ. Không đưa lượt tập vào kết quả. Dùng máy tính có bàn phím và chuột trong đợt đầu vì xe nâng cần phím. Ghi SHA của build và loại thiết bị, tránh đổi giữa các lượt.
- Cấp 35–40 phút mỗi em. Dùng mã P01, P02… và hồ sơ trình duyệt thử riêng. Trên máy thử, chạy `npm --prefix game-logistics run preview -- --host 127.0.0.1` rồi mở địa chỉ Vite in ra để chơi bản build ở chế độ lưu cục bộ. Nếu dùng cổng mô phỏng tích hợp, chuẩn bị tài khoản thử riêng vì cổng yêu cầu đăng nhập. Dùng cùng một cách vào ca cho cả nhóm và kiểm tra khả năng mở báo cáo ở chế độ đó trong lượt tập. Phiếu chỉ dùng mã thử và ghi chú thao tác. Không ghi tên, tài khoản, thông tin liên hệ hoặc quay màn hình. Lưu phiếu ở nơi riêng do giáo viên quản lý và chỉ chia sẻ kết quả tổng hợp.
- Đọc cùng một lời dẫn: «Em thử làm một ca vận hành kho. Hãy dùng hướng dẫn trong game khi cần. Bọn cô/thầy đang xem hướng dẫn có dễ dùng không. Em có thể nghỉ hoặc dừng lúc nào cũng được.» Hỏi đáp về nội dung nghiệp vụ sau khi thu phiếu sau chơi.

## Trình tự một lượt

| Bước | Người quan sát làm gì |
|---|---|
| Trước ca · 3 phút | Phát phiếu A cho mã lẻ, phiếu B cho mã chẵn. Thu phiếu trước khi mở hướng dẫn trong game. |
| Chơi · tối đa 25 phút chơi thực | Bấm giờ khi em điều khiển được nhân vật lần đầu. Ghi thời điểm vào từng bước T0–T7 và lúc báo cáo hiện. Ghi riêng thời gian từ khi mở game đến khi nút bắt đầu xuất hiện và thời gian gián đoạn kỹ thuật. |
| Khi mắc kẹt | Ghi khi em xin giúp, lặp lại một thao tác không thành công 3 lần, hoặc cố tiến tiếp 60 giây mà bước hiện tại không tiến triển. Đọc hoặc suy nghĩ yên lặng không tính là mắc kẹt. Ghi lần đầu xảy ra ở mỗi bước, thời điểm gỡ được và cách gỡ. |
| Hỗ trợ | Nếu em xin giúp hoặc gặp tiêu chí mắc kẹt, nhắc dùng Gợi ý. Cho tối đa 30 giây thử mỗi mức trước khi gợi ý tiếp. Nếu vẫn vướng sau mức 3, người quan sát có thể chỉ thao tác để lượt chơi tiếp tục. Ghi nếu dùng bỏ qua có hỗ trợ. Nếu có lỗi kỹ thuật, dừng đồng hồ và ghi riêng. |
| Sau ca · 3 phút | Thu phiếu còn lại ngay sau khi báo cáo xuất hiện hoặc khi hết thời gian/dừng. Trong phần phản tư của game, giữ quy trình mặc định. Ghi việc game có thể cung cấp phản hồi, vì điều đó ảnh hưởng cách diễn giải mức thay đổi trước/sau. Hỏi «Bước nào làm em không biết phải làm gì tiếp?» và «Em sẽ kể công việc này cho bạn như thế nào?» |

Báo cáo hiện trên màn hình là mốc kết thúc. Ghi riêng «trọn ca» nếu T0–T7 kết thúc và không bỏ qua, «xong có bỏ qua» nếu đã tới báo cáo nhưng có bước bỏ qua, «chưa xong» nếu hết giờ, dừng hoặc gặp lỗi chặn. Lượt trọn ca vẫn có thể dùng gợi ý. Giữ các lượt chưa xong trong mẫu số và báo riêng số dừng vì kỹ thuật. Dừng đồng hồ khi nghỉ, tải lại hoặc xử lý lỗi. Thời gian chơi thực gồm thời gian đọc hướng dẫn, thử lại và tự phản tư trong game.

## Phiếu học sinh

Phát riêng từng phiếu. Có thể trả lời «chưa biết». Giáo viên giữ đáp án và thu lại phiếu trước khi học sinh nhận phiếu kế tiếp.

### Phiếu A

Mã buổi ________    ☐ Trước ca    ☐ Sau ca

1. Sau khi kiểm đếm hàng nhập và trước khi đóng gói đơn, hai việc chính trong kho diễn ra theo thứ tự nào?
2. Kho có 18 sản phẩm đạt, trong đó 7 đã giữ cho đơn khác. Ngoài số đó có 2 sản phẩm đang cách ly. Có bao nhiêu sản phẩm có thể nhận cho đơn mới? Vì sao?
3. Một đơn cần 12 sản phẩm, tồn khả dụng chỉ còn 10 và có 2 sản phẩm hỏng. Em sẽ làm gì trước khi bàn giao?

### Phiếu B

Mã buổi ________    ☐ Trước ca    ☐ Sau ca

1. Một lô vừa được xác nhận sau kiểm đếm. Hãy nêu hai bước kế tiếp để hàng trong lô có thể đi vào công đoạn đóng gói đơn.
2. Kho có 23 sản phẩm đạt, trong đó 8 đã giữ cho đơn khác. Ngoài số đó có 3 sản phẩm đang cách ly. Có bao nhiêu sản phẩm có thể nhận cho đơn mới? Vì sao?
3. Một đơn cần 9 sản phẩm, tồn khả dụng chỉ còn 7 và có 2 sản phẩm hỏng. Em sẽ làm gì trước khi xác nhận xuất?

### Đáp án dành cho người chấm

Chấm mỗi mục 0 hoặc 1, tổng 0–3. Câu 1 đúng khi nêu cất hàng vào vị trí rồi lấy theo đơn. Câu 2 đúng khi tính A = 11 hoặc B = 15 và giải thích trừ phần giữ chỗ, không tính hàng cách ly. Câu 3 đúng khi giữ hàng hỏng ngoài tồn khả dụng, báo thiếu và chờ quyết định xử lý hợp lệ (giữ đơn hoặc đề xuất giao một phần có duyệt). «Chưa biết» tính 0. Nếu thiếu một trong hai phiếu, đánh dấu thiếu cặp và không tính mức thay đổi của lượt đó. Các tình huống dùng số khác câu hỏi trong game để kiểm tra khả năng áp dụng. Việc đổi thứ tự A/B giữa các lượt giúp hạn chế ảnh hưởng của độ khó từng phiếu.

## Phiếu người quan sát

**Một dòng mỗi học sinh**

| Mã | SHA build / thiết bị | Thứ tự phiếu | Trước /3 | Sau /3 | Trạng thái cuối | Thời gian tải (giây) | Thời gian chơi thực (giây) | Gián đoạn kỹ thuật (giây) | Lý do dừng hoặc bỏ qua |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |

**Một dòng mỗi bước đã vào**

| Mã | Bước | Giây bắt đầu | Giây rời bước hoặc dừng | Giây bắt đầu mắc | Giây gỡ được | Mức gợi ý / người chỉ / bỏ qua | Thao tác quan sát và lý do học sinh nêu |
|---|---|---|---|---|---|---|---|
| | T0 / T1 / T2 / T3 / T4 / T5 / T6 / T7 | | | | | | |

## Dùng kết quả để sửa game

1. Tổng hợp số lượt trọn ca, xong có bỏ qua và chưa xong trên tổng số lượt bắt đầu. Báo trung vị và khoảng thời gian chơi thực của nhóm trọn ca. Nếu không có lượt trọn ca, để trống thống kê thời gian hoàn thành.
2. Theo từng bước, đếm số học sinh mắc trên số đã vào bước. Ghi số cần người quan sát chỉ và thời gian mắc đến khi gỡ, giữ riêng lượt chưa gỡ được. Chủ động rà bất kỳ lỗi nào khiến học sinh không thể tiếp tục và các trở ngại giống nhau ở ít nhất hai em.
3. Báo số cặp phiếu hợp lệ, trung vị thay đổi điểm sau trừ trước và số em tăng, giữ nguyên, giảm. Xem từng câu để biết bước nghiệp vụ nào cần giải thích rõ hơn. Nhóm nhỏ và đo ngay sau ca chỉ cho tín hiệu khám phá nghề ban đầu. Kết quả có thể chịu ảnh hưởng của việc làm câu hỏi hai lần và hỗ trợ trong ca.
4. Dùng quan sát để quyết định bản sửa. Ví dụ, nếu nhiều em đứng sai phía pallet, thử đánh dấu mặt quét và hướng tiếp cận. Nếu em thao tác được nhưng vẫn cộng hàng cách ly vào tồn khả dụng, bổ sung phản hồi giải thích tại bước nhập kho. Ghi việc sửa, kết quả mong đợi và SHA. Chạy lại đúng phép đo với học sinh chưa chơi trên bản sửa trước khi nói trở ngại đã giảm.

| Bước và tình huống | Số gặp / số vào bước | Quan sát lặp lại | Sửa nhiệm vụ hoặc câu hướng dẫn | Cách đo lại |
|---|---|---|---|---|
| | | | | |

Kết quả buổi thử giúp cải thiện mô phỏng và gợi câu hỏi để học sinh tiếp tục tìm hiểu nghề. Một ca ngắn chưa đủ để đánh giá năng lực hay kết luận phù hợp ngành.
