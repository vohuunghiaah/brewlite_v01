# BrewLite · Bản đồ nghiệp vụ và kiến trúc

[Toàn cảnh mục tiêu](use-cases/overview.svg) · [Mô hình dữ liệu](../architecture/database/MODEL.md) · [Danh sách yêu cầu](../product/PRODUCT_BACKLOG.md) · [Quyết định thiết kế](../architecture/adr/018-uml-traceability.md)

Mỗi mã trên sơ đồ dẫn về một mục trong đặc tả theo nhóm. 45 ca sử dụng có tổng cộng 57 liên kết tới tệp kiểm thử. Các tệp này là điểm bắt đầu để kiểm tra hành vi. Một liên kết không chứng minh đã thử mọi nhánh.

## Cách đọc

- Khách vãng lai dùng chức năng công khai. Khách hàng có phiên để thao tác với dữ liệu của mình. Quản trị viên có thể thực hiện nghiệp vụ quầy của nhân viên. Quyền quản trị riêng được kiểm tra tại API.
- Cổng thanh toán mô tả bên thực hiện hợp đồng thu và hoàn. Hiện chỉ có bộ mô phỏng nội bộ và điểm nhận sự kiện thử nghiệm. Dịch vụ thư là bên ngoài ứng dụng. Môi trường kiểm thử dùng Mailpit. Bộ hẹn giờ là chi tiết triển khai trong API.
- Đường nối biểu thị tham gia. Tam giác rỗng chỉ về trường hợp tổng quát. Tạo đơn mới luôn bao gồm giữ nguyên liệu. Nhập giỏ khách là phần mở rộng có điều kiện khi khôi phục giỏ tài khoản. Mũi tên nét đứt trong sơ đồ tuần tự là phản hồi. Mũi tên mở biểu thị kích hoạt không chờ kết quả.
- Mười lăm món ban đầu có khả năng bán bằng 0 cho tới khi quản trị nhập định mức và tồn hợp lệ. Dữ liệu thử nghiệm không phải số kiểm kê cửa hàng.

## Ca sử dụng

| Sơ đồ | Nguồn | Đặc tả |
|---|---|---|
| [Các mục tiêu chính trong BrewLite](use-cases/overview.svg) | [PlantUML](use-cases/overview.puml) | — |
| [Quản trị cửa hàng](use-cases/admin.svg) | [PlantUML](use-cases/admin.puml) | [M1, M2, M3, M4, M5](use-cases/admin.md) |
| [Xác thực và khôi phục tài khoản](use-cases/auth.svg) | [PlantUML](use-cases/auth.puml) | [A1, A2, A3, A4](use-cases/auth.md) |
| [Khuyến mãi và điểm thưởng](use-cases/benefits.svg) | [PlantUML](use-cases/benefits.puml) | [B1, B2, B3, B4](use-cases/benefits.md) |
| [Giỏ hàng](use-cases/cart.svg) | [PlantUML](use-cases/cart.puml) | [G1, G2, G3, G4](use-cases/cart.md) |
| [Khách hàng](use-cases/customer.svg) | [PlantUML](use-cases/customer.puml) | [C1, C2, C3, C4](use-cases/customer.md) |
| [Kho nguyên liệu](use-cases/inventory.svg) | [PlantUML](use-cases/inventory.puml) | [I1, I2, I3, I4, I5](use-cases/inventory.md) |
| [Quản lý đơn hàng](use-cases/orders.svg) | [PlantUML](use-cases/orders.puml) | [O1, O2, O3, O4](use-cases/orders.md) |
| [Thanh toán và đối soát](use-cases/payment.svg) | [PlantUML](use-cases/payment.puml) | [P1, P2, P3, P4, P5](use-cases/payment.md) |
| [Công thức và khả năng pha](use-cases/recipes.svg) | [PlantUML](use-cases/recipes.puml) | [R1, R2, R3](use-cases/recipes.md) |
| [Báo cáo và giám sát](use-cases/reports.svg) | [PlantUML](use-cases/reports.puml) | [T1, T2, T3](use-cases/reports.md) |
| [Vận hành tại quầy](use-cases/staff.svg) | [PlantUML](use-cases/staff.puml) | [S1, S2, S3, S4](use-cases/staff.md) |

## Hoạt động

| Sơ đồ | Nguồn | Đặc tả |
|---|---|---|
| [Kiểm kê và điều chỉnh kho](activities/adjust.svg) | [PlantUML](activities/adjust.puml) | — |
| [Tính số ly khả dụng](activities/capacity.svg) | [PlantUML](activities/capacity.puml) | — |
| [Khôi phục giỏ](activities/cart.svg) | [PlantUML](activities/cart.puml) | — |
| [Xử lý đơn hết hạn](activities/expiry.svg) | [PlantUML](activities/expiry.puml) | — |
| [Giao đồ uống](activities/handover.svg) | [PlantUML](activities/handover.puml) | — |
| [Chống tạo đơn lặp](activities/idempotency.svg) | [PlantUML](activities/idempotency.puml) | — |
| [Đăng nhập](activities/login.svg) | [PlantUML](activities/login.puml) | — |
| [Tạo đơn mới](activities/order.svg) | [PlantUML](activities/order.puml) | — |
| [Thu tiền](activities/pay.svg) | [PlantUML](activities/pay.puml) | — |
| [Pha chế](activities/prepare.svg) | [PlantUML](activities/prepare.puml) | — |
| [Nhập kho](activities/receive.svg) | [PlantUML](activities/receive.puml) | — |
| [Quản lý công thức](activities/recipe.svg) | [PlantUML](activities/recipe.puml) | — |
| [Đối soát thanh toán](activities/reconcile.svg) | [PlantUML](activities/reconcile.puml) | — |
| [Hoàn tiền tại cửa hàng](activities/refund.svg) | [PlantUML](activities/refund.puml) | — |
| [Giải phóng phần giữ](activities/release.svg) | [PlantUML](activities/release.puml) | — |
| [Giữ nguyên liệu](activities/reserve.svg) | [PlantUML](activities/reserve.puml) | — |
| [Thanh toán lại](activities/retry.svg) | [PlantUML](activities/retry.puml) | — |

