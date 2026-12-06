# ADR 006 · Nhận đơn, pha chế và bàn giao

Hàng đợi tại /store chỉ nhận đơn đã có khoản thanh toán SUCCESS. Thứ tự là ID đơn tăng dần, 50 đơn mỗi trang. Nhân viên và quản trị xem món, size, topping, ghi chú và vị trí nhận. Cảnh báo nguyên liệu chỉ cung cấp lượng khả dụng, đơn vị và ngưỡng cảnh báo.

Nhận đơn là một sự kiện vận hành của đơn PAID. Sau khi nhận, nhân viên có thể bắt đầu pha, chuyển đơn từ PREPARING sang READY và xác nhận giao để chuyển sang COMPLETED. Hai thiết bị có thể cùng mở hàng đợi. API khóa hàng đơn, kiểm tra bước và ghi hành động, người thao tác, thời điểm, mã yêu cầu trong cùng transaction. Mỗi bước thực hiện thành công tối đa một lần. Ghi nhận sự cố được phép khi đơn còn ở hàng đợi.

Số vé hiển thị dùng để tìm đơn. Mã nhận riêng gồm 10 ký tự hex ngẫu nhiên được cấp khi thanh toán, kể cả cho những đơn đang xử lý tại thời điểm migration. Vé của chủ đơn hiển thị mã nhận. API hàng đợi không trả mã cho nhân viên. Khi bàn giao, nhân viên đối chiếu mã khách xuất trình. Mỗi đơn chấp nhận tối đa năm lần nhập sai trong một phút. Nhật ký giữ kết quả đối chiếu, không ghi mã khách nhập. Khách có thể theo dõi tiến độ trên vé đang mở. Khi hoàn tất, mã ngừng hiển thị.

Quản trị đổi vai trò của tài khoản đã đăng ký qua email và xác nhận lại trên giao diện. Mỗi lần đổi có nhật ký trước/sau, tài khoản thực hiện và thời điểm. Đổi vai trò kiểm tra lại tài khoản quản trị trong transaction. API xác thực đọc quyền hiện hành từ PostgreSQL cho từng request. Tài khoản vừa bị hạ quyền mất quyền vận hành ngay cả khi JWT cũ còn hạn. Giao diện của nhân viên mới hiện liên kết sau khi đăng nhập lại.

| API | Quyền | Kết quả |
|---|---|---|
| GET /store/queue?after=0 | Nhân viên, quản trị | Danh sách đơn, bước đang xử lý và mốc trang sau |
| GET /store/stock-alerts | Nhân viên, quản trị | Nguyên liệu đang chạm ngưỡng |
| POST /store/orders/:id/actions | Nhân viên, quản trị | ACCEPT, START, READY, HANDOVER hoặc INCIDENT, kèm requestId |
| POST /store/accounts/role | Quản trị | Đổi vai trò theo email, bảo vệ việc tự hạ quyền |
| GET /orders/:id | Chủ đơn | Trạng thái và mã nhận còn hiệu lực |

```mermaid
stateDiagram-v2
    [*] --> ChoNhan: Thanh toán thành công
    ChoNhan --> DaNhan: Nhân viên nhận đơn
    DaNhan --> DangPha: Bắt đầu pha
    DangPha --> ChoGiao: Pha xong
    ChoGiao --> ChoGiao: Mã nhận không khớp
    ChoGiao --> DaGiao: Mã nhận hợp lệ
    DaGiao --> [*]
```
