# Kho nguyên liệu

[Sơ đồ](inventory.svg) · [Nguồn](inventory.puml) · [Mục lục](../README.md)

## I1 · Khai báo nguyên liệu

Quản trị đặt tên và đơn vị. Nguyên liệu xuất hiện trong kho.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Thêm nguyên liệu mới |
| Điều kiện trước | Có quyền quản trị |
| Kết quả | Nguyên liệu xuất hiện trong kho |
| Luồng chính | 1. Quản trị đặt tên và đơn vị<br>2. Khai báo ngưỡng cảnh báo<br>3. Nguyên liệu xuất hiện trong kho |
| Thay thế | Sửa ngưỡng hoặc ngừng sử dụng |
| Ngoại lệ | Đơn vị không hợp lệ bị từ chối |
| Quy tắc | Đơn vị cơ sở cố định |
| Yêu cầu | INV-01 |
| API | `POST /inventory/ingredients` · `PATCH /inventory/ingredients/:id` |
| Kiểm thử | [e2e-inventory.mjs](../../../scripts/e2e-inventory.mjs) |

## I2 · Nhập kho

Quản trị nhập lượng và tổng tiền. Ghi phiếu và tăng tồn.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Nhận hàng |
| Điều kiện trước | Có nguyên liệu tương ứng |
| Kết quả | Ghi phiếu và tăng tồn |
| Luồng chính | 1. Quản trị nhập lượng và tổng tiền<br>2. Máy chủ quy đổi và tính bình quân<br>3. Ghi phiếu và tăng tồn |
| Thay thế | Gắn nhà cung cấp cùng chứng từ khi có |
| Ngoại lệ | Lượng không hợp lệ không tạo phiếu |
| Quy tắc | Đơn vị cái phải nguyên |
| Yêu cầu | INV-01 |
| API | `POST /inventory/ingredients/:id/movements` |
| Kiểm thử | [e2e-suppliers.mjs](../../../scripts/e2e-suppliers.mjs) · [e2e-perishable-lots.mjs](../../../scripts/e2e-perishable-lots.mjs) |

## I3 · Điều chỉnh và kiểm kê

Quản trị chọn loại và ghi lý do. Ghi số dư mới cùng lịch sử.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Xuất dùng hoặc kiểm đếm |
| Điều kiện trước | Có số dư hiện hành |
| Kết quả | Ghi số dư mới cùng lịch sử |
| Luồng chính | 1. Quản trị chọn loại và ghi lý do<br>2. Máy chủ tính chênh lệch<br>3. Ghi số dư mới cùng lịch sử |
| Thay thế | Hư hỏng ghi phiếu giảm riêng |
| Ngoại lệ | Từ chối nếu còn ít hơn phần giữ |
| Quy tắc | Kiểm kê nhập số đếm thực tế |
| Yêu cầu | INV-01 |
| API | `POST /inventory/ingredients/:id/movements` |
| Kiểm thử | [e2e-inventory.mjs](../../../scripts/e2e-inventory.mjs) |

## I4 · Tra cứu lô và phiếu

Quản trị mở chi tiết. Đối chiếu tồn với lượng dùng được.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Kiểm tra số dư |
| Điều kiện trước | Chọn nguyên liệu |
| Kết quả | Đối chiếu tồn với lượng dùng được |
| Luồng chính | 1. Quản trị mở chi tiết<br>2. Đọc lô và các phiếu<br>3. Đối chiếu tồn với lượng dùng được |
| Thay thế | Chưa có phiếu thì trả danh sách trống |
| Ngoại lệ | Sai quyền không được đọc |
| Quy tắc | Lô hết hạn không đóng góp khả năng pha |
| Yêu cầu | INV-01, INV-02 |
| API | `GET /inventory/ingredients/:id/lots` · `GET /inventory/ingredients/:id/movements` |
| Kiểm thử | [e2e-perishable-lots.mjs](../../../scripts/e2e-perishable-lots.mjs) · [e2e-inventory.mjs](../../../scripts/e2e-inventory.mjs) |

## I5 · Quản lý nhà cung cấp

Quản trị kiểm tra danh sách. Có thể chọn đối tác hoạt động khi nhập hàng.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Nhập thông tin đối tác |
| Điều kiện trước | Đã đăng nhập quản trị |
| Kết quả | Có thể chọn đối tác hoạt động khi nhập hàng |
| Luồng chính | 1. Quản trị kiểm tra danh sách<br>2. Lưu tên và trạng thái<br>3. Có thể chọn đối tác hoạt động khi nhập hàng |
| Thay thế | Ngừng chọn đối tác đã ngừng hoạt động |
| Ngoại lệ | Dữ liệu sai không cập nhật |
| Quy tắc | Giữ tham chiếu trên chứng từ cũ |
| Yêu cầu | INV-01 |
| API | `GET /inventory/suppliers` · `POST /inventory/suppliers` · `PUT /inventory/suppliers/:id` |
| Kiểm thử | [e2e-suppliers.mjs](../../../scripts/e2e-suppliers.mjs) |
