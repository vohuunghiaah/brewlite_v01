# Vận hành tại quầy

[Sơ đồ](staff.svg) · [Nguồn](staff.puml) · [Mục lục](../README.md)

## S1 · Xem hàng đợi

Nhân viên tải các đơn đang xử lý. Chọn đơn cần thực hiện.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Nhân viên |
| Hỗ trợ | Không có |
| Kích hoạt | Mở màn hình quầy |
| Điều kiện trước | Có quyền vận hành |
| Kết quả | Chọn đơn cần thực hiện |
| Luồng chính | 1. Nhân viên tải các đơn đang xử lý<br>2. Đọc món và tùy chọn<br>3. Chọn đơn cần thực hiện |
| Thay thế | Tải trang tiếp theo khi còn đơn |
| Ngoại lệ | Khách hàng bị từ chối |
| Quy tắc | Chỉ hiển thị đơn đã thu đang chờ, đang pha hoặc sẵn sàng |
| Yêu cầu | STAFF-01 |
| API | `GET /store/queue` |
| Kiểm thử | [e2e-store-queue.mjs](../../../scripts/e2e-store-queue.mjs) |

## S2 · Pha chế

Nhân viên bắt đầu. Xác nhận READY sau PREPARING.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Nhân viên |
| Hỗ trợ | Không có |
| Kích hoạt | Nhận đơn đã trả tiền |
| Điều kiện trước | Đơn PAID |
| Kết quả | Xác nhận READY sau PREPARING |
| Luồng chính | 1. Nhân viên bắt đầu<br>2. Pha theo chi tiết đã chốt<br>3. Xác nhận READY sau PREPARING |
| Thay thế | Ghi sự cố khi không thể tiếp tục |
| Ngoại lệ | Chuyển sai bước bị từ chối |
| Quy tắc | Không trừ nguyên liệu lần nữa |
| Yêu cầu | STAFF-01 |
| API | `POST /store/orders/:id/actions` |
| Kiểm thử | [e2e-store-queue.mjs](../../../scripts/e2e-store-queue.mjs) |

## S3 · Bàn giao đồ uống

Nhân viên nhập mã. Đơn chuyển COMPLETED.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Nhân viên |
| Hỗ trợ | Không có |
| Kích hoạt | Khách trình mã nhận |
| Điều kiện trước | Đơn READY |
| Kết quả | Đơn chuyển COMPLETED |
| Luồng chính | 1. Nhân viên nhập mã<br>2. Máy chủ đối chiếu mã nhận<br>3. Đơn chuyển COMPLETED |
| Thay thế | Sai mã thì yêu cầu kiểm tra lại |
| Ngoại lệ | Đơn đã kết thúc không được giao thêm |
| Quy tắc | Mã nhận gồm 10 ký tự hệ thập lục phân |
| Yêu cầu | STAFF-01 |
| API | `POST /store/orders/:id/actions` |
| Kiểm thử | [e2e-store-queue.mjs](../../../scripts/e2e-store-queue.mjs) |

## S4 · Xem cảnh báo nguyên liệu

Nhân viên mở cảnh báo. Hiển thị nguyên liệu cần chú ý.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Nhân viên |
| Hỗ trợ | Không có |
| Kích hoạt | Kiểm tra khả năng phục vụ |
| Điều kiện trước | Có quyền vận hành |
| Kết quả | Hiển thị nguyên liệu cần chú ý |
| Luồng chính | 1. Nhân viên mở cảnh báo<br>2. Máy chủ xét lượng khả dụng<br>3. Hiển thị nguyên liệu cần chú ý |
| Thay thế | Không có cảnh báo thì danh sách trống |
| Ngoại lệ | Không trả dữ liệu nếu sai quyền |
| Quy tắc | Nhân viên không được sửa số dư |
| Yêu cầu | STAFF-01, INV-01 |
| API | `GET /store/stock-alerts` |
| Kiểm thử | [e2e-store-queue.mjs](../../../scripts/e2e-store-queue.mjs) |
