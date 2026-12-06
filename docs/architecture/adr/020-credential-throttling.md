# ADR 020 · Giới hạn yêu cầu xác thực

**Chấp nhận cho v01.** Các tiến trình dùng chung PostgreSQL và bộ đếm trong recovery_request_limits. Không cần dịch vụ ngoài hoặc migration. Phân biệt thao tác, địa chỉ kết nối và email chuẩn hóa bằng HMAC-SHA256 với tiền tố riêng. Khi đổi khóa JWT, bộ đếm cũ hết hiệu lực. Không lưu nguyên văn email, địa chỉ hay mật khẩu trong bảng này.

Trong cửa sổ cố định 60 giây kể từ lần đầu, giới hạn đăng nhập là 10 lần mỗi email và 120 lần mỗi địa chỉ. Đăng ký tương ứng 5 và 120. Đặt lại mật khẩu có 30 lần mỗi địa chỉ. Đếm trước bcrypt kể cả yêu cầu không hợp lệ và thành công. Câu lệnh UPSERT tuần tự hóa các lần tăng cho từng khóa. HTTP 429 có Retry-After tính từ giờ PostgreSQL. Khi không thể kiểm tra giới hạn, trả 503. Mỗi cửa sổ mạng mới dọn tối đa 256 dòng cũ hơn một giờ.

Ưu tiên không tin tiêu đề chuyển tiếp từ khách. Khi chạy sau proxy, giới hạn mạng có thể dùng chung cho nhiều khách. Chỉ cấu hình tin cậy proxy sau khi xác nhận dải mạng và chặn truy cập API trực tiếp. Theo dõi 429 theo thao tác trước khi điều chỉnh. Kẻ khác có thể gây chậm đăng nhập một tài khoản trong một cửa sổ. Không khóa vĩnh viễn.

Vẫn dùng Bearer JWT có hạn và phiên bản phiên trong tài khoản. Không phát refresh token nên chưa có vòng quay refresh token. Đăng xuất cục bộ xóa phiên tại trình duyệt. Đặt lại mật khẩu tăng phiên bản và vô hiệu hóa phiên cũ ở API. Trước khi nhận tiền thật cần đánh giá lại lưu token trên trình duyệt và chính sách thu hồi theo thiết bị.
