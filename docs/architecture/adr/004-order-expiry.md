# ADR 004 · Hạn thanh toán và lịch sử đơn hàng

PostgreSQL ghi thời điểm tạo và hạn thanh toán trong cùng câu lệnh, cách nhau đúng 600 giây. Khi khách mở lại một đơn, API trả cả giờ PostgreSQL và hạn đã lưu. Trình duyệt dùng khoảng cách giữa hai mốc và đồng hồ đơn điệu để đếm ngược. PostgreSQL phân xử giao dịch ở biên thời hạn.

| Trạng thái hiện tại | Trạng thái kế tiếp | Tác động đến kho |
|---|---|---|
| Tạo đơn | PENDING | Giữ toàn bộ nguyên liệu trong transaction tạo đơn |
| PENDING hoặc PAYMENT_FAILED | PAID | Chỉ chấp nhận trước hạn. Chuyển phần giữ thành tiêu hao một lần |
| PENDING | PAYMENT_FAILED | Giữ nguyên đến hạn để khách thử lại |
| PENDING hoặc PAYMENT_FAILED | EXPIRED | Đã đến hạn. Trả toàn bộ phần giữ và phát thông báo |
| PENDING hoặc PAYMENT_FAILED | CANCELLED | Trả toàn bộ phần giữ |
| PAID | PREPARING hoặc CANCELLED | Bảo toàn lịch sử tiêu hao. Bồi hoàn tiền có lịch sử riêng |
| PREPARING | READY | Giữ nguyên kho |
| READY | COMPLETED | Giữ nguyên kho |
| COMPLETED, EXPIRED hoặc CANCELLED | Kết thúc | Mọi chuyển đổi mới đều bị từ chối |

Ghi lại cùng trạng thái có thể thực hiện nhiều lần. Lịch sử và phiếu kho chỉ phát sinh khi trạng thái thực sự đổi. PAYMENT_FAILED là trạng thái đơn tương thích với client cũ, cho biết khách vẫn được thử lại đến hạn. Mỗi lần thanh toán có bản ghi và trạng thái độc lập trong bảng payments.

API khóa hàng đơn và kiểm tra hạn trước khi khởi tạo giao dịch. Cổng thanh toán nằm ngoài transaction. Khi xác nhận khoản thu, PostgreSQL kiểm tra hạn lần nữa dưới khóa. Nếu quá hạn, tiền đã thu đi qua quy trình bồi hoàn và đối soát. Worker quét khi khởi động và mỗi 5 giây, chia việc bằng FOR UPDATE SKIP LOCKED, mỗi transaction tối đa 100 đơn. Khi lỗi, batch được rollback và thử lại ở chu kỳ kế tiếp.

Trigger ghi lịch sử, giải phóng kho và thêm thông báo đến chủ đơn trong cùng transaction. Lịch sử bắt đầu tại thời điểm áp dụng migration. Đơn trước đó có thể có lịch sử trống hoặc bắt đầu bằng một chuyển đổi có trạng thái trước. Khi khách đăng nhập lại, giao diện lấy tối đa 25 thông báo chưa đọc mới nhất. Sau khi đánh dấu đã đọc, trang lấy tiếp các thông báo còn lại. Thông báo dùng kênh trong ứng dụng.

Quản trị đọc `GET /operations/orders/expiry` để kiểm tra số đơn đã đến hạn còn chờ, số giây trễ của đơn cũ nhất và lần hết hạn gần nhất đã ghi. Khi độ trễ tăng qua nhiều lần quét, đối chiếu log của OrderExpiryWorker với kết nối PostgreSQL và khóa đang chờ. Worker sẽ tiếp tục quét phần tồn khi API chạy lại.