## Tương tác đồng thời và phục hồi

| Sơ đồ | Nguồn | Đặc tả |
|---|---|---|
| [Hai khách tranh phần nguyên liệu cuối](sequences/last-stock.svg) | [PlantUML](sequences/last-stock.puml) | — |
| [Mất phản hồi sau khi ghi đơn](sequences/lost-response.svg) | [PlantUML](sequences/lost-response.puml) | — |
| [Phân xử thu tiền và hết hạn](sequences/payment-expiry.svg) | [PlantUML](sequences/payment-expiry.puml) | — |
| [Gửi lặp khóa đặt đơn](sequences/repeat-key.svg) | [PlantUML](sequences/repeat-key.puml) | — |
| [Sự kiện thanh toán gửi nhiều lần](sequences/webhook.svg) | [PlantUML](sequences/webhook.puml) | — |
| [Hai tiến trình cùng quét đơn quá hạn](sequences/workers.svg) | [PlantUML](sequences/workers.puml) | — |

## Trạng thái

| Sơ đồ | Nguồn | Đặc tả |
|---|---|---|
| [Đơn hàng dùng nguyên liệu](states/order.svg) | [PlantUML](states/order.puml) | — |
| [Một lần thử thanh toán](states/payment.svg) | [PlantUML](states/payment.puml) | — |
| [Phần giữ trên từng nguyên liệu](states/reservation.svg) | [PlantUML](states/reservation.puml) | — |

## Lớp và phụ thuộc

| Sơ đồ | Nguồn | Đặc tả |
|---|---|---|
| [Các lớp chính và phụ thuộc](classes/overview.svg) | [PlantUML](classes/overview.puml) | — |
| [Xác thực](classes/auth.svg) | [PlantUML](classes/auth.puml) | — |
| [Giỏ hàng, khuyến mãi và điểm](classes/cart.svg) | [PlantUML](classes/cart.puml) | — |
| [Tài khoản](classes/customer.svg) | [PlantUML](classes/customer.puml) | — |
| [Kho và công thức](classes/inventory.svg) | [PlantUML](classes/inventory.puml) | — |
| [Đơn hàng và cửa hàng](classes/orders.svg) | [PlantUML](classes/orders.puml) | — |
| [Thanh toán](classes/payments.svg) | [PlantUML](classes/payments.puml) | — |
| [Thực đơn](classes/products.svg) | [PlantUML](classes/products.puml) | — |

## Kiến trúc và luồng dữ liệu

| Sơ đồ | Nguồn | Đặc tả |
|---|---|---|
| [Thành phần ứng dụng](architecture/component.svg) | [PlantUML](architecture/component.puml) | — |
| [Các ứng dụng và nơi lưu trữ](architecture/containers.svg) | [PlantUML](architecture/containers.puml) | — |
| [Bối cảnh hệ thống](architecture/context.svg) | [PlantUML](architecture/context.puml) | — |
| [Môi trường kiểm thử Compose độc lập](architecture/deployment.svg) | [PlantUML](architecture/deployment.puml) | — |
| [Luồng dữ liệu từ giỏ đến khi nhận đồ uống](architecture/flow.svg) | [PlantUML](architecture/flow.puml) | — |
| [Các mô-đun NestJS](architecture/packages.svg) | [PlantUML](architecture/packages.puml) | — |

## Quan hệ dữ liệu

[ERD tổng thể](../architecture/database/erd.svg) · [Nguồn DOT](../architecture/database/erd.dot) · [Bảy sơ đồ miền và quy tắc dữ liệu](../architecture/database/MODEL.md) · [Từ điển](../architecture/database/DICTIONARY.md)

## Tạo lại và kiểm tra

Từ thư mục gốc sau khi cài phụ thuộc API, chạy các lệnh sau với PlantUML 1.2025.4, Java và Graphviz. Thay đường dẫn JAR theo nơi cài đặt. Khi đổi giao diện công khai của một lớp, kiểm tra thay đổi nguồn trước khi dựng lại SVG.

```sh
node apps/api/scripts/class-diagrams.cjs
java -Dfile.encoding=UTF-8 -jar plantuml.jar -charset UTF-8 -tsvg -failfast2 "docs/uml/**/*.puml"
node apps/api/scripts/class-diagrams.cjs --check
node scripts/verify-uml.mjs
```

Sơ đồ lớp miền liệt kê phương thức công khai và phụ thuộc hàm tạo. Quan hệ qua SQL, trigger và chỉ mục được mô tả ở phần dữ liệu. Sơ đồ triển khai mô tả môi trường Compose đã kiểm thử trên Linux. Không có máy chủ production trong sơ đồ này.
