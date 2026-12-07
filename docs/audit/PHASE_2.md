# Phase 2 · Nguyên liệu và công thức

**Acceptance Status: PASS.** Sổ kho và phép tính khả năng pha đã có database, API, UI và test. Nhánh checkout áp dụng giữ nguyên liệu khi tạo đơn. Đã nghiệm thu điều kiện mở bán và giữ kho theo giỏ. Quản lý lô và hạn dùng đã qua kiểm thử PostgreSQL và Chromium cục bộ. Bốn job CI đều đạt tại commit `5e6182f3931f62344d2c759041ca332b33df890d`. [PR 41](https://github.com/vohuunghiaah/brewlite_v01/pull/41) · [GitHub Actions](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47677217463).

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

[PR checkout #29](https://github.com/vohuunghiaah/brewlite_v01/pull/29) tại `0600e4919900ed80f69cff1f3f2cc3e962321250` đã qua [bốn job CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47568331140). API đạt 142/142, kiểm tra khởi động đạt 1/1, web component đạt 80/80 và Chromium/PostgreSQL đạt 14/14 bước. Gitleaks thành công. Ở database cục bộ trống, 15/15 món có số ly khả dụng bằng 0 sau migration và seed. Qua Chromium, quản trị nhập 1,5 l và lập công thức size S 150 ml. API công khai trả 10 ly size S và 0 ly size L cho cùng món. Không cần dữ liệu khách hàng hoặc định mức thật để thực hiện các phép thử này.

Kiểm tra nguồn đối chiếu đủ 57 Git refs với bản ghi lúc bắt đầu. [Diff của PR](https://github.com/vohuunghiaah/brewlite_v01/pull/29/files) liệt kê toàn bộ tệp thay đổi. Cửa hàng cần công thức và số lượng đã kiểm kê trước khi mở bán.

## Nguyên liệu dễ hỏng

| Hạng mục | Kết quả |
|---|---|
| Trước thay đổi | Tồn nguyên liệu dùng số thực tế trừ giữ chỗ. Nguyên liệu hết hạn chưa được lọc khỏi số ly bán được. |
| Migration | PerishableLots1796516600000, bảng ingredient_lots và order_lot_allocations, liên kết với phiếu kho. Giữ nguyên ý nghĩa nguyên liệu chưa quản lý lô. |
| API và giao diện | Quản trị bật theo lô khi tạo hoặc khi nguyên liệu trống. Phiếu nhập nhận lotCode/expiresOn. Phiếu xuất, hư hỏng và kiểm kê dùng lotCode. GET /inventory/ingredients/:id/lots trả số dư, lượng giữ và hạn dùng. Giao diện kho hiển thị tồn theo lô và các lô xuất cho đơn. |
| Giữ nguyên liệu | Tính trên lô còn hạn trong cả cửa sổ giữ đơn. Ưu tiên hạn gần nhất, có thể chia một đơn qua nhiều lô. Ghi số liệu nguyên liệu và lô trong cùng transaction. |
| Bằng chứng PostgreSQL + Chromium | 42 g tồn gồm 30 g đã hết hạn, 5 g lô sớm và 7 g lô sau. Mỗi ly cần 6 g, API chỉ cho hai ly. Đơn đầu giữ 5+1 g. Hai khách tranh phần cuối, chỉ một khách giữ được 6 g. Thu tiền, hoàn giữ khi hết hạn, hủy hàng 30 g và kiểm kê về 4 g đều khớp tổng kho. Không được xuất lô đã hết hạn hay kiểm kê thấp hơn phần đã giữ. |
| Hồi quy | Kịch bản lô và kịch bản nhà cung cấp đạt trên PostgreSQL thật và Chromium. 151/151 API, 80/80 web component và 14/14 web unit. Hai build và lint đạt. Tám cảnh báo kế thừa ở API. |
| Thay đổi | Module inventory, migration, cảnh báo nhân viên, báo cáo quản trị, InventoryPanel, Postman, Compose và scripts/e2e-perishable-lots.mjs. Nhân viên/khách không có quyền đọc API lô quản trị. |
| Dữ liệu thực tế | 15 món vẫn chờ công thức và số tồn đã kiểm kê do quản trị nhập. So đủ 57 refs ASM2 với baseline. |

Xem [quy tắc phân bổ và sơ đồ dữ liệu lô](../architecture/adr/013-perishable-lots.md).
