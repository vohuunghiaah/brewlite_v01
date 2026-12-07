# Phase 3 · Giỏ hàng theo tài khoản

**Acceptance Status: PASS.** [PR #30](https://github.com/vohuunghiaah/brewlite_v01/pull/30) tại `bde53b05810d4973b6f75705d99027c37e90ddc7` đã qua [bốn job CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47618848988), gồm cả Chromium, PostgreSQL và quét secrets.

| Hạng mục | Kết quả |
|---|---|
| Hiện trạng trước thay đổi | ASM2 lưu giỏ ở sessionStorage của tab. Đăng xuất và mở trên thiết bị khác chưa đáp ứng yêu cầu tách tài khoản và khôi phục. Thanh toán đơn hiện tại từng xóa cả giỏ ở client. |
| Phạm vi | Mã trong cart module, migration AccountCarts, OrdersService, trang thực đơn, ngăn giỏ và store của web. Khóa giỏ theo tài khoản và revision. Client chỉ lưu giỏ khách vãng lai trong tab. |
| API và quy tắc | GET/PUT /cart yêu cầu JWT. POST /orders có thể xác minh cartRevision. Xử lý giá đổi, thiếu công thức, thiếu kho, thiết bị sửa đồng thời, đồng bộ giỏ khách và dọn đúng lượng đã thanh toán. |
| Database | carts, cart_items, cart_imports, order_cart_lines. Dòng còn được giữ qua lần chỉnh số lượng. Xóa rồi thêm lại tạo ID mới. |
| Kiểm thử | PostgreSQL thật đã đạt 146/146 test API. Trong đó có xung đột hai thiết bị, retry cùng request, phân lập tài khoản, kiểm tra giá và giới hạn nguyên liệu. Đơn hai ly đã thanh toán giữ lại ly thứ ba và món khác. 80/80 test component đạt. |
| Bảo mật | API lấy chủ giỏ từ CurrentUser. Câu lệnh đọc/ghi tham số hóa. Phản hồi GET và PUT dùng private, no-store. |
| Tài liệu | [Hợp đồng API, luồng tài khoản và sơ đồ](../product/CART.md). [Nghiệm thu điều kiện mở bán trước đó](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47568718648). |
| Giới hạn | Giỏ mỗi tài khoản tối đa 100 dòng, mỗi dòng 999 đơn vị. Hai lần checkout chủ động có thể mua cùng món. Chống tạo đơn lặp theo một lần checkout thuộc Phase 4. |

Chromium chạy trên hai browser context độc lập. Thiết bị đầu nhập giỏ khách, sửa size L và ghi chú rồi đăng xuất. Tài khoản khác thấy giỏ rỗng. Thiết bị thứ hai đăng nhập lại tài khoản đầu, hiển thị đúng món, ghi chú và cảnh báo giá vừa đổi. PostgreSQL xác nhận reserved vẫn bằng 0.
