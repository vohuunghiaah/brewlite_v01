# Khuyến mãi và điểm thưởng

[Sơ đồ](benefits.svg) · [Nguồn](benefits.puml) · [Mục lục](../README.md)

## B1 · Quản lý mã giảm giá

Nhập điều kiện và mức giảm. Mã có thể dùng trong thời hạn.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Mở chương trình mới |
| Điều kiện trước | Có quyền quản trị |
| Kết quả | Mã có thể dùng trong thời hạn |
| Luồng chính | 1. Nhập điều kiện và mức giảm<br>2. Máy chủ kiểm tra giới hạn<br>3. Mã có thể dùng trong thời hạn |
| Thay thế | Dừng mã trước hạn |
| Ngoại lệ | Mã sai quy tắc bị từ chối |
| Quy tắc | Dừng mã không đổi đơn cũ |
| Yêu cầu | PROMO-01 |
| API | `GET /promotions` · `POST /promotions` · `POST /promotions/:code/retire` |
| Kiểm thử | [e2e-promotions.mjs](../../../scripts/e2e-promotions.mjs) |

## B2 · Áp dụng mã giảm

Máy chủ tính mức giảm. Ghi mức giảm đã kiểm tra lại.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Khách nhập mã |
| Điều kiện trước | Giỏ có món |
| Kết quả | Ghi mức giảm đã kiểm tra lại |
| Luồng chính | 1. Máy chủ tính mức giảm<br>2. Khách xem tổng và đặt hàng<br>3. Ghi mức giảm đã kiểm tra lại |
| Thay thế | Bỏ mã để mua nguyên giá |
| Ngoại lệ | Mã hết hạn hoặc hết lượt bị từ chối |
| Quy tắc | Báo giá chưa chiếm lượt |
| Yêu cầu | PROMO-01 |
| API | `POST /promotions/quote` · `POST /orders` |
| Kiểm thử | [e2e-promotions.mjs](../../../scripts/e2e-promotions.mjs) |

## B3 · Xem và đổi điểm

Khách xem số dư. Máy chủ kiểm tra lại khi tạo đơn.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Khách hàng |
| Hỗ trợ | Không có |
| Kích hoạt | Chọn sử dụng điểm |
| Điều kiện trước | Tài khoản có điểm khả dụng |
| Kết quả | Máy chủ kiểm tra lại khi tạo đơn |
| Luồng chính | 1. Khách xem số dư<br>2. Chọn số điểm và xem giá<br>3. Máy chủ kiểm tra lại khi tạo đơn |
| Thay thế | Không đổi thì giữ số dư |
| Ngoại lệ | Không đủ điểm thì từ chối |
| Quy tắc | Không cho hai đơn dùng cùng số điểm |
| Yêu cầu | LOY-01 |
| API | `GET /loyalty` · `POST /loyalty/quote` · `POST /orders` |
| Kiểm thử | [e2e-loyalty.mjs](../../../scripts/e2e-loyalty.mjs) |

## B4 · Điều chỉnh chính sách và điểm

Quản trị nhập thay đổi. Ghi điều chỉnh có thể truy vết.

| Thuộc tính | Đặc tả |
|---|---|
| Tác nhân chính | Quản trị viên |
| Hỗ trợ | Không có |
| Kích hoạt | Thay tỷ lệ hoặc sửa số dư |
| Điều kiện trước | Có quyền quản trị |
| Kết quả | Ghi điều chỉnh có thể truy vết |
| Luồng chính | 1. Quản trị nhập thay đổi<br>2. Máy chủ kiểm tra yêu cầu<br>3. Ghi điều chỉnh có thể truy vết |
| Thay thế | Chỉ thay tỷ lệ cho lần áp dụng mới |
| Ngoại lệ | Sai quyền không ghi sổ |
| Quy tắc | Điều chỉnh số dư cần lý do |
| Yêu cầu | LOY-01 |
| API | `POST /loyalty/rate` · `POST /loyalty/adjust` |
| Kiểm thử | [e2e-loyalty.mjs](../../../scripts/e2e-loyalty.mjs) |
