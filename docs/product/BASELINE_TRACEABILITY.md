# Đối chiếu yêu cầu với bản chạy sau Phase 0

Các UC lịch sử và ký hiệu FR/NFR tra tại [RTM ASM2](../history/asm2/docs/traceability-matrix.md). Bảng dưới đối chiếu các thay đổi phạm vi với [backlog sản phẩm](PRODUCT_BACKLOG.md). Mốc triển khai được kiểm tra là `92cf2a9`.

| Nghiệp vụ và actor | Bằng chứng DB → API → UI → test | Đánh giá và hành động |
|---|---|---|
| Xác thực, guest/customer | users.email unique, passwordHash select:false; AuthController register/login/me, JwtStrategy đọc lại user; AuthModal; auth.e2e.spec.ts | Có xác thực và chủ sở hữu. Thiếu role trong users, recovery token, sửa hồ sơ và thu hồi phiên. IAM-01, SEC-01, CUS-01. |
| Thực đơn và tùy biến, khách | products, order_items.size/toppings/note; ProductsController; MenuScreen/ProductModal; products.e2e.spec.ts và menu-page.test.tsx | Giá size/topping được tính lại ở server; phân loại hiển thị suy từ mô tả. Chưa có dữ liệu chuẩn cho variant/topping, category, recipe. RCP-01, ADM-01. |
| Kho và khả năng pha, quản trị | products.stock/version, POST/PATCH /products, guard khóa chung, ProductsService; tests/products-security.spec và payments.postgres.integration.spec | Cập nhật tồn trực tiếp, thiếu ledger, đơn vị và nguyên liệu chung. Kiểm tra version ở thanh toán, chưa giữ chỗ lúc đặt. INV-01/02, RCP-01. |
| Giỏ, khách | Không có bảng cart; session-cart.ts đọc sessionStorage; CartDrawer, menu-modal-flow và review-fixes | Giỏ theo tab, không có API khôi phục theo người dùng; chưa phân biệt sửa dòng sau checkout. CART-01. |
| Tạo đơn, khách | orders, order_items; OrdersService.create trong transaction, POST /orders; menu/page.tsx; orders.e2e.spec và browser | Chụp giá và tên, chưa chụp công thức. Mất phản hồi rồi POST lại tạo thêm đơn; không có claim unique cho checkout. ORD-01/02. |
| Hết hạn và giữ chỗ, hệ thống | orders chỉ có createdAt/status; không có reservation hoặc index expiresAt. Worker hiện tại xử lý payment. | Thiếu cơ chế xử lý đơn khi khách đóng trình duyệt. Thiết kế clock, lock order → ingredient, ghi history và compensation. RES-01. |
| Thanh toán và refund, khách và cổng | payments.idempotencyKey unique + payloadHash; PaymentsService, MockPaymentGateway, PaymentsRecoveryWorker; CheckoutScreen, OrderHistory; PostgreSQL concurrency tests | Có khóa, replay, đối soát và bồi hoàn của gateway mô phỏng. Thiếu provider event, signature, phân xử hết hạn, vận hành refund thủ công. PAY-01/02. |
| Pha chế và bàn giao, nhân viên | State machine có tên trạng thái. Route PATCH của v01 lịch sử có JWT nhưng không có kiểm tra vai trò. Không có giao diện nhân viên ở apps/web. | Bổ sung RBAC, lịch sử trạng thái và audit; kiểm tra điều kiện chuyển tại DB. Chỉ bàn giao một lần với mã hợp lệ. STAFF-01. |
| Ưu đãi, tích điểm và báo cáo | Hệ thống hiện hành trả điểm theo đơn từ GET /orders/me. AccountScreen hiển thị điểm; test tài khoản. CartDrawer thông báo ưu đãi chưa khả dụng. | Chưa có promotion, loyalty ledger, bút toán điều chỉnh và báo cáo giá vốn. Không đưa discount do client tính vào thu tiền. PROMO-01, LOY-01, BI-01. |
| Hạ tầng và chất lượng | Caddy, Compose, health 503 khi mất DB, quality.yml và test-compose.mjs | CI có rebuild, browser và verify volume. Cần chứng minh backup/restore, rollback, số liệu tải, giám sát, staging độc lập. OPS-01, PERF-01, QA-01. |

## Quy tắc giải quyết xung đột

- Quyền đổi trạng thái đơn của nhân viên phải do backend kiểm tra. Không cấp quyền bằng cách cho phép người đăng ký tự chọn role.
- Khóa thanh toán và khóa checkout là hai nghiệp vụ khác nhau. Fingerprint gắn với ID tài khoản, input đã chuẩn hóa và operation.
- Ưu tiên bằng chứng provider khi đối soát khoản tiền đã thu. Nếu reservation đã hết hiệu lực và không thể giao, tạo refund có thể retry. Trạng thái giao món và trạng thái tiền có lịch sử riêng.
- Tồn cũ theo ly không đủ thông tin để suy ra nguyên liệu thực. Khoản tồn đầu và công thức thực tế được nhập qua quy trình kiểm kê/công bố có audit trước khi cho bán.
