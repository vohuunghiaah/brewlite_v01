# ADR 019 · Điều hướng cửa hàng và thời điểm đặt đơn

**Chấp nhận.** Trang chủ dùng cùng nhóm món với thực đơn. Chọn nhóm từ trang chủ đặt lại từ khóa để tránh kết quả rỗng do bộ lọc trước đó. Cửa hàng chưa có số dư và công thức vẫn cho khách xem thông tin nhưng khóa thao tác thêm món hết hàng.

API quầy phân trang theo ID với tối đa 50 đơn mỗi trang. Các bộ đếm và bộ lọc lấy từ cùng một trang đang xem. Tên nhóm điều khiển ghi rõ phạm vi. Khi đổi trạng thái lọc, giữ thành phần đã gắn với từng đơn để bảo toàn nội dung sự cố đang soạn. Khi chuyển trang, quay về tất cả trạng thái. Giao diện xóa dữ liệu hàng đợi khi API từ chối quyền. Lối tắt quản trị chỉ hỗ trợ điều hướng. Quyền vẫn được kiểm tra ở API.

Cột orders.createdAt kế thừa có kiểu timestamp không kèm múi giờ. Trigger đơn nguyên liệu ghi theo UTC. Trình điều khiển PostgreSQL từng diễn giải trường này theo giờ địa phương của tiến trình Node, gây lệch 7 tiếng khi chạy tại Việt Nam. Ba truy vấn danh sách quầy, danh sách quản trị và chi tiết đơn diễn giải rõ cột này theo UTC. Giao diện quầy luôn hiển thị theo Asia/Ho_Chi_Minh. Kiểm tra chênh lệch với expires_at đúng 600 giây. Không viết lại dữ liệu lịch sử.
