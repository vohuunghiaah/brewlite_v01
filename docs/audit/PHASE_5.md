# Phase 5 · Đơn chờ thanh toán trong 10 phút

**Acceptance Status: PASS.** [PR #32](https://github.com/vohuunghiaah/brewlite_v01/pull/32), commit `09dc4962cc0f53b4f4bbb1595621c80d5b42bce2`. Đạt cả bốn job, gồm ca dừng và khởi động lại API trong Compose. [Kết quả CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47666941054)

| Mục | Kết quả |
|---|---|
| Mục tiêu | Khôi phục kho đúng một lần khi đơn vượt hạn, kể cả trong lúc API dừng. Khách biết lý do và có thể đặt lại. |
| Hiện trạng | Phase 2 đã có thời hạn từ PostgreSQL, reservation, worker và bồi hoàn sandbox. Thiếu lịch sử, thông báo bền vững, phép đo xử lý tồn đọng và bằng chứng dừng tiến trình thật. |
| Migration | OrderLifecycle1796515700000 tạo order_status_history, order_expiry_notices, index và trigger. Các đơn mới ghi một sự kiện cho mỗi lần đổi trạng thái. |
| API | GET /orders/:id/history, GET /account/order-notices, POST /account/order-notices/:id/read và GET /operations/orders/expiry. API đọc lại đơn và checkout trả giờ server. |
| Web | Đếm ngược độc lập với sai lệch giờ trên thiết bị. Khách nhận thông báo trong ứng dụng, đánh dấu đã đọc và có thể mở một checkout mới. |
| Quy tắc | Dưới 600 giây mới được xác nhận thu tiền. Một lần chuyển sang EXPIRED giải phóng phần giữ, ghi lý do PAYMENT_WINDOW_ELAPSED và phát một thông báo trong cùng transaction. |
| Bảo mật | JWT và điều kiện chủ sở hữu cho lịch sử và thông báo. Người thứ hai nhận 404 khi đọc lịch sử hoặc xác nhận thông báo của khách. Chỉ quản trị được xem chỉ số vận hành. |
| Kiểm thử | 148/148 API, 80/80 web component và 14/14 web unit. Hai ứng dụng build thành công. Web lint đạt. API lint ghi nhận tám cảnh báo spread trên class có sẵn. |
| PostgreSQL và Chromium | Dừng tiến trình API trong lúc giữ 12 g trên 20 g tồn. Dời hạn qua mốc 600 giây trong database thử nghiệm. Sau khi khởi động lại, còn đủ 20 g, giữ 0 g, có đúng một sự kiện hết hạn, giao dịch mới trả 409. Trình duyệt đặt giờ nhanh một ngày vẫn hiển thị đúng khoảng giữ nguyên liệu. Khách xác nhận đã đọc và lịch sử còn đủ hai sự kiện. |
| Race | Khi thanh toán giữ khóa ở giây cuối và worker gặp cùng đơn, kho ghi một lần tiêu hao. Khi worker thắng, khoản thu đến muộn đi qua quy trình refund sandbox. Hai worker chạy đồng thời giải phóng cùng reservation đúng một lần. |
| Mã thay đổi | Migration, đăng ký migration và controller trong module đơn hàng, API đọc đơn, menu, OrderHistory, CheckoutScreen, OrderExpiryNotices, kịch bản Compose/Postman và bài kiểm thử restart. |
| Giới hạn | Lịch sử trước migration chỉ có dữ liệu trạng thái hiện hành. Kênh thông báo là trong ứng dụng. Các đường webhook của nhà cung cấp thuộc Phase 6. |
| Kiểm tra nguồn | Đối chiếu 57 refs của repository ASM2 với bản ghi Phase 0, tất cả khớp. |

Bảng chuyển trạng thái và cách theo dõi worker nằm trong [ADR 004](../architecture/adr/004-order-expiry.md).

```mermaid
sequenceDiagram
    actor K as Khách hàng
    participant A as API
    participant W as Worker
    participant D as PostgreSQL
    K->>A: Tạo đơn
    A->>D: Tạo đơn, ghi hạn và giữ nguyên liệu
    D-->>A: Commit
    A-->>K: Mã đơn và hạn
    W->>D: Khóa các đơn chưa trả và quá hạn
    alt Chuyển được sang hết hạn
        D->>D: Trả nguyên liệu, ghi sự kiện và thông báo
    else Đơn đang được xử lý ở phiên khác
        D-->>W: Bỏ qua hàng đang khóa
    end
    K->>A: Đăng nhập lại
    A->>D: Đọc thông báo của tài khoản
    A-->>K: Lý do hết hạn
```
