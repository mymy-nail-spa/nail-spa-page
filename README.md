# MyMy Nail & Spa: web menu nail và spa

Web tĩnh (HTML, CSS, JS thuần, không cần build) chạy trên GitHub Pages.

| Trang | Dành cho | Nội dung |
| --- | --- | --- |
| `index.html` | Khách | Trang chủ: ảnh lớn tự chuyển, 2 menu, nhóm nail, spa nổi bật, giới thiệu, không gian, liên hệ |
| `nail.html` | Khách | Menu Nail: lọc theo nhóm, bấm mẫu để chọn kiểu làm, dáng, độ dài, làm thêm, ghi chú; thêm ảnh mẫu khách mang theo (tối đa 3 ảnh); bảng giá nail |
| `spa.html` | Khách | Menu Spa: dịch vụ theo nhóm, thời gian, giá, % giảm; bấm "Chọn dịch vụ này" |
| `admin/` | Chủ tiệm | Thêm, sửa, xoá mọi nội dung và ảnh, rồi bấm **Lưu lên web** |

**Phiếu chọn** dùng chung cho nail và spa. Phiếu lưu trên điện thoại khách, có mã phiếu, tổng giá tham khảo, và giữ màn hình sáng khi khách đưa cho My xem. Trên điện thoại, thanh dưới cùng có 3 nút: Phiếu, Zalo, Gọi ngay.

## Trang quản trị (`/admin/`)

| Mục | Làm được gì |
| --- | --- |
| Mẫu nail | Đăng ảnh iPhone (mỗi lần một ảnh, chọn được nhiều nhóm, tự xoay và nén); sửa tên, giá, nhóm, nhãn Hot; xoá ảnh |
| Phiếu khách | Số khách đã xác nhận theo ngày, nội dung phiếu, ảnh khách mang theo; nhập và lưu giá chốt từng món; xoá phiếu nhầm |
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

## Sổ phiếu khách

Khách bấm **Xác nhận phiếu** thì phiếu được gửi tới một web app Google Apps Script (`google/Code.gs`) chạy trong tài khoản Google của tiệm: nội dung vào Google Sheet, ảnh khách vào Google Drive, không lưu trong repo công khai này. Khách sửa rồi xác nhận lại thì ghi đè đúng phiếu đó, giữ nguyên số phiếu. Sang ngày khác, phiếu nhận số mới.

Cài một lần theo các bước trong admin, mục **Tài khoản → Sổ phiếu khách**. Chưa nối thì web không hiện nút xác nhận.

- Đường dẫn web app nằm công khai trong `data/site.json` vì máy khách cần nó để gửi phiếu. Chỉ có đường dẫn thì gửi được phiếu nhưng không đọc được phiếu.
- Giá chốt lưu riêng ở cột "Giá chốt", nên khách sửa phiếu không làm mất giá đã lưu. Khách không thấy giá này trên phiếu của họ.
- Xem, sửa giá và xoá phiếu cần **mã quản lý**, được mã hoá cùng token trong `data/admin.json`.
- Giới hạn: 200 phiếu mỗi ngày, 30 lần xác nhận mỗi phiếu, 3 ảnh mỗi phiếu. Sửa ở đầu file `google/Code.gs`.
- Sửa `Code.gs` xong phải vào **Deploy → Manage deployments → Edit → New version** thì mới có hiệu lực, đường dẫn giữ nguyên.

## Đặt lịch

Trong phiếu chọn, khách bấm **Đặt lịch hẹn**, chọn ngày giờ (cách 30 phút, trong giờ mở cửa ở `data/site.json`), nhập tên và số điện thoại. Phiếu lưu như bình thường, tính vào **ngày hẹn**, và script tạo lịch trong Google Calendar chính của tài khoản, nhắc trước 1 ngày và 1 giờ, kèm một email báo ngay. Khách sửa phiếu thì lịch sửa theo, xoá phiếu trong admin thì lịch cũng xoá.

Nút đặt lịch chỉ hiện khi mã Google đang chạy là bản 3 trở lên. Web không chặn trùng giờ. Độ dài lịch hẹn, thời gian nhắc và giới hạn mỗi ngày sửa ở đầu `google/Code.gs`; hàm `thuThongBao` dùng để thử thông báo trên điện thoại.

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
