# ADR 007 · Hồ sơ khách hàng, hủy đơn và khôi phục mật khẩu

Khách sửa tên và số điện thoại của tài khoản bằng revision. Hai thiết bị ghi cùng revision chỉ một lần thành công. Tên người nhận và số điện thoại ghi trên đơn là dữ liệu lịch sử của lần mua.

Khách có thể hủy đơn dùng nguyên liệu khi đang chờ thanh toán hoặc lần thu trước thất bại. API kiểm tra quyền và khóa hàng đơn trước khi kiểm tra giao dịch. Khoản thu đang xử lý, đã thành công hoặc đang hoàn tiền sẽ chặn thao tác. Khi đơn đủ điều kiện, sự kiện hủy và giải phóng nguyên liệu commit cùng nhau. Khi đơn đã quá hạn, API dùng trạng thái EXPIRED và quy trình thông báo hết hạn. Người dùng xác nhận hủy ở màn hình lịch sử.

Email khôi phục được đưa vào hàng đợi PostgreSQL. API trả 202 cho cả email đã đăng ký và email chưa có tài khoản. Cấu hình ban đầu giới hạn một email mỗi phút và ba email mỗi giờ trên một tài khoản, cùng giới hạn 60 yêu cầu/phút theo địa chỉ kết nối. Sau reverse proxy, nhiều khách có thể chia sẻ hạn mức kết nối. Worker khóa từng yêu cầu với SKIP LOCKED, xử lý tối đa 20 yêu cầu mỗi lượt, thử lại mỗi phút tối đa năm lần và dừng khi hết hạn.

SMTP cho staging dùng RESET_MAIL_HOST, RESET_MAIL_PORT, RESET_MAIL_FROM và thông tin xác thực của dịch vụ v01 khi được yêu cầu. FRONTEND_URL phải là origin HTTPS. RESET_TOKEN_SECRET là khóa riêng tối thiểu 32 byte, độc lập với JWT và webhook. Cổng 465 dùng TLS trực tiếp, các cổng khác trên staging yêu cầu STARTTLS. Thiếu cấu hình thì API khôi phục trả 503. Môi trường kiểm thử dùng Mailpit qua mạng Compose riêng và giao diện tra thư chỉ bind loopback. [Tài liệu SMTP](https://nodemailer.com/smtp)

Email chứa ID yêu cầu và chữ ký HMAC trong fragment của URL. Worker có thể tạo lại cùng liên kết khi thử gửi lần nữa. Database lưu ID, chủ yêu cầu, hạn và trạng thái chuyển thư. Một mật khẩu mới được lưu dưới dạng bcrypt trong cùng transaction với tăng session_version và vô hiệu các liên kết đang hoạt động. JWT phát trước migration có phiên bản mặc định 0 và chịu cùng quy tắc thu hồi.

```mermaid
sequenceDiagram
    actor K as Khách
    participant A as API
    participant D as PostgreSQL
    participant W as Worker
    participant M as SMTP
    K->>A: Yêu cầu email khôi phục
    A->>D: Áp dụng giới hạn gửi và ghi yêu cầu
    A-->>K: Đã tiếp nhận
    W->>D: Nhận công việc còn hiệu lực
    W->>M: Chuyển thư chứa liên kết dùng một lần
    K->>A: Gửi liên kết và mật khẩu mới
    A->>D: Khóa tài khoản, kiểm tra hạn, đổi mật khẩu và thu hồi phiên
    A-->>K: Đăng nhập lại
```
