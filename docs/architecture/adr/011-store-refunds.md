# ADR 011 · Hoàn toàn bộ khoản thu tại quầy

Quản trị tra cứu giao dịch theo số đơn, nhập lý do và xác nhận toàn bộ số tiền đã thu. Số tiền lấy từ giao dịch gốc sau ưu đãi. Nhân viên và khách không được phê duyệt. Giao diện yêu cầu xác nhận riêng cho từng khoản. Đợt này hỗ trợ khoản thu từ đơn đã thanh toán trước khi pha hoặc sau khi đã giao. Đơn đang pha hoặc đang chờ khách nhận cần hoàn tất xử lý tại quầy trước khi xét yêu cầu.

| Kết quả từ cổng | Xử lý tại cửa hàng |
|---|---|
| Chưa rõ hoặc đang xử lý | Lưu QUEUED. Khóa thao tác pha/giao cho đơn có yêu cầu đang mở. Worker đọc lại yêu cầu lúc khởi động và theo chu kỳ ở môi trường vận hành. |
| Từ chối | Ghi DECLINED cùng thời gian xử lý. Giao dịch bán và kho giữ kết quả đã ghi nhận. Quản trị có thể tạo yêu cầu mới với lý do và khóa mới. |
| Thành công | Một transaction ghi CONFIRMED với mã hoàn của cổng, chuyển payment sang REFUNDED và cập nhật số tiền hoàn trên đơn. Đơn chưa pha chuyển CANCELLED. Đơn đã giao giữ COMPLETED. Bút toán điểm theo sự kiện hoàn đã xác nhận. |

Cổng có khóa hoàn riêng cho từng yêu cầu và được gọi bên ngoài transaction PostgreSQL. Quote trước đây, khóa thanh toán của khách và mã giao dịch thu ban đầu được bảo toàn. Phê duyệt đang xử lý hiển thị ở lịch sử thanh toán của chủ đơn. Sổ nguyên liệu giữ lượng đã tiêu hao. Nếu cửa hàng thu hồi được hàng sử dụng lại, quản trị kiểm kê và ghi lý do riêng. Báo cáo trừ số tiền đã hoàn của khoản bán trong kỳ hoàn.

```mermaid
sequenceDiagram
  actor Q as Quản trị
  participant A as API
  participant D as PostgreSQL
  participant P as Cổng thanh toán
  Q->>A: Xác nhận giao dịch và lý do
  A->>D: Khóa đơn, giao dịch, ghi yêu cầu QUEUED
  A->>P: Hoàn số tiền đã thu với khóa riêng của yêu cầu
  alt Cổng xác nhận
    A->>D: Ghi CONFIRMED, REFUNDED và bút toán điểm
  else Chưa có kết quả
    A->>D: Lưu thời điểm kiểm tra kế tiếp
  else Cổng từ chối
    A->>D: Ghi DECLINED
  end
```
