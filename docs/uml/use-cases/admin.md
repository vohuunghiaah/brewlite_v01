# Quản trị cửa hàng

[Sơ đồ](admin.svg) · [Nguồn](admin.puml) · [Mục lục](../README.md)

## M1 · Quản lý danh mục và món

Quản trị chọn nhóm và món. Ghi lịch sử thay đổi.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Thay đổi thực đơn |
| Điều kiện trước | Đã xác thực quản trị |
| Kết quả | Ghi lịch sử thay đổi |
| Luồng chính | 1. Quản trị chọn nhóm và món<br>2. Lưu giá cùng trạng thái<br>3. Ghi lịch sử thay đổi |
| Thay thế | Tạm ngừng bán giữ lịch sử |
| Ngoại lệ | Phiên bản cũ không được ghi đè |
| Quy tắc | Không tự gán công thức cho món mới |
| Yêu cầu | ADM-01 |
| API | `GET /catalog/categories` · `POST /catalog/categories` · `PUT /catalog/categories/:id` · `POST /catalog/products` · `PUT /catalog/products/:id` · `GET /catalog/changes` |
| Kiểm thử | [e2e-product-catalog.mjs](../../../scripts/e2e-product-catalog.mjs) |

## M2 · Quản lý cỡ và topping

Quản trị chọn tùy chọn. Giỏ cũ được kiểm tra lại.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Thay phụ thu |
| Điều kiện trước | Có quyền quản trị |
| Kết quả | Giỏ cũ được kiểm tra lại |
| Luồng chính | 1. Quản trị chọn tùy chọn<br>2. Lưu phụ thu và trạng thái<br>3. Giỏ cũ được kiểm tra lại |
| Thay thế | Thêm topping mới |
| Ngoại lệ | Từ chối giá không hợp lệ |
| Quy tắc | Tùy chọn ngừng bán không tham gia tính khả năng pha |
| Yêu cầu | ADM-01 |
| API | `GET /catalog/options` · `POST /catalog/toppings` · `PUT /catalog/options/:id` |
| Kiểm thử | [e2e-menu-options.mjs](../../../scripts/e2e-menu-options.mjs) |

## M3 · Quản lý tài khoản

Quản trị tìm tài khoản. Ghi lịch sử thay đổi.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Tra cứu khách hoặc nhân viên |
| Điều kiện trước | Có quyền quản trị |
| Kết quả | Ghi lịch sử thay đổi |
| Luồng chính | 1. Quản trị tìm tài khoản<br>2. Kiểm tra đúng người rồi thay đổi hồ sơ hoặc quyền<br>3. Ghi lịch sử thay đổi |
| Thay thế | Chỉ tra cứu nếu không cần sửa |
| Ngoại lệ | Nhân viên không được cấp quyền |
| Quy tắc | Quyền sửa phải được kiểm tra tại API |
| Yêu cầu | ADM-01, IAM-01 |
| API | `GET /store/accounts` · `GET /store/accounts/:id` · `PUT /store/accounts/:id/profile` · `POST /store/accounts/role` |
| Kiểm thử | [e2e-account-directory.mjs](../../../scripts/e2e-account-directory.mjs) · [e2e-store-queue.mjs](../../../scripts/e2e-store-queue.mjs) |

## M4 · Hủy đơn tại cửa hàng

Quản trị xác nhận mã đơn. Lưu lý do hủy và giải phóng phần giữ.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Cần hủy đơn chưa thu |
| Điều kiện trước | Có quyền quản trị và lý do |
| Kết quả | Lưu lý do hủy và giải phóng phần giữ |
| Luồng chính | 1. Quản trị xác nhận mã đơn<br>2. Máy chủ khóa và xét tình trạng thu<br>3. Lưu lý do hủy và giải phóng phần giữ |
| Thay thế | Hủy lại không sinh sự kiện mới |
| Ngoại lệ | Đã thanh toán thì từ chối |
| Quy tắc | Không dùng hủy để hoàn tiền |
| Yêu cầu | ADM-01, RES-01 |
| API | `GET /store/orders` · `GET /store/orders/:id` · `POST /store/orders/:id/cancel` |
| Kiểm thử | [e2e-store-history.mjs](../../../scripts/e2e-store-history.mjs) |

## M5 · Tra cứu nhật ký

Quản trị lọc sự kiện. Xác định được nguồn và bản ghi.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Điều tra một thay đổi |
| Điều kiện trước | Có quyền quản trị |
| Kết quả | Xác định được nguồn và bản ghi |
| Luồng chính | 1. Quản trị lọc sự kiện<br>2. Đọc trang tiếp theo theo con trỏ<br>3. Xác định được nguồn và bản ghi |
| Thay thế | Không có kết quả thì đổi bộ lọc |
| Ngoại lệ | Sai quyền không được đọc |
| Quy tắc | Sự kiện cùng thời gian phải phân biệt được |
| Yêu cầu | ADM-01 |
| API | `GET /store/audit` · `GET /store/orders/:id` |
| Kiểm thử | [e2e-store-history.mjs](../../../scripts/e2e-store-history.mjs) |
