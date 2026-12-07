# Công thức và khả năng pha

[Sơ đồ](recipes.svg) · [Nguồn](recipes.puml) · [Mục lục](../README.md)

## R1 · Kiểm tra khả năng pha

Khách chọn cấu hình. Trả số ly theo thành phần giới hạn.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách vãng lai |
| Hỗ trợ | Không có |
| Kích hoạt | Chọn cỡ và topping |
| Điều kiện trước | Món có trong thực đơn |
| Kết quả | Trả số ly theo thành phần giới hạn |
| Luồng chính | 1. Khách chọn cấu hình<br>2. Máy chủ cộng định mức trùng và xét tồn khả dụng<br>3. Trả số ly theo thành phần giới hạn |
| Thay thế | Không có công thức thì trả không khả dụng |
| Ngoại lệ | Lựa chọn sai bị từ chối |
| Quy tắc | Kết quả xem trước không giữ kho |
| Yêu cầu | RCP-01, INV-02 |
| API | `POST /products/availability` |
| Kiểm thử | [inventory.postgres.integration.spec.ts](../../../apps/api/src/inventory/inventory.postgres.integration.spec.ts) · [e2e-perishable-lots.mjs](../../../scripts/e2e-perishable-lots.mjs) |

## R2 · Xem thử công thức

Quản trị chọn các dòng món và số lượng. Xem giá vốn và khả năng pha theo công thức hiện hành.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Ước tính nhu cầu cho một nhóm món |
| Điều kiện trước | Đã chọn món, cỡ và topping |
| Kết quả | Xem giá vốn và khả năng pha theo công thức hiện hành |
| Luồng chính | 1. Quản trị chọn các dòng món và số lượng<br>2. Máy chủ đối chiếu nguyên liệu<br>3. Xem giá vốn và khả năng pha theo công thức hiện hành |
| Thay thế | Sửa lượng rồi tính lại |
| Ngoại lệ | Thiếu công thức trả khả năng pha bằng 0 |
| Quy tắc | Xem thử không thay đổi phiên bản đang dùng |
| Yêu cầu | RCP-01 |
| API | `POST /inventory/recipes/preview` |
| Kiểm thử | [inventory.postgres.integration.spec.ts](../../../apps/api/src/inventory/inventory.postgres.integration.spec.ts) |

## R3 · Công bố công thức

Quản trị chọn đối tượng. Lưu phiên bản công thức mới.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Lưu định mức đã duyệt |
| Điều kiện trước | Có món và cỡ hoặc topping |
| Kết quả | Lưu phiên bản công thức mới |
| Luồng chính | 1. Quản trị chọn đối tượng<br>2. Máy chủ kiểm tra các dòng định mức<br>3. Lưu phiên bản công thức mới |
| Thay thế | Thay công thức bằng phiên bản mới |
| Ngoại lệ | Thiếu thành phần hợp lệ thì không công bố |
| Quy tắc | Giữ lịch sử phiên bản và dữ liệu đơn cũ |
| Yêu cầu | RCP-01 |
| API | `GET /inventory/recipes` · `GET /inventory/recipes/toppings` · `POST /inventory/recipes` |
| Kiểm thử | [inventory.postgres.integration.spec.ts](../../../apps/api/src/inventory/inventory.postgres.integration.spec.ts) · [e2e-menu-options.mjs](../../../scripts/e2e-menu-options.mjs) |
