# Phase 4 · Tạo đơn chống lặp

**Acceptance Status: PASS.** [PR #31](https://github.com/vohuunghiaah/brewlite_v01/pull/31), commit `dfbca5c2e53bf63828101959ac6826290ab4a94c`. Cả bốn job đã đạt, gồm kiểm tra Compose/Chromium/PostgreSQL và quét secrets. [GitHub Actions](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47665969951)

| Hạng mục | Phạm vi |
|---|---|
| Hiện trạng trước thay đổi | Payment có khóa riêng. Gửi lại POST /orders sau khi server commit có thể tạo đơn và giữ thêm nguyên liệu. |
| Migration | OrderCheckouts tạo checkout_sessions và order_checkout_keys. Mỗi khóa thuộc một tài khoản. Session và kết quả được commit cùng đơn và reservation. |
| API | POST /orders yêu cầu header Idempotency-Key UUID v4. GET /orders/checkouts/:key trả trạng thái và các dòng thuộc đơn của tài khoản đang đăng nhập. |
| Client | Trong mỗi tab, lưu khóa, ID phiên và dấu vân tay theo tài khoản. Sau khi mất phản hồi, tải lại trang để khôi phục đơn. Postman dùng biến checkoutKey, cần cấp khóa mới cho lần mua mới. |
| Quy tắc | Trả lại kết quả lần tạo ban đầu cho cùng khóa và nội dung. Khác nội dung trả 409. Việc đọc trạng thái hiện tại là API riêng. Lần mua mới có chủ đích dùng một phiên mới. |
| Kiểm thử | scripts/e2e-checkout-intent.mjs kiểm tra 100 request thật, tranh chấp tài nguyên, hai chủ tài khoản, giới hạn đơn, rollback và khôi phục phản hồi qua Chromium. |
| Bảo mật | JWT xác định chủ. Đọc khóa của tài khoản khác trả 404. Giới hạn ban đầu là 3 đơn mới chưa thanh toán còn hiệu lực và 20 khóa được chấp nhận/phút/tài khoản. |
| Mã và tài liệu | Migration, OrdersController/OrdersService, order-checkout, checkout-intent, trang menu, Postman, scripts và [ADR 003](../architecture/adr/003-checkout-idempotency.md). |
| Giới hạn | Ngưỡng giới hạn cần đối chiếu với lưu lượng thực. Khóa và kết quả có vòng đời cùng lịch sử đơn. |

```mermaid
sequenceDiagram
  actor K as Khách hàng
  participant A as API
  participant D as PostgreSQL
  K->>A: Đặt hàng với khóa
  A->>D: Khóa tài khoản và tra lần đặt hàng
  alt Đã ghi cùng nội dung
    D-->>A: Phản hồi ban đầu
  else Lần đầu
    A->>D: Tạo đơn, ghi kết quả và giữ nguyên liệu
    D-->>A: Commit
  end
  A-->>K: Mã đơn
  K->>A: Tra khóa sau khi mất phản hồi
  A-->>K: Mã đơn và trạng thái hiện tại
```

Kiểm tra cục bộ trên PostgreSQL và Chromium đã đạt 100/100 yêu cầu đồng thời, một orderId và một lượng giữ kho. Tải lại sau khi cố ý ngắt phản hồi 201 đã lấy lại đúng đơn. API đạt 146/146, web component 80/80 và web unit 14/14. Cả hai ứng dụng build thành công. Web lint đạt, API lint báo cảnh báo spread trên class. Cả 57 refs của nguồn ASM2 khớp lần ghi đầu.
