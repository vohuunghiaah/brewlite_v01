# Quản lý đơn hàng

[Sơ đồ](orders.svg) · [Nguồn](orders.puml) · [Mục lục](../README.md)

## O1 · Tạo đơn

Khách gửi nội dung và khóa. Ghi đơn chờ thanh toán và kết quả theo khóa.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Xác nhận đặt món |
| Điều kiện trước | Có phiên và lựa chọn hợp lệ |
| Kết quả | Ghi đơn chờ thanh toán và kết quả theo khóa |
| Luồng chính | 1. Khách gửi nội dung và khóa<br>2. Máy chủ tính tiền rồi giữ nguyên liệu<br>3. Ghi đơn chờ thanh toán và kết quả theo khóa |
| Thay thế | Cùng khóa và nội dung trả đơn cũ |
| Ngoại lệ | Thiếu kho hoặc giá sai thì không tạo đơn |
| Quy tắc | Đơn mới và phần giữ cùng giao dịch |
| Yêu cầu | ORD-01, ORD-02, RES-01 |
| API | `POST /orders` |
| Kiểm thử | [e2e-checkout-intent.mjs](../../../scripts/e2e-checkout-intent.mjs) · [e2e-order-expiry.mjs](../../../scripts/e2e-order-expiry.mjs) |

## O2 · Khôi phục kết quả đặt đơn

Ứng dụng gửi khóa. Hiển thị đơn đã ghi.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Mất phản hồi đặt đơn |
| Điều kiện trước | Còn khóa của lần đặt |
| Kết quả | Hiển thị đơn đã ghi |
| Luồng chính | 1. Ứng dụng gửi khóa<br>2. Máy chủ tra theo người mua<br>3. Hiển thị đơn đã ghi |
| Thay thế | Chưa có kết quả thì gửi lại cùng khóa |
| Ngoại lệ | Khóa của tài khoản khác không trả đơn |
| Quy tắc | Không tự sinh khóa mới khi kết quả chưa rõ |
| Yêu cầu | ORD-01 |
| API | `GET /orders/checkouts/:key` |
| Kiểm thử | [e2e-checkout-intent.mjs](../../../scripts/e2e-checkout-intent.mjs) |

## O3 · Hủy đơn chưa trả tiền

Máy chủ khóa đơn. Ghi hủy và trả phần giữ.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Khách xác nhận hủy |
| Điều kiện trước | Đơn của khách còn được hủy |
| Kết quả | Ghi hủy và trả phần giữ |
| Luồng chính | 1. Máy chủ khóa đơn<br>2. Kiểm tra tình trạng thanh toán<br>3. Ghi hủy và trả phần giữ |
| Thay thế | Tải lại đơn khi trạng thái đổi |
| Ngoại lệ | Từ chối nếu đã thu tiền |
| Quy tắc | Không ghi tiêu hao khi hủy đơn chưa trả |
| Yêu cầu | CUS-01, RES-01 |
| API | `POST /orders/:id/cancel` |
| Kiểm thử | [e2e-customer-account.mjs](../../../scripts/e2e-customer-account.mjs) |

## O4 · Giữ nguyên liệu

Máy chủ cộng nhu cầu toàn đơn. Ghi lượng giữ cho từng nguyên liệu.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Tạo đơn mới |
| Điều kiện trước | Có định mức cho từng lựa chọn |
| Kết quả | Ghi lượng giữ cho từng nguyên liệu |
| Luồng chính | 1. Máy chủ cộng nhu cầu toàn đơn<br>2. Khóa nguyên liệu theo thứ tự và phân lô<br>3. Ghi lượng giữ cho từng nguyên liệu |
| Thay thế | Không quản lý lô thì giữ theo tổng |
| Ngoại lệ | Một thành phần thiếu làm hủy cả giao dịch |
| Quy tắc | Chỉ dùng lô còn hạn qua cửa sổ thanh toán |
| Yêu cầu | INV-02, RES-01 |
| API | `POST /orders` |
| Kiểm thử | [ingredient-checkout.postgres.integration.spec.ts](../../../apps/api/src/orders/ingredient-checkout.postgres.integration.spec.ts) |
