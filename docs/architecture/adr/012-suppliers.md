# ADR 012 · Nhà cung cấp trên phiếu nhập

Quản trị tạo nhà cung cấp với mã duy nhất, tên và thông tin liên hệ. Mã là định danh ổn định. Mỗi lần cập nhật tên, liên hệ hoặc trạng thái đều kiểm tra phiên bản và ghi lại người sửa, thời điểm, dữ liệu cũ và dữ liệu mới.

Phiếu nhập cho phép gắn nhà cung cấp đang hoạt động và số chứng từ giao hàng. Phiếu cũ và kiểm kê ban đầu tiếp tục dùng được khi chưa có nhà cung cấp. Số chứng từ chỉ có ý nghĩa cùng với nhà cung cấp. Các dòng nhập khác nguyên liệu có thể cùng thuộc một chứng từ.

```mermaid
erDiagram
    SUPPLIER ||--o{ SUPPLIER_CHANGE : "có lịch sử"
    SUPPLIER o|--o{ INGREDIENT_MOVEMENT : "giao hàng"
    INGREDIENT ||--o{ INGREDIENT_MOVEMENT : "được ghi sổ"
```

Khi ghi nhận nhập kho, hệ thống khóa nguyên liệu, kiểm tra yêu cầu đã ghi hay chưa, rồi khóa chia sẻ nhà cung cấp. Số dư, giá vốn, tên nhà cung cấp tại thời điểm nhận và chứng từ được lưu trong cùng transaction. Gửi lại phiếu sau khi đổi tên hoặc ngừng giao trả đúng phiếu gốc. Dùng lại ID với chứng từ hoặc nhà cung cấp khác trả xung đột. Danh mục khởi tạo trống để quản trị nhập dữ liệu thật.
