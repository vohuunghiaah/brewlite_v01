# Khách hàng

[Sơ đồ](customer.svg) · [Nguồn](customer.puml) · [Mục lục](../README.md)

## C1 · Tra cứu thực đơn

Người xem tìm tên hoặc chọn nhóm. Thấy giá và trạng thái bán hiện tại.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách vãng lai |
| Hỗ trợ | Không có |
| Kích hoạt | Mở thực đơn |
| Điều kiện trước | Danh mục đã khởi tạo |
| Kết quả | Thấy giá và trạng thái bán hiện tại |
| Luồng chính | 1. Người xem tìm tên hoặc chọn nhóm<br>2. Mở chi tiết món<br>3. Thấy giá và trạng thái bán hiện tại |
| Thay thế | Không khớp thì đổi bộ lọc |
| Ngoại lệ | Tải lỗi thì thử lại |
| Quy tắc | Món chưa có công thức không có ly khả dụng |
| Yêu cầu | CUS-01 |
| API | `GET /products` · `GET /products/:id` · `GET /menu-options` |
| Kiểm thử | [e2e-product-catalog.mjs](../../../scripts/e2e-product-catalog.mjs) · [e2e-menu-options.mjs](../../../scripts/e2e-menu-options.mjs) |

## C2 · Cập nhật hồ sơ

Khách đọc thông tin liên hệ. Hồ sơ cá nhân được lưu.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Mở tài khoản |
| Điều kiện trước | Đăng nhập |
| Kết quả | Hồ sơ cá nhân được lưu |
| Luồng chính | 1. Khách đọc thông tin liên hệ<br>2. Sửa và gửi dữ liệu<br>3. Hồ sơ cá nhân được lưu |
| Thay thế | Hủy sửa để giữ dữ liệu cũ |
| Ngoại lệ | Dữ liệu sai bị từ chối |
| Quy tắc | Chủ hồ sơ lấy từ phiên |
| Yêu cầu | CUS-01 |
| API | `GET /account/profile` · `PUT /account/profile` |
| Kiểm thử | [e2e-customer-account.mjs](../../../scripts/e2e-customer-account.mjs) |

## C3 · Theo dõi đơn

Khách xem các đơn của mình. Xem các lần chuyển trạng thái.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Mở lịch sử |
| Điều kiện trước | Có phiên hợp lệ |
| Kết quả | Xem các lần chuyển trạng thái |
| Luồng chính | 1. Khách xem các đơn của mình<br>2. Chọn một đơn<br>3. Xem các lần chuyển trạng thái |
| Thay thế | Chưa mua thì danh sách rỗng |
| Ngoại lệ | Không trả lịch sử đơn người khác |
| Quy tắc | Sự kiện sắp theo thứ tự ghi |
| Yêu cầu | CUS-01 |
| API | `GET /orders/me` · `GET /orders/:id/history` |
| Kiểm thử | [e2e-order-expiry.mjs](../../../scripts/e2e-order-expiry.mjs) · [e2e-customer-account.mjs](../../../scripts/e2e-customer-account.mjs) |

## C4 · Đọc thông báo hết hạn

Ứng dụng tải thông báo. Thông báo biến mất khỏi danh sách.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Đơn quá hạn chưa đọc |
| Điều kiện trước | Phiên của người nhận |
| Kết quả | Thông báo biến mất khỏi danh sách |
| Luồng chính | 1. Ứng dụng tải thông báo<br>2. Khách xác nhận đã đọc<br>3. Thông báo biến mất khỏi danh sách |
| Thay thế | Đọc lại vẫn thành công |
| Ngoại lệ | Sai người nhận trả 404 |
| Quy tắc | Chỉ trả tối đa 25 thông báo chưa đọc |
| Yêu cầu | RES-01 |
| API | `GET /account/order-notices` · `POST /account/order-notices/:id/read` |
| Kiểm thử | [e2e-order-expiry.mjs](../../../scripts/e2e-order-expiry.mjs) |
