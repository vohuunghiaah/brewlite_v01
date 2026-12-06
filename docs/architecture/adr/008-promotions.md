# ADR 008 · Báo giá và giữ lượt khuyến mãi

Quản trị tạo mã phần trăm với điều kiện giá trị giỏ tối thiểu, thời gian bắt đầu và kết thúc, tổng lượt và lượt mỗi khách. Mỗi đơn dùng một mã. Điều khoản đã tạo được giữ nguyên để tra cứu, quản trị có thể dừng mã và phát hành mã mới. Hệ thống ghi người tạo, người dừng và thời gian tương ứng. Danh mục khởi tạo không có chiến dịch mẫu.

API báo giá tính cả giá hiện tại, size, topping và số lượng trong giỏ đã lưu. Khi giỏ cần xác nhận giá mới hoặc không đủ nguyên liệu, API trả lý do cho khách. Khoản giảm làm tròn xuống đến đồng. Thanh toán dùng số tiền sau giảm. Snapshot trên đơn lưu mã, số tiền giảm và số tiền phải thu. Tổng trước giảm bằng tổng các dòng món.

```mermaid
sequenceDiagram
    participant K as Khách
    participant A as API
    participant D as PostgreSQL
    K->>A: Áp dụng mã vào phiên bản giỏ
    A->>D: Đọc giỏ, điều khoản và lượt còn lại
    A-->>K: Tổng trước giảm, khoản giảm, tổng phải thu
    K->>A: Đặt đơn với khóa thử lại, mã và tổng đã xem
    A->>D: Khóa giỏ và dòng chiến dịch, kiểm tra lại điều kiện
    alt Còn lượt và giá khớp
        A->>D: Lưu đơn, khoản giảm và giữ nguyên liệu trong một transaction
        A-->>K: Đơn chờ thanh toán
    else Hết lượt hoặc giỏ thay đổi
        A-->>K: Yêu cầu kiểm tra lại giỏ hoặc mã
    end
```

Đơn đang chờ giữ lượt. Đơn đã thanh toán tiếp tục tính vào hạn mức. Khi trạng thái chuyển sang CANCELLED hoặc EXPIRED, lượt được giải phóng trong cùng giao dịch thay đổi trạng thái. Chỉ mục theo chiến dịch và khách giúp tính lượt trên đơn hiện hành. Tiến trình hết hạn có thể khiến một lượt còn bị giữ tới lần quét tiếp theo. Việc dừng mã chỉ ảnh hưởng lần đặt mới. Cơ chế thanh toán, trả tiền bồi hoàn và thử lại tiếp tục dùng tổng đã lưu trên đơn.
