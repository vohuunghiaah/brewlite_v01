# Phase 7 · Nghiệp vụ tại cửa hàng

**Acceptance Status: PARTIAL.** Đã triển khai luồng nhân viên và bàn giao. Các phần tài khoản, danh mục, khuyến mãi, điểm thành viên và báo cáo quản trị còn công việc riêng.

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
