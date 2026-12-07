# ADR 013 · Lô nguyên liệu và hạn dùng

Quản trị bật theo dõi lô khi tạo nguyên liệu hoặc khi số dư nguyên liệu hiện tại bằng 0. Nguyên liệu đã nhập theo lô tiếp tục dùng chế độ này để giữ dấu vết. Phiếu nhập ghi mã lô và ngày hết hạn. Cùng nguyên liệu và mã lô phải có cùng hạn dùng. Đếm thực tế và ghi hư hỏng thực hiện theo từng lô. Hệ thống ghi nhận được hàng đã hết hạn còn trong kho để quản trị kiểm kê xử lý.

**Quy tắc giữ lô.** Lô còn dùng được đến hết ngày ghi trên phiếu theo giờ Việt Nam. Checkout chỉ chọn lô còn hạn đến hết thời gian giữ đơn. Hệ thống dùng FEFO (first expired, first out), ưu tiên ngày hết hạn gần nhất và dùng ID lô để phá hòa. Một đơn có thể giữ từ nhiều lô. Số ly cho thực đơn, giỏ, cảnh báo thiếu và báo cáo kho dùng cùng quy tắc. Số thực tồn vẫn bao gồm phần hết hạn đang chờ xử lý.

```mermaid
erDiagram
  INGREDIENT ||--o{ INGREDIENT_LOT : "có"
  INGREDIENT_LOT o|--o{ INGREDIENT_MOVEMENT : "ghi phiếu"
  ORDER_INGREDIENT_RESERVATION ||--o{ ORDER_LOT_ALLOCATION : "phân bổ"
  INGREDIENT_LOT ||--o{ ORDER_LOT_ALLOCATION : "giữ nguyên liệu"
```

Transaction giữ nguyên liệu khóa dòng nguyên liệu trước. Phân bổ lô khóa theo thứ tự hạn dùng và ID. Nếu không phân bổ đủ, cả đơn rollback. Thanh toán chuyển phần đã giữ sang tiêu hao. Hủy hoặc hết hạn chỉ trả phần đã giữ. Lịch sử xuất dùng theo đơn liệt kê các lô và số lượng đã dùng. Hết hạn không tự tạo một phiếu hủy hàng thực tế.

Khi nâng cấp, nguyên liệu đang có dữ liệu dùng phương thức hiện hành đến khi có kiểm kê và thông tin lô. Quản trị nhập định mức và tồn đầu kỳ thực tế cho 15 món. Migration không tự gán hạn dùng hoặc tạo lô cho số tồn cũ.
