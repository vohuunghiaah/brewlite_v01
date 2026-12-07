# Xác thực và khôi phục tài khoản

[Sơ đồ](auth.svg) · [Nguồn](auth.puml) · [Mục lục](../README.md)

## A1 · Đăng ký

Khách nhập email và mật khẩu. Tạo tài khoản khách hàng.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách vãng lai |
| Hỗ trợ | Không có |
| Kích hoạt | Chọn tạo tài khoản |
| Điều kiện trước | Có địa chỉ thư điện tử |
| Kết quả | Tạo tài khoản khách hàng |
| Luồng chính | 1. Khách nhập email và mật khẩu<br>2. Máy chủ kiểm tra dữ liệu và băm mật khẩu<br>3. Tạo tài khoản khách hàng |
| Thay thế | Đã có tài khoản thì chuyển đăng nhập |
| Ngoại lệ | Dữ liệu sai hoặc trùng bị từ chối |
| Quy tắc | Không cấp vai trò quản trị từ yêu cầu đăng ký |
| Yêu cầu | IAM-01 |
| API | `POST /auth/register` |
| Kiểm thử | [auth.e2e.spec.ts](../../../apps/api/src/auth/auth.e2e.spec.ts) |

## A2 · Đăng nhập

Khách cung cấp thông tin đăng nhập. Cấp phiên cho đúng tài khoản.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách vãng lai |
| Hỗ trợ | Không có |
| Kích hoạt | Gửi biểu mẫu đăng nhập |
| Điều kiện trước | Tài khoản đã đăng ký |
| Kết quả | Cấp phiên cho đúng tài khoản |
| Luồng chính | 1. Khách cung cấp thông tin đăng nhập<br>2. Máy chủ so khớp mật khẩu<br>3. Cấp phiên cho đúng tài khoản |
| Thay thế | Có phiên thì đọc lại danh tính |
| Ngoại lệ | Sai mật khẩu không cấp phiên |
| Quy tắc | Vai trò lấy từ máy chủ |
| Yêu cầu | IAM-01 |
| API | `POST /auth/login` · `GET /auth/me` |
| Kiểm thử | [auth.e2e.spec.ts](../../../apps/api/src/auth/auth.e2e.spec.ts) |

## A3 · Yêu cầu đặt lại mật khẩu

Khách nhập địa chỉ. Hiển thị phản hồi tiếp nhận chung.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách vãng lai |
| Hỗ trợ | Dịch vụ thư |
| Kích hoạt | Quên mật khẩu khi đăng nhập |
| Điều kiện trước | Có email nhận thư |
| Kết quả | Hiển thị phản hồi tiếp nhận chung |
| Luồng chính | 1. Khách nhập địa chỉ<br>2. Hệ thống xét hạn mức và gửi liên kết nếu hợp lệ<br>3. Hiển thị phản hồi tiếp nhận chung |
| Thay thế | Email lạ nhận cùng phản hồi |
| Ngoại lệ | Gửi thư lỗi không tiết lộ mã |
| Quy tắc | Không cho dò tài khoản qua thông báo |
| Yêu cầu | IAM-01 |
| API | `POST /auth/forgot-password` |
| Kiểm thử | [e2e-customer-account.mjs](../../../scripts/e2e-customer-account.mjs) |

## A4 · Đặt mật khẩu mới

Khách nhập mật khẩu mới. Mã và phiên cũ mất hiệu lực.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách vãng lai |
| Hỗ trợ | Không có |
| Kích hoạt | Mở liên kết từ thư |
| Điều kiện trước | Mã còn hạn và chưa dùng |
| Kết quả | Mã và phiên cũ mất hiệu lực |
| Luồng chính | 1. Khách nhập mật khẩu mới<br>2. Máy chủ xác minh mã và lưu bản băm<br>3. Mã và phiên cũ mất hiệu lực |
| Thay thế | Yêu cầu thư khác khi mã hết hạn |
| Ngoại lệ | Dùng lại mã bị từ chối |
| Quy tắc | Mỗi mã chỉ sử dụng một lần |
| Yêu cầu | IAM-01 |
| API | `POST /auth/reset-password` |
| Kiểm thử | [e2e-customer-account.mjs](../../../scripts/e2e-customer-account.mjs) |
