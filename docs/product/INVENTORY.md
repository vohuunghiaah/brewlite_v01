# Quản lý nguyên liệu

Quản trị viên đăng nhập, vào Tài khoản → Kho nguyên liệu. Chọn đơn vị cơ sở khi tạo nguyên liệu. Mỗi đơn vị g, ml hoặc cái có ngưỡng riêng; mức cảnh báo xét trên lượng khả dụng. Đơn vị cơ sở cố định sau khi tạo. Khách hàng và nhân viên chưa được phép thao tác kho.

Chọn tên nguyên liệu để thay tên, ngưỡng, trạng thái hoặc xem 100 phiếu gần nhất. **Nhập kho** nhận số lượng và tổng giá mua bằng đồng. **Xuất kho** và **Hư hỏng** ghi lượng giảm với lý do. **Kiểm kê** ghi số lượng đếm thực tế và tự tính chênh lệch. Giá vốn sau nhập là bình quân gia quyền, PostgreSQL làm tròn tới 6 chữ số thập phân trên mỗi đơn vị cơ sở. Các phiếu khác giữ nguyên giá vốn.

kg quy về g, l quy về ml với hệ số 1.000. Số cái phải nguyên. Không ghi nhận chuyển đổi khối lượng sang thể tích. Lượng sau phiếu phải đủ bù lượng đang giữ chỗ.

## API

| Phương thức | Đường dẫn | Hợp đồng |
|---|---|---|
| GET | /inventory/ingredients | Danh sách, on_hand, reserved, available, low_stock, unit_cost và needs_restock. |
| POST | /inventory/ingredients | name, unit và lowStock dạng chuỗi số. Tên duy nhất sau khi trim và so sánh không phân biệt hoa thường. |
| PATCH | /inventory/ingredients/:id | name, lowStock hoặc active. |
| GET | /inventory/ingredients/:id/movements | 100 phiếu mới nhất theo ID giảm dần. |
| POST | /inventory/ingredients/:id/movements | requestId UUID v4, kind, quantity dạng chuỗi, unit, reason; receiptCost chỉ có với RECEIPT. |

Mỗi phiếu khóa hàng nguyên liệu, kiểm tra requestId theo người thực hiện, ghi số dư và phiếu trong một transaction. Cùng nội dung trả lại phiếu đã commit. Khác nội dung với cùng khóa trả 409. Khi thử lại một phiếu trong Postman, giữ nguyên movementRequestId; khi bắt đầu phiếu mới thì xóa biến đó để tạo mã mới.

Mọi người dùng mới và người dùng cũ đều nhận vai trò CUSTOMER khi migration chạy. Tài khoản quản trị phải được cấp riêng bởi người phụ trách môi trường. JWT tra cứu vai trò hiện tại từ PostgreSQL trên mỗi request. Cổng đăng ký từ chối thuộc tính role. Dữ liệu đăng nhập Postman chỉ đi vào biến local của người sử dụng.

Các bảng ingredients, ingredient_changes và ingredient_movements bảo toàn danh mục, người thay đổi, thời điểm, số lượng trước/sau (hoặc delta và balance), chi phí và lý do. Trước khi mở bán, quản trị ghi nhận tồn đầu kỳ và công bố công thức cho từng size và topping. Menu hiển thị số ly tối đa của một size còn pha được. Khi khách chọn món, màn hình tính lại số ly có thể thêm sau khi trừ toàn bộ nhu cầu của giỏ hiện tại.

POST /products/availability nhận selection và cart. Mỗi dòng có productId, size, toppings và quantity. API công khai chỉ trả capacity. Khi tạo đơn, hệ thống chụp công thức, gộp lượng nguyên liệu của các dòng và giữ toàn bộ trong một transaction. Nếu kho thay đổi và không còn đủ, toàn bộ đơn được hoàn tác. Đơn trả expiresAt theo giờ PostgreSQL. Thanh toán thành công trước hạn ghi một phiếu xuất cho mỗi nguyên liệu. Quá 10 phút, worker giải phóng phần giữ. Khoản thu thành công đến muộn đi qua luồng bồi hoàn. Đơn cũ từ trước migration giữ cơ chế thanh toán OCC để đối soát.
