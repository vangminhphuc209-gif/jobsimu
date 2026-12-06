# Cấu hình và chẩn đoán Trợ lý La Bàn

Chat dùng Groq chính và Cloudflare Workers AI dự phòng. Cấu hình OpenAI cho báo cáo đánh giá là luồng riêng, không thay thế cấu hình chatbot này.

## Nguồn cấu hình

`app/bootstrap.php` nạp `.env`. Bộ đọc provider ưu tiên biến môi trường, `$_ENV`, `$_SERVER`, `config.php` trong mục `ai`, rồi bảng `settings`. Khóa đang có trong `.env` hoặc `config.php` có thể che khóa mới lưu qua Admin; kiểm tra nhãn nguồn cấu hình trước khi thay khóa.

Các tên cấu hình:

- `GROQ_API_KEY`, `GROQ_MODEL` (mặc định `openai/gpt-oss-120b`).
- `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_MODEL` (mặc định `@cf/meta/llama-3.1-8b-instruct-fp8-fast`). Account ID chuẩn là 32 ký tự hex.
- PHP cần cURL, mbstring, kết nối DNS/HTTPS tới API và cơ sở dữ liệu cho ứng dụng.

Không đưa khóa vào JavaScript, URL, Git hoặc log. Không thay `.env`/`config.php` production bằng file local khi cập nhật code.

## Kiểm tra

Trong **Admin → Trợ lý La Bàn**, chạy kiểm tra từng nhà cung cấp. Kiểm tra dùng cùng tham số với chat và chỉ thành công khi có nội dung trả lời hợp lệ. Lịch sử yêu cầu hiển thị kết quả riêng của cả hai nhà cung cấp, kể cả khi dự phòng thành công.

Có thể tự động chẩn đoán bằng CLI trên đúng hosting:

```bash
php scripts/diagnose-chat.php
php scripts/diagnose-chat.php --live
```

Lệnh đầu chỉ đọc cấu hình; `--live` gửi một câu kiểm tra ngắn tới mỗi provider đã cấu hình và có thể sử dụng hạn mức API. Không chạy migration, không reset cooldown, không xuất khóa hay nội dung phản hồi upstream. `configuration_complete=false` nghĩa là chưa đọc được cấu hình từ database; không được coi đó là bằng chứng thiếu cấu hình trên hosting khác. Mã thoát `0`: có provider cấu hình (hoặc phản hồi hợp lệ khi `--live`); `1`: không có; `2`: thiếu file cấu hình.

Các nhóm lỗi: `dns_error`, `connection_error`, `tls_error`, `curl_missing`, `auth_error`, `quota_exceeded`, `invalid_request`, `resource_not_found`, `invalid_response`, `timeout`, `server_error`, `circuit_breaker_active`. `quota_exceeded` phía provider khác với hạn mức câu hỏi/ngày của website.

## Hành vi dự phòng

Mỗi provider được thử tối đa một lần trong một yêu cầu; timeout tối đa 18 giây/provider. Chuyển sang dự phòng khi phản hồi rỗng, 401/402/408/429, lỗi kết nối hoặc lỗi máy chủ. Giữ dừng ở HTTP 403, lỗi request và refusal/content_filter theo chính sách bảo thủ của dự án. Cooldown áp dụng cho lỗi tạm thời, có nút reset trong Admin.

`reasoning_effort=low` chỉ được thêm cho hai model GPT-OSS được cấu hình hỗ trợ; các model Groq khác dùng mặc định của API. Health check không dùng giới hạn 20 token như trước vì có thể nhận phản hồi rỗng ở model reasoning.

Khi AI chưa khả dụng, widget hiển thị lỗi có nút thử lại; không đưa lỗi vào lịch sử câu trả lời AI, không nhân đôi câu hỏi khi retry và không lặp câu hỏi hiện tại trong payload lịch sử. Website vẫn đếm yêu cầu theo cơ chế hạn mức hiện có.

## Kiểm thử offline

```bash
php tests/chat-providers-test.php
php tests/may-chat-test.php
node tests/may-chatbot-client-test.cjs
```

Bộ test chat PHP dùng thư mục tạm riêng, không phụ thuộc database và không thay cooldown/quota của ứng dụng thật. Kiểm thử client dùng DOM giả để kiểm tra hành vi; không thay cho kiểm thử trực quan desktop/mobile trên trình duyệt.

Tham khảo: [Groq reasoning](https://console.groq.com/docs/reasoning), [Cloudflare OpenAI compatibility](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/).
