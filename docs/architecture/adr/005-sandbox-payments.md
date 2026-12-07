# ADR 005 · Thanh toán qua cổng sandbox và callback có chữ ký

**Phạm vi.** BrewLite có adapter sandbox và giao diện PaymentProvider với ba thao tác charge, queryTransaction và refund. Các tên MoMo, thẻ và VietQR là phương thức mô phỏng, không phát sinh chuyển tiền. Local Compose chọn sandbox. Staging mặc định tắt thanh toán. Khi mở một cổng có hợp đồng thật, cần adapter và chứng từ riêng của nhà cung cấp.

**Cấu hình.** `PAYMENT_PROVIDER=sandbox` bật adapter. `PAYMENT_WEBHOOK_SECRET` là khóa ngẫu nhiên riêng, tối thiểu 32 byte, cấp cho bên phát sự kiện sandbox và API. Khóa được truyền qua môi trường riêng. Bộ thử nghiệm Compose tự tạo khóa cho mỗi lần chạy. Trong cấu hình thông thường, khởi tạo sandbox trả PENDING chờ xác nhận. Điều khiển kết quả qua `mockOutcome` chỉ dành cho tiến trình test hoặc development có `PAYMENT_SANDBOX_CONTROLS=true`. Trong tiến trình production, giá trị do client gửi bị từ chối.

**Hợp đồng callback.** Gửi JSON UTF-8 đến `POST /payments/webhooks/sandbox`. Nội dung có eventId UUID v4, merchantReference, transactionId, amount là chuỗi thập phân chính xác hai chữ số sau dấu chấm, currency bằng VND và status bằng SUCCESS hoặc FAILED. Bên gửi ký với HMAC-SHA256 trên chuỗi giây Unix, dấu chấm và chính xác các byte của thân HTTP. Header X-BrewLite-Timestamp mang giây Unix. X-BrewLite-Signature là 64 ký tự hex thường. Cửa sổ chấp nhận là 300 giây. Khi gửi lại ngoài cửa sổ, ký lại cùng nội dung và eventId với timestamp hiện tại.

**Ghi nhận.** API đối chiếu mã giao dịch, số tiền, phương thức và tham chiếu với cả bản ghi thanh toán lẫn sổ giao dịch sandbox. Một transaction khóa bản ghi của cổng và ghi biên nhận theo cặp provider/eventId. Cùng ID với nội dung nghiệp vụ khác trả 409. Trạng thái cuối do cổng xác nhận được bảo toàn. Sau commit, hệ thống đọc kết quả cổng qua PaymentProvider và đối soát theo mã giao dịch đã lưu. Chữ ký và thân callback không lưu trong sổ sự kiện.

**Sự cố.** Khi tiến trình dừng sau khi ghi biên nhận, worker đối soát thấy kết quả đã ghi của cổng. Gửi lại callback cũng tiếp tục đối soát. Nếu khoản thu đến sau khi reservation hết hạn, hệ thống ghi REFUND_PENDING, gửi lệnh hoàn với cùng refundKey cho mỗi lần thử và ghi REFUNDED sau khi cổng xác nhận. Lịch sử thanh toán được ghi cùng transaction và chỉ chủ đơn được đọc qua API khách hàng.

**Tương thích.** Tham chiếu cho lần thanh toán mới chứa toàn bộ UUID. Lần thanh toán đang tồn tại tiếp tục dùng merchantReference đã lưu. Trước migration, API có thể hiển thị trạng thái hiện tại của lần thanh toán mà chưa có các mốc thay đổi lịch sử.
