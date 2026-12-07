# Kiểm thử nghiệm thu BrewLite v01

Chỉ chạy trên database riêng cho kiểm thử. `node scripts/test-compose.mjs` tạo dự án Compose biệt lập với thông tin xác thực ngẫu nhiên. Kiểm thử ghi vào dữ liệu tổng hợp và dọn tài nguyên của lần chạy. Không cung cấp tệp môi trường hoặc thông tin ASM2.

- [Kho và giao dịch đơn](../../apps/api/src/orders/ingredient-checkout.postgres.integration.spec.ts) dùng PostgreSQL thực, kiểm tra số dư, lịch sử và khóa dòng.
- [Thanh toán PostgreSQL](../../apps/api/src/payments/payments.postgres.integration.spec.ts) kiểm tra tranh chấp, khởi động lại, lỗi ghi và hoàn bù.
- [Kiểm thử trình duyệt](../../scripts/test-compose.mjs) dùng Chromium và API thật. Bộ điều khiển sandbox chỉ được bật tại môi trường kiểm thử.

## Ma trận 28 tình huống

Cột bằng chứng chỉ rõ tệp thực thi trong scripts hoặc nhóm PostgreSQL liên kết ở trên. Kết quả chạy được ghi riêng theo commit trong [báo cáo Phase 12](../audit/PHASE_12.md).

| STT | Điều kiện và kết quả phải quan sát | Bằng chứng |
|---|---|---|
| 1 | Hai khách cùng tranh phần cuối, chỉ một người giữ được | Kho và giao dịch đơn |
| 2 | Hai món dùng chung sữa, cùng chịu giới hạn từ một số dư | [Kiểm thử kho](../../apps/api/src/inventory/inventory.postgres.integration.spec.ts) |
| 3 | Tổng giỏ vượt khả năng pha, không còn đơn hoặc phần giữ dở | Kho và giao dịch đơn |
| 4 | Kích hoạt nút xác nhận hai lần trong cùng lượt xử lý, chỉ một POST | e2e-checkout-intent.mjs |
| 5 | 100 POST đồng thời cùng khóa, một đơn và một phần giữ | e2e-checkout-intent.mjs |
| 6 | Đổi nội dung với cùng khóa trả 409 | e2e-checkout-intent.mjs |
| 7 | Cắt phản hồi 201, tải lại trang tìm đúng đơn | e2e-checkout-intent.mjs |
| 8 | Thử lại trả kết quả đã ghi | e2e-checkout-intent.mjs |
| 9 | Đăng xuất, đăng nhập lại và khôi phục dòng giỏ | e2e-account-cart.mjs |
| 10 | Thiết bị khác nhận đúng món và ghi chú | e2e-account-cart.mjs |
| 11 | Tài khoản khác không thấy giỏ trước đó | e2e-account-cart.mjs |
| 12 | Đổi giá hoặc phụ thu yêu cầu xác nhận lại | e2e-product-catalog.mjs, e2e-menu-options.mjs |
| 13 | Chênh lệch tạo và hết hạn là 600 giây dù giờ trình duyệt lệch một ngày | e2e-order-expiry.mjs |
| 14 | Hạn trôi qua khi API tắt, PostgreSQL vẫn giữ phần chờ | e2e-order-expiry.mjs |
| 15 | API khởi động lại xử lý tồn đọng và thông báo đúng người | e2e-order-expiry.mjs |
| 16 | Hai tiến trình xử lý một đơn quá hạn, một lần giải phóng | Kho và giao dịch đơn |
| 17 | Thu và hủy cùng chờ khóa đơn, bên thắng quyết định kết quả | e2e-payment-cancel-race.mjs |
| 18 | Thu sau hạn được hoàn, không tiêu hao kho | e2e-payment-webhook.mjs |
| 19 | Sự kiện lặp không quyết toán lại | e2e-payment-webhook.mjs |
| 20 | Hết hạn chỉ giải phóng phần giữ một lần | Kho và giao dịch đơn, e2e-order-expiry.mjs |
| 21 | Thanh toán lặp chỉ giảm tồn thực một lần | Kho và giao dịch đơn |
| 22 | Cạnh tranh xuất kho không tạo tồn âm | Kiểm thử kho, Thanh toán PostgreSQL |
| 23 | Đổi công thức sau khi đặt vẫn tiêu hao đúng định mức gốc | Kho và giao dịch đơn |
| 24 | Mua lại sau khi trả tiền tạo đơn khác | e2e-checkout-intent.mjs |
| 25 | Nhân viên bị chặn thao tác quản trị | e2e-account-directory.mjs, e2e-store-history.mjs |
| 26 | Ghi kho thất bại hoàn tác giao dịch, kiểm tra cả thành phần đã đủ | Kho và giao dịch đơn, Thanh toán PostgreSQL |
| 27 | Phục hồi và hoàn tiền an toàn khi cổng hoặc DB gặp lỗi | Thanh toán PostgreSQL, e2e-store-refunds.mjs |
| 28 | Chỉ trừ lượng đã mua khỏi giỏ, giữ phần thêm sau khi chốt | Kho và giao dịch đơn |

Điều khiển thời gian bằng cách dịch chuyển hạn lưu trong PostgreSQL quanh thời điểm hiện tại của database thử nghiệm. Đo khoảng thời gian ban đầu trước khi dịch chuyển. Kiểm tra riêng giao dịch đang giữ khóa và hai tiến trình quét. Không thay đổi đồng hồ máy chủ hoặc giảm hạn trong mã ứng dụng.

## Postman và kiểm tra hiệu năng

Nhập [collection v01](../../postman/BrewLite-ASM2-Local.postman_collection.json) và [môi trường cục bộ](../../postman/BrewLite-Local.postman_environment.json). Tên tệp collection giữ tương thích đường dẫn cũ. Chỉ chọn localhost cổng 23001 với database thử riêng. Chọn nhóm nghiệp vụ đúng quyền, nhập ID dữ liệu thử, khóa yêu cầu, nội dung JSON và thông tin xác thực tại máy. Không xuất giá trị đã điền. Một số yêu cầu thay đổi dữ liệu và yêu cầu webhook cần chữ ký hợp lệ. Không chạy toàn bộ collection trên cửa hàng thật.

`node scripts/verify-postman.mjs` so phương thức, mẫu đường dẫn và biến, không chạy Newman. Kịch bản checkout ghi thời gian từng phản hồi HTTP, phân vị theo thứ hạng gần nhất, số yêu cầu mỗi giây, số tiến trình chờ khóa lấy mẫu qua pg_stat_activity và đơn đến hạn còn chờ sau đợt. Một đợt ngắn cùng khóa đo khả năng xử lý yêu cầu lặp, không dự báo tải mua hàng độc lập hay số khách tối đa.
