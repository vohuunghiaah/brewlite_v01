# ADR 003 · Một lần đặt hàng chỉ tạo một đơn

**Phạm vi.** POST /orders yêu cầu JWT và header Idempotency-Key là UUID v4. Client phát UUID mới cho một lần checkout và giữ nó khi thử lại. Khóa đặt hàng và khóa thanh toán có bảng và vòng đời riêng. API cũ cần bổ sung header trước khi nâng cấp.

**Nguyên tử.** Trong một transaction PostgreSQL, backend khóa hàng tài khoản, đối chiếu cặp (user_id, request_key), kiểm tra phiên checkout, tạo đơn và ghi phản hồi JSON. Trigger giữ nguyên liệu chạy trước khi commit. Lỗi giữa chừng hoàn tác toàn bộ. Trạng thái xử lý đang chạy thuộc transaction chưa commit. Một bản ghi checkout_sessions khả kiến tương ứng với kết quả tạo đơn đã commit. Đơn và khóa được giữ cùng lịch sử đơn cho đến khi có chính sách lưu trữ hoặc xóa thông tin khách hàng áp dụng cho môi trường.

**Thử lại.** Dấu vân tay SHA-256 gồm thông tin người nhận, ghi chú, revision giỏ và các dòng đã chuẩn hóa size mặc định, topping theo thứ tự và ghi chú món. Cùng khóa phải có cùng nội dung và checkoutSessionId. Backend phát lại đúng phản hồi tạo đơn ban đầu, kể cả sau khi trạng thái đơn đã đổi. GET /orders/checkouts/:key trả trạng thái hiện tại và số tiền cho chính chủ đơn. Khóa của người dùng khác trả 404.

**Mua lại.** Các khóa mới cùng một checkoutSessionId và cùng nội dung dẫn đến cùng đơn. Client cũ chưa gửi ID phiên sẽ dùng lại đơn đang chờ với cùng dấu vân tay. Khi khách chủ động chọn tạo đơn mới, web sinh khóa và ID phiên mới. Sau thanh toán hoặc hết hạn, khách có thể mua lại món. Sequence PostgreSQL tiếp tục tự tăng theo quy tắc bình thường.

**Giới hạn ban đầu.** Mỗi tài khoản có tối đa 3 đơn mới chưa thanh toán còn hiệu lực và 20 khóa tạo đơn mới được chấp nhận trong một phút. Lấy lại kết quả bằng khóa đã ghi vẫn hoạt động khi đạt giới hạn. Các ngưỡng này là quyết định vận hành ban đầu, cần điều chỉnh từ dữ liệu sử dụng thực tế.

**Trình duyệt.** Trong tab, web lưu UUID của lần checkout, ID phiên và dấu vân tay nội dung theo tài khoản. Khi mất phản hồi rồi tải lại trang, web tra lại khóa trên server. Khi đăng xuất, web bỏ khóa trong tab. Khách vẫn có thể tìm đơn trong lịch sử.
