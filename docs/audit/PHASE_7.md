# Phase 7 · Nghiệp vụ tại cửa hàng

**Acceptance Status: PARTIAL.** Đã triển khai luồng nhân viên và bàn giao. Đã bổ sung hồ sơ liên hệ, hủy đơn chưa thu tiền và khôi phục mật khẩu. Danh mục, khuyến mãi, điểm thành viên và báo cáo quản trị còn công việc riêng.

[PR #34](https://github.com/vohuunghiaah/brewlite_v01/pull/34) tại `c77aa1d680f8847557dd13a22881b7ffc2952814` đã đạt cả bốn [job CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47669377371), gồm kiểm thử bàn giao trên Chromium.

## Hàng đợi pha chế và quyền nhân viên

| Hạng mục | Kết quả |
|---|---|
| Trước thay đổi | Database có vai trò STAFF. Thiếu màn hình tại quầy, hành động nhận đơn, kiểm tra mã khi giao và nhật ký nhân viên. |
| Giao diện | /store dành cho nhân viên và quản trị. Có hàng đợi phân trang, nhận đơn, pha chế, ghi sự cố, cảnh báo nguyên liệu và xác nhận giao. Vé khách cập nhật tiến độ và mã nhận. |
| Migration | StoreOperations1796515900000 thêm mã nhận riêng và các bảng store_order_actions, account_role_history. Đơn đang phục vụ lúc nâng cấp được cấp mã nhận. |
| API | /store/queue, /store/stock-alerts, /store/orders/:id/actions và /store/accounts/role. API chi tiết đơn trả mã nhận riêng cho chủ đơn còn đang phục vụ. |
| Quy tắc | Đơn phải có khoản thu SUCCESS. Bước nhận là sự kiện vận hành riêng. Dùng khóa hàng đơn và khóa duy nhất cho các bước. Giao thành công đòi hỏi mã nhận do khách xuất trình. |
| Bảo mật | Hàng đợi không tiết lộ mã nhận, số điện thoại hay giá vốn. Khách bị chặn khỏi hàng đợi. Nhân viên bị chặn đổi quyền. Việc thu hồi vai trò có hiệu lực với JWT đang dùng. |
| Kiểm thử trên dữ liệu tổng hợp | Hai nhân viên cùng nhận một đơn chỉ một lần thành công. Chromium ở khung tablet kiểm tra sự cố, nhận pha, pha xong, từ chối mã sai, giao bằng mã đúng và lấy đơn khỏi hàng đợi. Vé khách hiển thị mã, báo sẵn sàng, sau đó xác nhận hoàn tất. PostgreSQL có đủ sáu sự kiện, gồm lần đối chiếu sai. |
| Hồi quy | API 151/151, web component 80/80, web unit 14/14. Hai ứng dụng build thành công. Web lint đạt và API lint còn tám cảnh báo đã ghi tại Phase 6. Kiểm thử callback thanh toán sandbox cũng đã chạy cùng luồng mới. |
| Mã thay đổi | Module đơn hàng và migration, trang /store, vé khách, trang menu, Postman, kịch bản Compose và scripts/e2e-store-queue.mjs. |
| Giới hạn | Hàng đợi dùng cho một cửa hàng. Cổng thanh toán hiện tại là sandbox. Việc cấp quyền quản trị đầu tiên thuộc quy trình vận hành môi trường. |
| ASM2 | Đối chiếu đủ 57 refs nguồn với Phase 0. |

Quyền, bảng chuyển bước và UML nằm trong [ADR 006](../architecture/adr/006-store-queue.md).

## Hồ sơ, hủy đơn và khôi phục mật khẩu

| Hạng mục | Kết quả |
|---|---|
| Hiện trạng | Khách đã có đăng ký, đăng nhập và lịch sử mua. Thiếu API sửa liên hệ, hủy đơn và khôi phục mật khẩu. |
| API và UI | GET/PUT /account/profile, POST /orders/:id/cancel, POST /auth/forgot-password và /auth/reset-password. Khách thao tác từ Tài khoản, Lịch sử hoặc liên kết Quên mật khẩu trên màn hình đăng nhập. |
| Migration | CustomerAccount1796516000000 bổ sung revision hồ sơ, phiên bản phiên đăng nhập, hàng đợi email, giới hạn gửi và nhật ký hủy đơn. |
| Quy tắc | Khách xác nhận trước khi hủy. API kiểm tra chủ đơn và trạng thái giao dịch dưới khóa, giải phóng reservation một lần. Khi đang đối soát, hủy bị từ chối. Hồ sơ cập nhật theo revision. |
| Bảo mật | Email tồn tại và chưa đăng ký đều trả 202 khi dịch vụ sẵn sàng. Liên kết một lần có hạn 20 phút. Đổi mật khẩu vô hiệu toàn bộ JWT cũ của đúng tài khoản. |
| Kiểm thử | Chromium lưu hồ sơ, xác nhận hủy và đặt lại mật khẩu qua email nhận bằng SMTP thật ở Mailpit cục bộ. Ca liên kết hết hạn trả 400. Hai lần dùng đồng thời chỉ một lần đạt 204. Đơn hủy trả 5 g về kho một lần. Khách khác bị từ chối. |
| Hồi quy cục bộ | API 151/151, web component 80/80, web unit 14/14. Hai ứng dụng build thành công. Web lint đạt. API lint có tám cảnh báo spread class đã ghi. npm audit cho dependencies runtime của API báo 0 cảnh báo. |
| Phạm vi tệp | Module customer, auth và user, database/migration, trang password, menu, AuthModal, CustomerProfile, OrderHistory, Compose, Postman và scripts/e2e-customer-account.mjs. |
| Vận hành | Staging cần SMTP riêng, địa chỉ người gửi, khóa ký và URL public của v01. Kiểm thử chỉ dùng hộp thư cục bộ và tài khoản tổng hợp. |

Quy tắc thử lại và tiến trình thu hồi phiên nằm trong [ADR 007](../architecture/adr/007-customer-account.md).
