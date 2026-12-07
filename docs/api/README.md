# API BrewLite

[OpenAPI 3.1](openapi.json) · [Postman cục bộ](../../postman/BrewLite-ASM2-Local.postman_collection.json) · [Môi trường](../../postman/BrewLite-Local.postman_environment.json) · [45 ca sử dụng](../uml/README.md)

Mở tệp JSON trong trình đọc OpenAPI 3.1 hoặc Swagger Editor cục bộ. Không cần đưa tài liệu hoặc thông tin xác thực lên dịch vụ bên ngoài. Máy phát triển dùng http://localhost:23001. Qua Caddy dùng tiền tố /api trên cùng nguồn HTTPS. Phần sau mô tả đường dẫn sau khi bỏ tiền tố proxy.

## Phiên và quyền

Gửi JSON với Content-Type application/json. POST /auth/register nhận email và password. POST /auth/login trả accessToken, tokenType và user. Dùng Authorization với dạng Bearer và token nhận được. Không truyền token qua URL. GET /auth/me kiểm tra danh tính. Đăng ký công khai chỉ tạo khách hàng. Dùng tài khoản nội bộ đúng vai trò cho thao tác quầy và quản trị.

Trường x-guards của từng thao tác cho biết guard NestJS. JwtAuthGuard yêu cầu đăng nhập, StoreStaffGuard cho phép nhân viên và quản trị, AdminGuard giới hạn quản trị. CatalogAdminGuard đánh dấu ba tuyến ghi kế thừa bị tắt tại staging. Dùng /catalog thay thế. Webhook yêu cầu chữ ký riêng. Thông tin phân quyền và giới hạn nằm trong [hướng dẫn bảo mật](../architecture/SECURITY.md).

## Đặt và theo dõi đơn

1. GET /products và GET /menu-options trả món, giá, trạng thái và tùy chọn. POST /products/availability nhận lựa chọn và các dòng giỏ để xét nguyên liệu dùng chung. Số lượng xem trước chưa giữ hàng.
2. GET /cart trả revision, items và warnings. PUT /cart nhận revision, requestId và các dòng cần lưu. Khi 409, đọc lại trước khi ghi. Khách phải chấp nhận thay đổi giá.
3. POST /orders yêu cầu Idempotency-Key là UUID v4. Nội dung gồm customerName, customerPhone và items theo CreateOrderDto. Giao diện còn gửi cartRevision và checkoutSessionId. Dùng mã phiên và khóa ổn định đến khi xác định kết quả. Phản hồi 201 có ID đơn và trạng thái. GET /orders/checkouts/{key} cho biết hạn, giờ máy chủ và khả năng thanh toán hiện tại.
4. POST /payments cần orderId, amount và method. Dùng khóa thanh toán riêng qua Idempotency-Key hoặc idempotencyKey trong thân yêu cầu. Không gửi số thẻ. Trạng thái nghiệp vụ phải đọc từ kết quả trả về. HTTP 201 không tự chứng minh đã thu tiền.
5. Khi mất phản hồi, GET /payments/status/{idempotencyKey} chỉ đọc. POST /payments/reconcile/{idempotencyKey} thực hiện đối soát. Dùng khóa mới sau từ chối dứt điểm nếu đơn còn hạn. Giao dịch thử được kiểm tra bằng scripts/e2e-payment-webhook.mjs.
6. GET /orders/me, GET /orders/{id}/history và GET /payments/order/{orderId}/timeline cung cấp dữ liệu của người mua. POST /orders/{id}/cancel chỉ áp dụng khi đủ điều kiện. Tài khoản khác không được xem hoặc thay đổi đơn.

## Mã phản hồi

| Mã | Xử lý |
|---|---|
| 200, 201, 202, 204 | Đọc trạng thái nghiệp vụ. Yêu cầu khôi phục mật khẩu được tiếp nhận chung. Không đọc JSON nếu 204. |
| 400 | Kiểm tra định dạng, trường thừa, số tiền, trạng thái, tham chiếu và dữ liệu bắt buộc theo thao tác. |
| 401, 403 | Đăng nhập lại nếu hết phiên. Không lặp yêu cầu khi thiếu quyền. |
| 404 | Bản ghi không tồn tại hoặc không thuộc phạm vi người gọi. |
| 409 | Đối chiếu phiên bản, giá, lượng tồn, trạng thái đơn hoặc khóa đã dùng trước khi thử tiếp. |
| 429 | Tôn trọng Retry-After khi có và tránh gửi lặp. |
| 500, 503 | Kiểm tra readiness và đối soát theo khóa cũ trước khi lặp giao dịch có tác dụng ghi. |

## Bảo trì hợp đồng

Chạy `node apps/api/scripts/openapi.cjs` sau khi sửa controller hoặc DTO. Chạy lại với --check để so tệp, sau đó chạy `node scripts/verify-postman.mjs`. Tệp OpenAPI liệt kê 78 thao tác, 45 cấu trúc đầu vào, tuyến, tham số, header và mã thành công. Các trường có điều kiện, kiểm tra liên bảng và cấu trúc trả về theo trạng thái cần đối chiếu đặc tả và kiểm thử. Chưa dùng tệp này để sinh kiểu phản hồi cho SDK.
