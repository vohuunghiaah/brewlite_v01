# Thanh toán và đối soát

[Sơ đồ](payment.svg) · [Nguồn](payment.puml) · [Mục lục](../README.md)

## P1 · Thanh toán đơn

Máy chủ kiểm tra số tiền và khóa. Khi thành công đúng hạn ghi nhận đã trả và tiêu hao phần giữ.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Cổng thanh toán |
| Kích hoạt | Khách xác nhận trả tiền |
| Điều kiện trước | Đơn thuộc khách và còn hạn |
| Kết quả | Khi thành công đúng hạn ghi nhận đã trả và tiêu hao phần giữ |
| Luồng chính | 1. Máy chủ kiểm tra số tiền và khóa<br>2. Gửi yêu cầu thu<br>3. Khi thành công đúng hạn ghi nhận đã trả và tiêu hao phần giữ |
| Thay thế | Từ chối dứt điểm cho phép thử lại trong hạn |
| Ngoại lệ | Kết quả chưa rõ phải đối soát |
| Quy tắc | Một giao dịch thành công không được trừ kho hai lần |
| Yêu cầu | PAY-01, RES-01 |
| API | `POST /payments` |
| Kiểm thử | [e2e-payment-webhook.mjs](../../../scripts/e2e-payment-webhook.mjs) · [e2e-order-expiry.mjs](../../../scripts/e2e-order-expiry.mjs) |

## P2 · Thử lại sau từ chối

Khách tạo lần thử mới. Ghi kết quả thu mới.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Cổng thanh toán |
| Kích hoạt | Khách chọn thanh toán lại |
| Điều kiện trước | Lần trước đã thất bại và đơn còn hạn |
| Kết quả | Ghi kết quả thu mới |
| Luồng chính | 1. Khách tạo lần thử mới<br>2. Máy chủ xác minh đơn và số tiền<br>3. Ghi kết quả thu mới |
| Thay thế | Đơn quá hạn chuyển sang đặt mới |
| Ngoại lệ | Không tạo lần thu khác khi kết quả cũ chưa rõ |
| Quy tắc | Lần mới có khóa mới và giữ hạn ban đầu |
| Yêu cầu | PAY-01 |
| API | `POST /payments` |
| Kiểm thử | [e2e-payment-webhook.mjs](../../../scripts/e2e-payment-webhook.mjs) |

## P3 · Tra cứu và đối soát

Khách tra trạng thái. Trả kết quả đã xác minh.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Cổng thanh toán |
| Kích hoạt | Không nhận được kết quả chắc chắn |
| Điều kiện trước | Có khóa thanh toán của khách |
| Kết quả | Trả kết quả đã xác minh |
| Luồng chính | 1. Khách tra trạng thái<br>2. Máy chủ đối soát với cổng<br>3. Trả kết quả đã xác minh |
| Thay thế | Kết quả cuối đã có thì dùng lại |
| Ngoại lệ | Chưa xác minh được thì giữ trạng thái chờ |
| Quy tắc | Không tự kết luận thất bại khi mất kết nối |
| Yêu cầu | PAY-02 |
| API | `GET /payments/status/:idempotencyKey` · `POST /payments/reconcile/:idempotencyKey` · `GET /payments/order/:orderId/timeline` |
| Kiểm thử | [e2e-security-exceptions.mjs](../../../scripts/e2e-security-exceptions.mjs) · [e2e-payment-webhook.mjs](../../../scripts/e2e-payment-webhook.mjs) |

## P4 · Tiếp nhận sự kiện thanh toán

Máy chủ xác minh chữ ký và thời gian. Ghi nhận kết quả hợp lệ một lần.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Cổng thanh toán |
| Hỗ trợ | Không có |
| Kích hoạt | Cổng gửi sự kiện |
| Điều kiện trước | Có giao dịch tham chiếu |
| Kết quả | Ghi nhận kết quả hợp lệ một lần |
| Luồng chính | 1. Máy chủ xác minh chữ ký và thời gian<br>2. Đối chiếu tiền và xác định sự kiện trùng<br>3. Ghi nhận kết quả hợp lệ một lần |
| Thay thế | Thu muộn sau hết hạn phải hoàn |
| Ngoại lệ | Sai chữ ký hoặc số tiền thì từ chối |
| Quy tắc | Sự kiện lặp không tạo lần hoàn mới |
| Yêu cầu | PAY-02 |
| API | `POST /payments/webhooks/sandbox` |
| Kiểm thử | [e2e-payment-webhook.mjs](../../../scripts/e2e-payment-webhook.mjs) |

## P5 · Hoàn toàn bộ giao dịch

Máy chủ kiểm tra quyền và khóa yêu cầu. Ghi kết quả hoàn và điều chỉnh quyền lợi.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Cổng thanh toán |
| Kích hoạt | Quản trị xác nhận lý do |
| Điều kiện trước | Đã thu thành công và đơn PAID hoặc COMPLETED |
| Kết quả | Ghi kết quả hoàn và điều chỉnh quyền lợi |
| Luồng chính | 1. Máy chủ kiểm tra quyền và khóa yêu cầu<br>2. Gửi lệnh hoàn theo tham chiếu<br>3. Ghi kết quả hoàn và điều chỉnh quyền lợi |
| Thay thế | Gửi lại yêu cầu cũ lấy kết quả đã có |
| Ngoại lệ | Đơn đang pha không đủ điều kiện |
| Quy tắc | Hoàn tiền không tự phục hồi nguyên liệu đã dùng |
| Yêu cầu | PAY-02, ADM-01 |
| API | `GET /store/transactions` · `POST /store/transactions/:id/refund` |
| Kiểm thử | [e2e-store-refunds.mjs](../../../scripts/e2e-store-refunds.mjs) |
