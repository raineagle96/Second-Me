# Second Me – Bộ não thứ hai

Web app "second brain" cá nhân: thu thập, tổ chức, kết nối và khai thác tri thức. Viết bằng HTML/CSS/JavaScript thuần, **không cần build, không cần server**. Dữ liệu nằm trong trình duyệt (localStorage).

## Các màn hình

| Màn hình | Chức năng |
|---|---|
| **Home** | Tổng quan tri thức (số liệu, cơ cấu theo loại, thẻ nổi bật), hoạt động gần đây, mục đã ghim, gợi ý từ AI (Inbox tồn đọng, ghi chú chưa liên kết, cặp ghi chú nên nối, ôn lại…) |
| **Inbox** | Thu thập nhanh: dòng đầu là tiêu đề, `#thẻ` để gắn thẻ, dán URL để lưu liên kết, `Ctrl + Enter` để gửi. Phân loại collection, AI phân loại tự động, lưu vào Library |
| **Library** | Toàn bộ Ghi chú / Tài liệu / Liên kết / Ý tưởng và Collections; lọc theo từ khóa (không phân biệt dấu), collection, thẻ; sắp xếp |
| **Graph** | Bản đồ tri thức dạng mạng lực: nút là ghi chú, cạnh là liên kết `[[Tiêu đề]]` (tùy chọn nối theo thẻ chung). Kéo, phóng to, lọc, tìm và tập trung vào một nút |
| **AI Assistant** | Hỏi đáp trên kho tri thức, câu trả lời trích dẫn ghi chú nguồn (bấm để mở). Không có API key thì chạy chế độ tìm kiếm cục bộ |

Trình soạn thảo hỗ trợ Markdown cơ bản, liên kết `[[Tên ghi chú]]` (tự tạo ghi chú mới nếu chưa có), backlinks, tự cập nhật liên kết khi đổi tiêu đề, và "AI chưng cất ý chính".

Phím tắt: `Ctrl/⌘ + K` tìm kiếm · `Ctrl/⌘ + S` lưu ghi chú · `Esc` đóng hộp thoại.

## Chạy

- Mở thẳng `index.html` bằng trình duyệt, **hoặc**
- Bật GitHub Pages: *Settings → Pages → Source: Deploy from a branch → `main` / root*. Sau vài phút web chạy tại `https://<username>.github.io/second-me/`.
- Chạy local có server: `python3 -m http.server 8000` rồi mở http://localhost:8000

## Kết nối AI (Claude)

Vào **Cài đặt & dữ liệu** → nhập Anthropic API key (lấy tại console.anthropic.com) và model (mặc định `claude-sonnet-5-5`) → *Kiểm tra kết nối*.

- Khóa chỉ lưu trong localStorage của trình duyệt đang dùng và được gửi thẳng tới `api.anthropic.com`.
- Vì đây là app chạy hoàn toàn phía trình duyệt, **không nên dùng trên máy dùng chung** và không nhúng khóa vào mã nguồn.
- Khi có khóa: hỏi đáp có suy luận, "Phân tích sâu" ở Home, "AI phân loại" ở Inbox, "AI chưng cất" trong trình soạn thảo.

## Dữ liệu

- Lưu tự động trong localStorage (theo từng trình duyệt / thiết bị).
- **Xuất JSON** để sao lưu, **Nhập JSON** để khôi phục hoặc chuyển máy.
- Lần đầu mở sẽ thấy dữ liệu mẫu; xóa bằng *Xóa sạch* trong Cài đặt.

## Cấu trúc

```
index.html        Khung app, hộp thoại, biểu tượng
css/styles.css    Giao diện (sáng/tối tự động, responsive)
js/util.js        Tiện ích: escape, markdown, tìm kiếm không dấu, toast
js/store.js       Lưu trữ, dữ liệu mẫu, liên kết/backlink, import/export
js/ai.js          Gọi Claude API, gợi ý & trả lời cục bộ
js/graph.js       Bản đồ tri thức (mô phỏng lực trên SVG)
js/views.js       Các màn hình Home, Inbox, Library, Graph, AI
js/app.js         Điều hướng, trình soạn thảo, cài đặt, phím tắt
```

## Hướng phát triển

- Đồng bộ đa thiết bị (Supabase / Firebase)
- Web clipper (bookmarklet) đẩy thẳng vào Inbox
- Tìm kiếm ngữ nghĩa bằng embeddings
- PWA cài lên điện thoại, dùng offline
