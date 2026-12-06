# ADR 017 · Tra cứu đơn hàng và nhật ký vận hành

Quản trị có thể tìm đơn qua ID, mã đơn hoặc tên khách, lọc trạng thái, mở chi tiết và xem lịch sử. Dữ liệu đơn gồm giá và các lựa chọn đã chốt, số tiền giảm và hoàn. Các bước pha chế tiếp tục qua hàng đợi, hoàn tiền qua giao dịch.

Cùng một hàm giao dịch xử lý hủy cho khách và quản trị. Khi khách yêu cầu hủy, máy chủ xác nhận chủ sở hữu. Khi quản trị hủy, máy chủ kiểm tra lại vai trò, yêu cầu lý do và ghi người thao tác. Sau khi khóa dòng đơn, hệ thống kiểm tra thanh toán đang xử lý hoặc đã thành công rồi mới chuyển trạng thái. Một lần chuyển trạng thái giải phóng phần nguyên liệu đã giữ. Đơn hết thời hạn chuyển sang EXPIRED theo đồng hồ máy chủ.

Nhật ký tổng hợp từ các bảng sự kiện và sổ giao dịch bằng view PostgreSQL. Phân trang theo bộ ba thời điểm ở độ chính xác microsecond, nguồn sự kiện và khóa nguồn. Hai nghiệp vụ xảy ra cùng lúc vẫn có thứ tự ổn định. Lọc theo phạm vi nghiệp vụ, người thao tác hoặc số đơn. Nguồn không ghi người dùng được hiển thị là hệ thống. Trang chi tiết đơn chỉ hiển thị các sự kiện lưu được từ khi mỗi nguồn bắt đầu ghi.

```mermaid
sequenceDiagram
    actor A as Quản trị
    participant H as Lịch sử cửa hàng
    participant O as Đơn và thanh toán
    participant K as Kho nguyên liệu
    A->>H: Chọn đơn chưa thu và nhập lý do hủy
    H->>O: Khóa đơn, kiểm tra người thực hiện và thanh toán
    alt Có thể hủy
        O->>K: Giải phóng phần giữ
        O->>O: Ghi trạng thái, người thực hiện và lý do
        H-->>A: Đơn đã hủy
    else Đã thu hoặc đang thu
        H-->>A: 409, giữ trạng thái hiện tại
    end
```
