# Giỏ hàng

[Sơ đồ](cart.svg) · [Nguồn](cart.puml) · [Mục lục](../README.md)

## G1 · Khôi phục giỏ

Ứng dụng yêu cầu giỏ. Hiển thị dòng hàng cùng cảnh báo.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Đăng nhập trên thiết bị |
| Điều kiện trước | Phiên hợp lệ |
| Kết quả | Hiển thị dòng hàng cùng cảnh báo |
| Luồng chính | 1. Ứng dụng yêu cầu giỏ<br>2. Máy chủ đối chiếu giá và khả năng bán<br>3. Hiển thị dòng hàng cùng cảnh báo |
| Thay thế | Giỏ mới hiển thị rỗng |
| Ngoại lệ | Phiên hết hạn yêu cầu đăng nhập lại |
| Quy tắc | Không lấy giỏ người dùng trước |
| Yêu cầu | CART-01 |
| API | `GET /cart` |
| Kiểm thử | [e2e-account-cart.mjs](../../../scripts/e2e-account-cart.mjs) |

## G2 · Hợp nhất giỏ khách

Ứng dụng gửi các dòng khách cùng mã nhập. Dòng khách được cộng một lần.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Đăng nhập khi giỏ khách có món |
| Điều kiện trước | Đã đọc phiên bản giỏ tài khoản |
| Kết quả | Dòng khách được cộng một lần |
| Luồng chính | 1. Ứng dụng gửi các dòng khách cùng mã nhập<br>2. Máy chủ đối chiếu mã<br>3. Dòng khách được cộng một lần |
| Thay thế | Gửi lại cùng mã không cộng thêm |
| Ngoại lệ | Xung đột thì tải lại |
| Quy tắc | Mã nhập gắn với tài khoản |
| Yêu cầu | CART-01 |
| API | `PUT /cart` |
| Kiểm thử | [e2e-account-cart.mjs](../../../scripts/e2e-account-cart.mjs) |

## G3 · Sửa giỏ tài khoản

Khách chọn cỡ và tùy chọn. Giỏ mới lưu theo tài khoản.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Thêm hoặc sửa một dòng |
| Điều kiện trước | Có phiên bản giỏ |
| Kết quả | Giỏ mới lưu theo tài khoản |
| Luồng chính | 1. Khách chọn cỡ và tùy chọn<br>2. Máy chủ kiểm tra phiên bản và giá<br>3. Giỏ mới lưu theo tài khoản |
| Thay thế | Gửi danh sách trống để xóa hết |
| Ngoại lệ | Hai thiết bị ghi khác nhau cùng phiên bản trả 409 cho bên sau |
| Quy tắc | Giỏ không giữ kho |
| Yêu cầu | CART-01 |
| API | `PUT /cart` |
| Kiểm thử | [e2e-account-cart.mjs](../../../scripts/e2e-account-cart.mjs) · [e2e-menu-options.mjs](../../../scripts/e2e-menu-options.mjs) |

## G4 · Chấp nhận giá mới

Khách xác nhận giá. Lưu giá đã xác nhận.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Giỏ báo thay đổi giá |
| Điều kiện trước | Khách đã xem giá hiện hành |
| Kết quả | Lưu giá đã xác nhận |
| Luồng chính | 1. Khách xác nhận giá<br>2. Máy chủ kiểm tra lại phụ thu<br>3. Lưu giá đã xác nhận |
| Thay thế | Bỏ món thay vì chấp nhận |
| Ngoại lệ | Giá thay đổi tiếp thì kiểm tra lại khi đặt |
| Quy tắc | Giá đã chốt trên đơn cũ được giữ nguyên |
| Yêu cầu | CART-01 |
| API | `GET /cart` · `PUT /cart` |
| Kiểm thử | [e2e-menu-options.mjs](../../../scripts/e2e-menu-options.mjs) · [e2e-product-catalog.mjs](../../../scripts/e2e-product-catalog.mjs) |
