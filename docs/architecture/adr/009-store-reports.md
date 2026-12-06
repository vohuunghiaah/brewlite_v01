# ADR 009 · Đối chiếu báo cáo cửa hàng

Quản trị chọn hai ngày theo giờ Việt Nam. Ngày đầu và ngày cuối đều thuộc kỳ. API lấy một snapshot PostgreSQL cho số liệu ngày, toàn kỳ, món bán chạy và tồn hiện tại. Phản hồi có thời điểm đọc kho và múi giờ. Chỉ tài khoản quản trị đọc được báo cáo.

| Chỉ tiêu | Cách ghi nhận |
|---|---|
| Tiền đã thu | Ghi một lần khi hệ thống xác nhận thu thành công hoặc khi bắt đầu bồi hoàn khoản đã thu. |
| Tiền đã hoàn | Ghi vào ngày có sự kiện hoàn thành hoàn tiền. |
| Doanh thu thuần | Số thu sau ưu đãi của giao dịch bán thành công. Khoản hoàn của giao dịch đã ghi bán làm giảm doanh thu trong kỳ hoàn. Tiền thu nhầm trên đơn hết hạn chỉ đi qua hai cột dòng tiền. |
| Giá vốn | Cộng định lượng nguyên liệu nhân số phần và đơn giá vốn đã lưu khi khách đặt, gồm cả topping. Làm tròn giá vốn từng đơn đến hai chữ số thập phân. |
| Lợi nhuận gộp | Doanh thu thuần trừ giá vốn theo công thức của những đơn bán thành công trong kỳ. Chi phí vận hành nằm ngoài chỉ tiêu này. |
| Món bán chạy | Xếp theo số phần đã bán lúc giao dịch thành công, lấy mười món cao nhất. Tên lấy từ dòng đơn. |
| Tồn kho | Số thực tế, số đã giữ và số khả dụng theo đơn vị cơ sở tại thời điểm chạy báo cáo. |

Dòng món cũ thiếu snapshot khiến giá vốn và lợi nhuận gộp của kỳ hiển thị “Thiếu giá vốn”. Hệ thống vẫn trả doanh thu đối chiếu được và số dòng thiếu. Giao dịch cũ thiếu thời điểm thu tin cậy được đếm riêng cho toàn hệ thống. Báo cáo lấy tối đa 366 ngày mỗi lần. Kỳ trống trả tổng bằng 0 và danh sách ngày trống.

```mermaid
flowchart LR
    P[Chuyển trạng thái thanh toán] --> H[Nhật ký giao dịch]
    H --> C[Thu, hoàn và bán theo ngày]
    O[Dòng đơn và snapshot công thức] --> G[Giá vốn từng đơn]
    C --> R[Báo cáo theo kỳ]
    G --> R
    I[Số dư và giữ chỗ hiện tại] --> R
    R --> A[Quản trị tại /store]
```
