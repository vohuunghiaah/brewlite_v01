# Báo cáo và giám sát

[Sơ đồ](reports.svg) · [Nguồn](reports.puml) · [Mục lục](../README.md)

## T1 · Đối chiếu doanh thu

Quản trị chọn ngày. Xem doanh thu cùng giá vốn và lợi nhuận gộp.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Chọn kỳ báo cáo |
| Điều kiện trước | Có quyền quản trị |
| Kết quả | Xem doanh thu cùng giá vốn và lợi nhuận gộp |
| Luồng chính | 1. Quản trị chọn ngày<br>2. Máy chủ tổng hợp khoản thu và hoàn<br>3. Xem doanh thu cùng giá vốn và lợi nhuận gộp |
| Thay thế | Cảnh báo nếu thiếu giá vốn lịch sử |
| Ngoại lệ | Khoảng ngày sai bị từ chối |
| Quy tắc | Ngày tính theo giờ Việt Nam |
| Yêu cầu | BI-01 |
| API | `GET /store/reports` |
| Kiểm thử | [e2e-store-reports.mjs](../../../scripts/e2e-store-reports.mjs) |

## T2 · Xem món bán chạy và tồn

Quản trị mở báo cáo. Hiển thị món bán chạy và tồn hiện tại.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Kiểm tra nhu cầu nhập |
| Điều kiện trước | Có quyền quản trị |
| Kết quả | Hiển thị món bán chạy và tồn hiện tại |
| Luồng chính | 1. Quản trị mở báo cáo<br>2. Máy chủ tổng hợp lượng bán và đọc số dư<br>3. Hiển thị món bán chạy và tồn hiện tại |
| Thay thế | Kỳ chưa bán thì không có xếp hạng |
| Ngoại lệ | Sai quyền không được xem giá vốn |
| Quy tắc | Tồn là số dư lúc truy vấn |
| Yêu cầu | BI-01 |
| API | `GET /store/reports` |
| Kiểm thử | [e2e-store-reports.mjs](../../../scripts/e2e-store-reports.mjs) |

## T3 · Theo dõi đơn quá hạn

Quản trị truy vấn số đơn đến hạn. Trả số đơn còn chờ và lần hết hạn gần nhất.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Kiểm tra tiến độ xử lý |
| Điều kiện trước | Có quyền quản trị |
| Kết quả | Trả số đơn còn chờ và lần hết hạn gần nhất |
| Luồng chính | 1. Quản trị truy vấn số đơn đến hạn<br>2. Máy chủ tính độ trễ<br>3. Trả số đơn còn chờ và lần hết hạn gần nhất |
| Thay thế | Không tồn đọng thì độ trễ bằng không |
| Ngoại lệ | Khách bị từ chối 403 |
| Quy tắc | Thao tác chỉ đọc không chạy tác vụ hết hạn |
| Yêu cầu | RES-01 |
| API | `GET /operations/orders/expiry` |
| Kiểm thử | [e2e-order-expiry.mjs](../../../scripts/e2e-order-expiry.mjs) |
