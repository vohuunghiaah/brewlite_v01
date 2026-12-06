# ADR 014 · Nhóm món, giá bán và lịch sử chỉnh sửa

Quản trị nhập giá cơ bản theo đồng nguyên và chọn nhóm cho từng món tại mục **Thực đơn và giá bán** trong trang cửa hàng. Cờ cho phép đặt kết hợp với công thức và tồn nguyên liệu. Khi chưa có công thức, số ly cho phép bán bằng 0.

PostgreSQL lưu nhóm theo ID. Tên nhóm duy nhất sau khi chuẩn hóa Unicode và đối chiếu chữ hoa, chữ thường tiếng Việt. Chỉ được ẩn nhóm sau khi chuyển hết món sang nhóm khác. Các món kế thừa ngoài 15 món mẫu được giữ nguyên để quản trị phân nhóm. Khách xem danh mục qua `GET /products`. Khi đổi giá, giỏ đọc giá hiện tại và cảnh báo chênh lệch với giá đã lưu. Đơn đã tạo giữ nguyên đơn giá chốt lúc đặt.

Mỗi lần sửa qua giao diện phải khớp phiên bản quản trị đang xem. Ghi tên, giá, trạng thái và sự kiện lịch sử trong cùng giao dịch. API kiểm tra quyền ADMIN bên trong giao dịch. Các thao tác qua công cụ máy chủ để trống người dùng trên lịch sử. Trang quản trị đọc 100 sự kiện gần nhất.

```mermaid
erDiagram
    PRODUCT_CATEGORIES ||--o{ PRODUCTS : "phân nhóm"
    PRODUCT_CATEGORIES ||--o{ CATALOG_SEED_MAP : "nhóm khởi tạo"
    PRODUCTS o|--o| CATALOG_SEED_MAP : "giữ ID khi đổi tên"
    USERS o|--o{ CATALOG_CHANGES : "thực hiện"
    PRODUCTS ||--o{ ORDER_ITEMS : "chốt giá vào đơn"
```

Dữ liệu mẫu dùng khóa nguồn cố định và ghi nhớ việc đã khởi tạo. Chạy lại seed sau khi đổi tên hoặc ngừng dùng món sẽ giữ các quyết định của quản trị. Môi trường vận hành vẫn cần quản trị nhập công thức và kiểm kê.
