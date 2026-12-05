# Phase 2 · Nguyên liệu và công thức

**Acceptance Status: PARTIAL.** Sổ kho và phép tính khả năng pha đã có database, API, UI và test. Nhánh checkout áp dụng giữ nguyên liệu khi tạo đơn. Nghiệm thu toàn phase chờ kiểm tra hồi quy độc lập.

| Hạng mục | Kết quả kiểm chứng |
|---|---|
| Trước thay đổi | Sản phẩm có stock/version theo ly. Thiếu danh mục nguyên liệu, định mức, phiếu tồn và snapshot công thức. |
| Sổ kho | Migration IngredientLedger, admin guard dựa trên JWT và DB. Giữ đơn vị cơ sở, kiểm tra không âm và sổ biến động. [PR #27](https://github.com/vohuunghiaah/brewlite_v01/pull/27) tại `22f9b95de0494d20faa84b135ddfdba72f1e4f6c`. [Cả bốn job CI qua](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47566550227). |
| Công thức | Migration RecipeVersions tạo phiên bản theo món/size hoặc theo topping. Màn hình Tài khoản → Kho nguyên liệu → Công thức pha chế hỗ trợ lập định mức, xem bản cũ và tính khả năng pha cùng giá vốn. Khóa công bố bảo vệ phiên bản khi ghi đồng thời. |
| API | POST/GET /inventory/recipes, GET /inventory/recipes/toppings, POST /inventory/recipes/preview; các endpoint này yêu cầu ADMIN. Preview nhận toàn bộ tập dòng giỏ hàng và đọc kho/công thức tại cùng một snapshot SQL. |
| Quy tắc và nghiệm thu | 500/200/150 g với định mức 20/20/10 cho đúng 10 ly và khóa 60 g sữa làm giảm còn 7 ly. Thêm topping dùng 15 g sữa cho còn 4 ly. Hai dòng giỏ có tổng nhu cầu 220 g với 200 g khả dụng cho 0 giỏ hoàn chỉnh. |
| Kiểm thử và bảo mật | PostgreSQL thật kiểm tra quy đổi, chống ghi phiếu trùng, khóa khi xuất cạnh tranh, sai đơn vị và âm tồn. API kiểm tra cấm CUSTOMER/STAFF, validation thuộc tính ngoài DTO. Chromium chạy đăng nhập bằng tài khoản fixture, ghi nhận 1,5 l thành 1.500 ml và kiểm tra sau reload. |
| Tệp và tài liệu | Phạm vi diff PR gồm migration, module inventory, giao diện InventoryPanel/RecipePanel, acceptance script, collection Postman, [nghiệp vụ kho](../product/INVENTORY.md) và [quyết định mở bán](../architecture/adr/002-opening-inventory.md). UML tổng thể sẽ cập nhật theo luồng sau khi tích hợp checkout. |
| Phần còn lại | Chính sách lô, hạn dùng và đối soát giá vốn khi kiểm kê đầu kỳ. Quản trị nhập dữ liệu thật trước khi mở bán. |

## Giữ nguyên liệu khi checkout

[PR công thức #28](https://github.com/vohuunghiaah/brewlite_v01/pull/28) tại `cec3d256525321e0115184c8e6967bf6a2966915` đã qua [bốn job CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47567271961).

Migration ReserveIngredients bổ sung bảng order_ingredient_reservations, hạn giữ đơn, khóa theo ID nguyên liệu và ràng buộc một lần tiêu hao. GET /products tính tồn từ công thức. POST /products/availability trả khả năng thêm vào giỏ cho size và topping đang chọn. POST /orders chỉ trả thành công sau khi giữ đủ mọi nguyên liệu. Khách xem hạn tại màn hình thanh toán hoặc xem trạng thái hết hạn trong lịch sử đơn.

```mermaid
stateDiagram-v2
  [*] --> HELD: Tạo đơn và giữ đủ nguyên liệu
  HELD --> CONSUMED: Thanh toán trước hạn
  HELD --> RELEASED: Hết hạn hoặc hủy
  RELEASED --> [*]
  CONSUMED --> [*]
```

Các ca tích hợp nằm trong ingredient-checkout.postgres.integration.spec.ts. Database thử nghiệm riêng cho phép đặt hạn về trước hoặc sau đồng hồ PostgreSQL. Quy trình chỉ tạo công thức mẫu trong database thử nghiệm. Danh mục 15 món thật cần quản trị nhập công thức và kiểm kê.
