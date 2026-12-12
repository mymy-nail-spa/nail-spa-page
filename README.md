# MyMy Nail & Spa: web menu nail và spa

Web tĩnh (HTML, CSS, JS thuần, không cần build) chạy trên GitHub Pages.

| Trang | Dành cho | Nội dung |
| --- | --- | --- |
| `index.html` | Khách | Trang chủ: ảnh lớn tự chuyển, 2 menu, nhóm nail, spa nổi bật, giới thiệu, không gian, liên hệ |
| `nail.html` | Khách | Menu Nail: lọc theo nhóm, bấm mẫu để chọn kiểu làm, dáng, độ dài, làm thêm, ghi chú; bảng giá nail |
| `spa.html` | Khách | Menu Spa: dịch vụ theo nhóm, thời gian, giá, % giảm; bấm "Chọn dịch vụ này" |
| `admin/` | Chủ tiệm | Thêm, sửa, xoá mọi nội dung và ảnh, rồi bấm **Lưu lên web** |

**Phiếu chọn** dùng chung cho nail và spa. Phiếu lưu trên điện thoại khách, có mã phiếu, tổng giá tham khảo, và giữ màn hình sáng khi khách đưa cho nhân viên xem. Trên điện thoại, thanh dưới cùng có 3 nút: Phiếu, Zalo, Gọi ngay.

## Trang quản trị (`/admin/`)

| Mục | Làm được gì |
| --- | --- |
| Mẫu nail | Đăng ảnh iPhone vào nhóm (chọn nhiều ảnh một lần, tự xoay và nén); sửa tên, giá, nhóm, nhãn Hot; xoá ảnh |
| Nhóm nail | Thêm, xoá, đổi tên, đổi thứ tự nhóm; giá "từ" của nhóm |
| Tuỳ chọn nail | Kiểu làm, dáng móng, độ dài, làm thêm, kèm giá cộng thêm; thêm tuỳ chọn mới |
| Bảng giá nail | Các nhóm giá và dòng giá |
| Dịch vụ spa | Nhóm spa; dịch vụ (ảnh, mô tả, thời gian, giá, giá cũ, bán chạy) |
| Trang chủ | Ảnh lớn đầu trang, phần giới thiệu, lý do chọn tiệm, ảnh không gian |
| Thông tin tiệm | Tên, khẩu hiệu, số điện thoại, địa chỉ, link Zalo/Facebook/Maps, giờ mở cửa |

Mọi thay đổi (chữ và ảnh mới) được gom vào **một commit** khi bấm **Lưu lên web**. Web cập nhật sau khoảng 1 đến 2 phút. Nút **Xem thử, chưa lưu thật** cho phép thử toàn bộ trang quản trị mà không cần GitHub.

## Dữ liệu

| File | Nội dung |
| --- | --- |
| `data/site.json` | Thông tin tiệm, trang chủ |
| `data/nail.json` | Nhóm nail, tuỳ chọn, bảng giá nail |
| `data/spa.json` | Nhóm và dịch vụ spa |
| `data/gallery.json` | Danh sách ảnh mẫu nail |

Giá tính theo nghìn đồng: `150` nghĩa là 150k.

## Chạy thử trên máy

```powershell
python dev_server.py 5174
```

Chạy lệnh trên trong thư mục cha của `web/`, rồi mở http://localhost:5174. Server này tắt cache, nên sửa file xong chỉ cần tải lại trang là thấy.

## Đưa lên GitHub Pages

1. Repo public: `mymy-nail-spa/nail-spa-page`.
2. Đẩy nội dung thư mục `web/` lên nhánh `main` (file `index.html` nằm ở gốc repo).
3. Vào **Settings → Pages**, chọn *Deploy from a branch*, nhánh `main`, thư mục `/ (root)`.
4. Web chạy ở `https://mymy-nail-spa.github.io/nail-spa-page/`, trang quản trị ở `.../admin/`.

## Đăng nhập trang quản trị

Tên đăng nhập mặc định là **admin**. Mật khẩu không ghi ở đây vì README nằm công khai trên GitHub.

Lần đầu đăng nhập, web chưa nối với GitHub. Mọi thứ vẫn dùng được nhưng chưa lưu thật. Kết nối một lần như sau:

1. GitHub: **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. *Repository access*: **Only select repositories**, chọn repo của web.
3. *Permissions → Contents*: **Read and write**.
4. Trong admin, vào mục **Tài khoản → Kết nối GitHub**. Nhập tài khoản GitHub, tên repo, token và mật khẩu quản trị, rồi bấm **Kết nối và lưu**.

Token được mã hoá bằng mật khẩu quản trị (PBKDF2 + AES-GCM) và lưu vào `data/admin.json`. Từ đó, trên bất kỳ máy nào, chỉ cần tên đăng nhập và mật khẩu.

**Quan trọng:** `data/admin.json` nằm công khai, và lịch sử git giữ lại mọi bản cũ của file này. Vì vậy hãy đặt mật khẩu dài (từ 12 ký tự) **ngay khi kết nối**, ở ô "Mật khẩu mới". Đổi mật khẩu sau khi đã kết nối bằng mật khẩu yếu thì chưa đủ: phải xoá token cũ trên GitHub, tạo token mới rồi kết nối lại.

## Ảnh

- Ảnh mẫu hiện tại lấy từ [Unsplash](https://unsplash.com) (Unsplash License, dùng thương mại được, không bắt buộc ghi nguồn). Đây chỉ là ảnh minh hoạ, nên thay bằng ảnh thật của tiệm qua trang quản trị.
- Ảnh đăng qua trang quản trị nằm trong `gallery/<nhóm>/` (mẫu nail) và `assets/uploads/` (ảnh khác).
- Ô đường dẫn ảnh trong trang quản trị nhận cả link `https://...`. Sau này muốn để ảnh trên Google Drive, chỉ cần dán link ảnh vào ô đó. Mục ảnh nail cũng nhận dạng `{ "drive": "<id file>" }`, được xử lý trong `assets/js/data.js`.

## Thiết kế

Tham khảo phong cách lisanail.vn và maibeautyspa.vn: tông nâu caramel và kem, tiêu đề serif in hoa kèm hoa văn, chữ viết tay, thẻ nhóm nail dạng khung tranh, thẻ dịch vụ spa có thời gian và giá giảm.

Font:
- **Cormorant Garamond** cho tiêu đề. Lisa Nail dùng SVN-Megante, là font trả phí; Cormorant là font miễn phí gần giống nhất và có dấu tiếng Việt.
- **Great Vibes** cho chữ viết tay.
- **Montserrat** cho nội dung, giống Lisa Nail.
