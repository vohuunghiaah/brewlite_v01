# ADR 016 · Phụ thu size và topping

BrewLite lưu các lựa chọn trên thực đơn trong PostgreSQL. Ba mã size S, M, L tiếp tục dùng được với công thức và đơn cũ. Quản trị có thể đổi nhãn, giá và trạng thái bán của từng size. Topping dùng tên cố định để liên kết với các phiên bản công thức. Khi thay tên, quản trị tạo topping mới, nhập công thức và ngừng bán topping cũ. Hệ thống cho phép tối đa năm topping trên một ly.

Giỏ tài khoản lưu giá gốc và tổng phụ thu đã xác nhận. Khi đọc lại, máy chủ tính lại cả hai. Việc cập nhật giá hoặc ngừng bán và việc tạo đơn dùng khóa PostgreSQL chung để chốt đơn theo một bảng giá nhất quán. Khi có chênh lệch, checkout trả 409 và khách có thể xác nhận giá mới trong giỏ. Một đơn đã tạo giữ đơn giá tại thời điểm đặt đến khi thu tiền hoặc hoàn tiền.

```mermaid
sequenceDiagram
  actor A as Quản trị
  actor K as Khách
  participant S as API
  participant D as PostgreSQL
  K->>S: Lưu giỏ và phụ thu hiện hành
  A->>S: Cập nhật giá tùy chọn kèm phiên bản
  S->>D: Ghi giá, phiên bản mới và người sửa
  K->>S: Đặt đơn từ giỏ đã lưu
  S-->>K: 409 nếu giá hiện hành khác giá đã lưu
  K->>S: Xác nhận giá mới và đặt lại
  S->>D: Kiểm tra công thức, giữ kho, chốt đơn giá
```

Khi tắt size, khả năng pha của size đó không đóng góp vào số ly trên thực đơn. Topping mới xuất hiện trong phần quản trị công thức ngay khi được tạo. Chỉ có thể đặt cùng món khi đủ công thức, nguyên liệu và cả hai lựa chọn đang mở bán.
