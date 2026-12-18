# Triển lãm đồ họa sinh viên

Gallery trưng bày và bình chọn tác phẩm thiết kế đồ họa của sinh viên Khoa Công nghệ Thông tin, Trường Cao Đẳng Công Nghệ Thủ Đức.

App dùng Next.js 16, React 19 và Tailwind CSS 4. Đăng nhập, tác phẩm, sự kiện và lượt bình chọn nằm trên Supabase. Khi chưa có Supabase, hoặc chưa có bài đã duyệt, trang chủ và bảng xếp hạng hiện bộ sưu tập mẫu.

## Làm được gì

Khách xem gallery, mở lightbox, xem trang chi tiết và đi vào không gian xếp hạng 3D. Bình chọn cần đăng nhập.

Sinh viên nộp một ảnh, một bộ sưu tập tối đa 8 ảnh, hoặc video YouTube theo sự kiện đang mở. Bài còn chờ duyệt hoặc bị góp ý thì sửa được. Sau khi duyệt, sinh viên tải mã QR.

Giáo viên duyệt hoặc từ chối bài và gán vị trí trưng bày. Quản trị viên làm thêm việc tạo sự kiện và gán quyền giáo viên. Email trong `ADMIN_EMAIL` luôn là quản trị viên.

## Các trang

| Đường dẫn | Trên màn hình |
| --- | --- |
| `/` | Gallery. Thanh tìm kiếm, lọc năm và sự kiện. Tab **Tác phẩm**, **Chủ đề**, **Bộ sưu tập**, **Tác giả**, **Không gian**, và lối **Xếp hạng 3D**. |
| `/artwork/[slug]` | Ảnh phóng lớn hoặc video YouTube. Bộ sưu tập có dải ảnh nhỏ để xem từng tấm. Có thông tin tác giả, bình chọn, chia sẻ và bảng Top 10. |
| `/ranking` | Không gian 3D toàn màn hình. Đổi nền sáng hoặc tối, lọc theo sự kiện, mở danh sách thứ hạng. |
| `/login` | Nền tối, poster trôi phía sau. Vào bằng Google hoặc liên kết gửi qua email. |
| `/my-artworks` | Bài của tài khoản đang đăng nhập. Trạng thái **Chờ duyệt**, **Cần chỉnh sửa**, **Đã duyệt**. |
| `/admin` | **Tác phẩm & Duyệt bài**. Quản trị viên còn có tab **Sự kiện** và **Phân quyền Giáo viên**. |
| `/q/[token]` | Đường dẫn in trên mã QR. Mở đúng tác phẩm trong gallery. |

Trang chủ, khi không đang tìm kiếm hay lọc chủ đề, còn có dải **Chủ đề**, khối **Top bình chọn**, **Gương mặt tác giả** và chân trang. Bấm một tác phẩm mở lightbox. Quét QR về `/?artwork=<slug>` cũng mở lightbox đó.

Nộp bài chỉ bật khi có sự kiện **Đang diễn ra**. Với ảnh, sinh viên chọn một hoặc nhiều tệp. Ảnh đầu tiên là ảnh bìa, có thể đổi ảnh bìa hoặc xóa từng tấm trước khi gửi. Bài chờ duyệt chưa có QR. Bài đã duyệt hiện vị trí trưng bày, số lượt bình chọn và nút **Xem & Tải QR**.

Bộ sưu tập cần bảng `artwork_images`. Chạy `supabase/migrations/20261210_artwork_images.sql` trên Supabase trước khi nộp nhiều ảnh.

## Chạy máy local

Cần Node.js.

```bash
npm install
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000).

Tạo `.env.local` ở thư mục gốc dự án:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DATABASE_URL=
ADMIN_EMAIL=
NEXT_PUBLIC_APP_URL=http://localhost:3000
YOUTUBE_API_KEY=
```

`YOUTUBE_API_KEY` dùng khi nộp video. `NEXT_PUBLIC_APP_URL` là địa chỉ gốc in trong mã QR. Schema bổ sung cho sự kiện, vai trò và bài nộp nằm ở `supabase/migrations/20261208_events_submissions_roles.sql`.

Lệnh khác:

```bash
npm run build
npm run start
npm run lint
```

## Thư mục chính

```
src/app            các trang và API
src/components     gallery, xếp hạng, đăng nhập, nộp bài, quản trị
src/lib            quyền, dữ liệu gallery, sự kiện, YouTube, mã QR
supabase/migrations
public/images      logo, poster đăng nhập, ảnh triển lãm mẫu
```
