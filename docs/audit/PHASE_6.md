# Phase 6 · Thanh toán và đối soát sandbox

**Acceptance Status: PASS.** [PR #33](https://github.com/vohuunghiaah/brewlite_v01/pull/33) tại `f7a215acda1ba138961e637f4cc69e60ea77fbb6` đạt cả bốn [job CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47669007015). Lần chạy đầu dừng ở bước mở lịch sử trong Chromium. Bài kiểm thử hiện mở đúng vé bằng mã đơn và xác minh cả phản hồi API lẫn nội dung hiển thị.

| Mục | Kết quả |
|---|---|
| Trước thay đổi | PaymentsService gọi trực tiếp mock gateway. Thiếu callback có chữ ký, sổ nhận sự kiện và lịch sử thay đổi của từng giao dịch. Trình duyệt luôn gửi kết quả mô phỏng. |
| Giải pháp | Adapter triển khai PaymentProvider. Sandbox chờ kết quả có chữ ký khi các điều khiển thử nghiệm tắt. Staging mặc định tắt cổng thanh toán. |
| Migration | PaymentEvents1796515800000 thêm payment_provider_events, payment_status_history và index tham chiếu. Migration cũ được giữ nguyên. |
| API | POST /payments/webhooks/sandbox nhận callback. GET /payments/order/:orderId/timeline cho chủ tài khoản xem các lần thử và mốc thay đổi. |
| Web | Màn hình thanh toán nêu rõ chế độ mô phỏng. Chi tiết đơn hiển thị lịch sử từng lần thử và các mốc hoàn tiền. |
| Quy tắc đồng thời | Một biên nhận cho mỗi cặp provider/eventId. Nhiều lần gửi cho cùng khoản thu cùng quy về một lần tiêu hao. Giữ nguyên khóa hoàn tiền qua các lần thử. Bản cập nhật PENDING đến chậm chỉ được ghi khi giao dịch còn PENDING. |
| Bảo mật | HMAC-SHA256 kiểm tra trên byte gốc, giới hạn thời gian 300 giây. Đối chiếu tiền, tiền tệ, phương thức và tham chiếu. Chỉ tài khoản chủ đơn đọc lịch sử. |
| Kết quả cục bộ | API 151/151, web component 80/80, web unit 14/14. Cả hai bản build thành công. Web lint đạt. API lint có tám cảnh báo spread trên class đã ghi ở phase trước. Chạy lại cả callback và bài kiểm thử dừng/khởi động lại API trên cùng bản build. |
| Mã thay đổi | Module thanh toán, provider, controller callback, API lịch sử, migration và cấu hình khởi động Nest, UI lịch sử, Docker Compose, bộ Postman và scripts/e2e-payment-webhook.mjs. |
| Giới hạn | Đây là sandbox VND. Kết nối nhà cung cấp thật, kiểm định merchant và đối soát sao kê thực cần môi trường và quyền của nhà cung cấp. Hệ thống chỉ có lịch sử chuyển đổi thanh toán kể từ migration. |
| Đối chiếu nguồn | 57 refs ASM2 khớp bản ghi Phase 0. |

Kiểm thử giao dịch sandbox qua HTTP gửi tám callback đồng thời cho cùng sự kiện thành công. DB có một biên nhận và một phiếu tiêu hao 5 ml. Khi lần đầu bị từ chối, khách thử lại với khóa mới và xem được cả hai lần thử qua Chromium. Hai lần báo thu tiền sau hạn tạo một khoản hoàn 30.000 đồng ở sổ sandbox và trả nguyên liệu. Tài khoản khác đọc lịch sử nhận 404. Chữ ký sai, timestamp ngoài cửa sổ, sai tiền và sai tiền tệ đều bị từ chối.

```mermaid
sequenceDiagram
    participant G as Cổng sandbox
    participant A as API
    participant D as PostgreSQL
    G->>A: Callback có chữ ký
    A->>A: Kiểm tra chữ ký, thời gian và nội dung
    A->>D: Đối chiếu khoản thu, khóa giao dịch và ghi biên nhận
    D-->>A: Commit
    alt Còn hạn
        A->>D: Xác nhận thu, xuất nguyên liệu, ghi lịch sử
    else Hết hạn
        A->>D: Ghi chờ hoàn
        A->>G: Hoàn tiền cùng khóa hoàn
        G-->>A: Kết quả hoàn
        A->>D: Ghi kết quả và lịch sử
    end
    A-->>G: Đã nhận
```

Hợp đồng ký, cấu hình và phục hồi nằm trong [ADR 005](../architecture/adr/005-sandbox-payments.md).
