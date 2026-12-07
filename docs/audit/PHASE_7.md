# Phase 7 · Nghiệp vụ tại cửa hàng

**Acceptance Status: PASS.** Đã triển khai luồng nhân viên và bàn giao. Đã bổ sung hồ sơ liên hệ, hủy đơn chưa thu tiền và khôi phục mật khẩu. Đã tích hợp khuyến mãi vào checkout. Quản trị đã có báo cáo doanh thu, giá vốn, lợi nhuận gộp, tồn và món bán chạy. Sổ điểm đã hỗ trợ tích, đổi, trả và điều chỉnh. Nhà cung cấp và chứng từ đã được tích hợp vào nhập kho. Đã triển khai thực đơn, size/topping, phụ thu, danh bạ quản trị, tra cứu đơn và nhật ký vận hành. Các nhánh kết thúc Phase 7 đều đạt bốn nhóm kiểm tra.

[PR #34](https://github.com/vohuunghiaah/brewlite_v01/pull/34) tại `c77aa1d680f8847557dd13a22881b7ffc2952814` đã đạt cả bốn [job CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47669377371), gồm kiểm thử bàn giao trên Chromium.

## Hàng đợi pha chế và quyền nhân viên

| Hạng mục | Kết quả |
|---|---|
| Trước thay đổi | Database có vai trò STAFF. Thiếu màn hình tại quầy, hành động nhận đơn, kiểm tra mã khi giao và nhật ký nhân viên. |
| Giao diện | /store dành cho nhân viên và quản trị. Có hàng đợi phân trang, nhận đơn, pha chế, ghi sự cố, cảnh báo nguyên liệu và xác nhận giao. Vé khách cập nhật tiến độ và mã nhận. |
| Migration | StoreOperations1796515900000 thêm mã nhận riêng và các bảng store_order_actions, account_role_history. Đơn đang phục vụ lúc nâng cấp được cấp mã nhận. |
| API | /store/queue, /store/stock-alerts, /store/orders/:id/actions và /store/accounts/role. API chi tiết đơn trả mã nhận riêng cho chủ đơn còn đang phục vụ. |
| Quy tắc | Đơn phải có khoản thu SUCCESS. Bước nhận là sự kiện vận hành riêng. Dùng khóa hàng đơn và khóa duy nhất cho các bước. Giao thành công đòi hỏi mã nhận do khách xuất trình. |
| Bảo mật | Hàng đợi không tiết lộ mã nhận, số điện thoại hay giá vốn. Khách bị chặn khỏi hàng đợi. Nhân viên bị chặn đổi quyền. Việc thu hồi vai trò có hiệu lực với JWT đang dùng. |
| Kiểm thử trên dữ liệu tổng hợp | Hai nhân viên cùng nhận một đơn chỉ một lần thành công. Chromium ở khung tablet kiểm tra sự cố, nhận pha, pha xong, từ chối mã sai, giao bằng mã đúng và lấy đơn khỏi hàng đợi. Vé khách hiển thị mã, báo sẵn sàng, sau đó xác nhận hoàn tất. PostgreSQL có đủ sáu sự kiện, gồm lần đối chiếu sai. |
| Hồi quy | API 151/151, web component 80/80, web unit 14/14. Hai ứng dụng build thành công. Web lint đạt và API lint còn tám cảnh báo đã ghi tại Phase 6. Kiểm thử callback thanh toán sandbox cũng đã chạy cùng luồng mới. |
| Mã thay đổi | Module đơn hàng và migration, trang /store, vé khách, trang menu, Postman, kịch bản Compose và scripts/e2e-store-queue.mjs. |
| Giới hạn | Hàng đợi dùng cho một cửa hàng. Cổng thanh toán hiện tại là sandbox. Việc cấp quyền quản trị đầu tiên thuộc quy trình vận hành môi trường. |
| ASM2 | Đối chiếu đủ 57 refs nguồn với Phase 0. |

Quyền, bảng chuyển bước và UML nằm trong [ADR 006](../architecture/adr/006-store-queue.md).

## Hồ sơ, hủy đơn và khôi phục mật khẩu

| Hạng mục | Kết quả |
|---|---|
| Hiện trạng | Khách đã có đăng ký, đăng nhập và lịch sử mua. Thiếu API sửa liên hệ, hủy đơn và khôi phục mật khẩu. |
| API và UI | GET/PUT /account/profile, POST /orders/:id/cancel, POST /auth/forgot-password và /auth/reset-password. Khách thao tác từ Tài khoản, Lịch sử hoặc liên kết Quên mật khẩu trên màn hình đăng nhập. |
| Migration | CustomerAccount1796516000000 bổ sung revision hồ sơ, phiên bản phiên đăng nhập, hàng đợi email, giới hạn gửi và nhật ký hủy đơn. |
| Quy tắc | Khách xác nhận trước khi hủy. API kiểm tra chủ đơn và trạng thái giao dịch dưới khóa, giải phóng reservation một lần. Khi đang đối soát, hủy bị từ chối. Hồ sơ cập nhật theo revision. |
| Bảo mật | Email tồn tại và chưa đăng ký đều trả 202 khi dịch vụ sẵn sàng. Liên kết một lần có hạn 20 phút. Đổi mật khẩu vô hiệu toàn bộ JWT cũ của đúng tài khoản. |
| Kiểm thử | Chromium lưu hồ sơ, xác nhận hủy và đặt lại mật khẩu qua email nhận bằng SMTP thật ở Mailpit cục bộ. Ca liên kết hết hạn trả 400. Hai lần dùng đồng thời chỉ một lần đạt 204. Đơn hủy trả 5 g về kho một lần. Khách khác bị từ chối. |
| Hồi quy cục bộ | API 151/151, web component 80/80, web unit 14/14. Hai ứng dụng build thành công. Web lint đạt. API lint có tám cảnh báo spread class đã ghi. npm audit cho dependencies runtime của API báo 0 cảnh báo. |
| Phạm vi tệp | Module customer, auth và user, database/migration, trang password, menu, AuthModal, CustomerProfile, OrderHistory, Compose, Postman và scripts/e2e-customer-account.mjs. |
| Vận hành | Staging cần SMTP riêng, địa chỉ người gửi, khóa ký và URL public của v01. Kiểm thử chỉ dùng hộp thư cục bộ và tài khoản tổng hợp. |

Quy tắc thử lại và tiến trình thu hồi phiên nằm trong [ADR 007](../architecture/adr/007-customer-account.md).

[PR #35](https://github.com/vohuunghiaah/brewlite_v01/pull/35) tại `aa2ac36b034428d12140598d70e4fbedd2a2f56d` đạt đủ bốn [job CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47673287450), bao gồm Compose, Chromium, PostgreSQL và SMTP cục bộ.

## Khuyến mãi từ giỏ hàng đến hoàn tiền

| Hạng mục | Kết quả |
|---|---|
| Hiện trạng | Giỏ từng hiển thị ô nhập mã với thông báo tính năng chưa mở. Chưa có điều khoản hoặc lưu số tiền giảm trên đơn. |
| Migration và API | Promotions1796516100000, POST /promotions/quote, GET và POST /promotions, POST /promotions/:code/retire. Checkout nhận mã và số tiền khách đã xem. |
| Phạm vi | Mã giảm theo phần trăm, thời hạn, đơn tối thiểu, giới hạn mỗi khách và toàn chương trình. Quản trị tạo và dừng mã trên /store. Khách xem giá và thanh toán trên /menu. Lịch sử giữ mã và khoản giảm. |
| Đối soát | Hai khách cùng mua khi chỉ còn một lượt, PostgreSQL ghi một đơn và giữ 10 g. Hủy đơn trả 10 g và một lượt. Thử lại cùng khóa trả đúng đơn. Đơn 60.000 đ giảm 20%, thanh toán sandbox thu đúng 48.000 đ. Với đơn khác hết hạn, hai callback giao lại tạo một khoản hoàn 48.000 đ và giải phóng lượt. |
| Kiểm thử | scripts/e2e-promotions.mjs dùng API, hai tài khoản khách, trang quản trị, giỏ Chromium và PostgreSQL. Kiểm tra ngưỡng tiền, thời gian, quyền, thay đổi số tiền và hạn mức mỗi khách. API 151/151, web component 80/80, web unit 14/14. Build hai ứng dụng và lint thành công, API còn tám cảnh báo đã ghi nhận. npm audit --omit=dev cho API báo 0. |
| Tệp và thiết kế | Module cart và orders, migration, CartDrawer, OrderHistory, menu, store, Postman, kịch bản Compose và ADR 008. |
| Điều kiện mở bán | Mã do quản trị tạo. Dữ liệu thử nghiệm chỉ ở database kiểm thử. Mỗi đơn áp dụng tối đa một mã. Công thức và tồn đầu kỳ của 15 món do quản trị nhập. |
| Nguồn ASM2 | 57 refs khớp bản ghi Phase 0. |

Xem [quy tắc tính tiền và trình tự khóa](../architecture/adr/008-promotions.md).

[PR #36](https://github.com/vohuunghiaah/brewlite_v01/pull/36) tại `27fea7a0fa52869ec8627663d583e931564c0d7a`. [Kết quả CI theo commit](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47674237335).

## Báo cáo doanh thu và kho

| Hạng mục | Kết quả |
|---|---|
| Hiện trạng | Thiếu báo cáo quản trị. Số tiền thu từ thanh toán đến muộn có thể gây sai doanh thu nếu cộng mọi khoản thu. |
| Migration | StoreReports1796516200000 thêm hai view và chỉ mục thời gian trên nhật ký thanh toán. Không sửa dữ liệu lịch sử. |
| API và UI | GET /store/reports?from=YYYY-MM-DD&to=YYYY-MM-DD dành cho ADMIN. Màn hình /store cho chọn kỳ, đọc tổng, từng ngày, món bán chạy và tồn thực tế lúc truy vấn. |
| Đối chiếu | Hai phần bán 70.000 đ, thu muộn 35.000 đ bồi hoàn qua nửa đêm Việt Nam. Tiền vào 105.000 đ, tiền ra 35.000 đ, doanh thu 70.000 đ, giá vốn theo công thức lúc đặt 1.000 đ, lợi nhuận gộp 69.000 đ. Đổi đơn giá nguyên liệu sau khi tạo đơn giữ nguyên kết quả. Tồn còn 92 g. |
| Kiểm thử | Chromium hiển thị đúng món và lãi. PostgreSQL khớp số theo hai ngày. Khách/nhân viên trả 403, chưa đăng nhập trả 401. Kỳ trống, ngày sai, khoảng ngược, quá 366 ngày và món lịch sử thiếu giá vốn đã được kiểm tra. API 151/151, web component 80/80 và web unit 14/14. Hai ứng dụng build và lint thành công. API còn tám cảnh báo kế thừa. |
| Tệp thay đổi | database, migration, orders.module, store-reports.controller, trang /store, ReportPanel, Postman, scripts/e2e-store-reports.mjs và test-compose. |
| Giới hạn | Ngày báo cáo theo giờ Việt Nam. Chỉ tiêu lợi nhuận dùng giá vốn công thức khi đặt. Có cảnh báo cho giao dịch lịch sử thiếu mốc thu và giá vốn thiếu snapshot. Kho hiển thị số dư tại thời điểm chạy. |
| ASM2 | So đủ 57 refs nguồn với bản ghi Phase 0. |

Xem [định nghĩa chỉ tiêu và luồng dữ liệu](../architecture/adr/009-store-reports.md).

Khuyến mãi đạt bốn job CI trong [PR #36](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47674237335). Báo cáo cửa hàng tại commit `e0fc4e5274740acfdf19dbf22f897398366b06d2` của [PR #37](https://github.com/vohuunghiaah/brewlite_v01/pull/37) đạt đủ bốn [job CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47674732940).

## Chương trình BrewPoints

| Hạng mục | Kết quả |
|---|---|
| Trước thay đổi | Số điểm tính từ danh sách đơn đã thanh toán. Thiếu sổ điểm, hoàn điểm, đổi điểm, tỷ lệ và lý do điều chỉnh. |
| Database | Loyalty1796516300000 thêm sổ bút toán, số dư, lịch sử tỷ lệ và snapshot đổi điểm trên đơn. Khóa duy nhất theo đơn/loại và quản trị/UUID. Backfill chỉ từ đơn đã bán có chứng từ SUCCESS khớp số tiền. |
| API | GET /loyalty, POST /loyalty/quote, /loyalty/rate và /loyalty/adjust. Checkout thêm reward với số điểm và tiền còn phải trả. Lịch sử đơn đọc điểm từ bút toán. |
| UI | Khách xem số dư và từng bút toán trong Tài khoản. Giỏ chọn mã hoặc điểm, hiển thị báo giá rồi mới tạo đơn. Quản trị cấu hình giá trị đổi và ghi điều chỉnh có lý do ở /store. |
| Kiểm chứng | Điều chỉnh 10 điểm gửi hai lần chỉ ghi một lần. Hai phiên cùng dùng 10 điểm chỉ một đơn thành công. Hủy trả đủ 10 điểm. Chromium đổi 10 điểm cho đơn 35.000 đ ở tỷ lệ thử 1.000 đ/điểm, sandbox thu 25.000 đ, tích hai điểm. Khi mô phỏng xác nhận REFUNDED trực tiếp trên bản ghi giao dịch thử, sổ trả 10 và thu hồi hai điểm đúng một lần. |
| Hồi quy | 151/151 API, 80/80 web component, 14/14 web unit. Sửa hai fixture HTTP cũ thiếu phương thức đọc sổ điểm và chạy lại toàn bộ API. Hai ứng dụng build và lint thành công. Tám cảnh báo API kế thừa. npm audit --omit=dev API báo 0. |
| Tệp | Module cart và orders, migration, trang tài khoản/giỏ/cửa hàng, Postman, scripts/e2e-loyalty.mjs, bộ kiểm thử và ADR 010. |
| Vận hành | Quản trị đặt tỷ lệ trước khi cho đổi. Số dư âm do thu hồi điểm đã tiêu được hiển thị. Đơn lịch sử thiếu chứng từ cần đối chiếu. Đã so đủ 57 refs ASM2. |

Xem [quy tắc, migration và trình tự ghi sổ](../architecture/adr/010-loyalty.md).

[PR #38](https://github.com/vohuunghiaah/brewlite_v01/pull/38) với commit `c4ab66d5947b86b513031fca1ef6f4f371543b97` có [CI theo commit](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47675887909). Lần CI trước phát hiện bài test chỉnh size chọn chung mọi combobox trong giỏ. Đã gắn thao tác vào tên truy cập Size và chạy lại Chromium thành công.

## Tra giao dịch và phê duyệt hoàn tiền

| Hạng mục | Kết quả |
|---|---|
| Trước thay đổi | Đã có bồi hoàn tự động khi có xung đột hoặc thu muộn. Thiếu phê duyệt hoàn tiền cho khoản bán hợp lệ. |
| API | GET /store/transactions phân trang và lọc theo số đơn. POST /store/transactions/:id/refund ghi quản trị, lý do và UUID. Khoản cần hoàn lấy từ payment. Lịch sử khách hiển thị yêu cầu đang đối soát hoặc bị từ chối. |
| Database | StoreRefunds1796516400000 lưu phê duyệt, khóa cổng, kết quả, thời gian và tiền đã hoàn trên đơn. Chỉ một yêu cầu đang xử lý hoặc thành công cho mỗi khoản thu. |
| Quyền và giao diện | Chỉ ADMIN có quyền tra cứu, phê duyệt. /store yêu cầu xác nhận số tiền cụ thể. Nhân viên không thể nhận hoặc bắt đầu pha khi có yêu cầu mở. |
| Kiểm chứng | Hai quản trị gửi đồng thời chỉ có một khoản hoàn 30.000 đ. Đơn trước pha chuyển CANCELLED, không cộng ngược nguyên liệu đã xuất. Đơn đã giao giữ COMPLETED sau hoàn. Chromium tra đơn, nhập lý do và xác nhận hoàn. Mô phỏng yêu cầu bền vững chờ cổng, cổng từ chối và yêu cầu mới thành công. Lịch sử, actor, giấy xác nhận hoàn và bút toán BrewPoints khớp. |
| Hồi quy | 151/151 API, 80/80 web component, 14/14 web unit. Build, lint đạt. API còn tám cảnh báo kế thừa. Chạy thêm luồng giỏ tài khoản bằng Chromium và luồng đổi điểm/hoàn điểm qua API quản trị. |
| Tệp | Payments module, worker hoàn tiền, store-operations, order entity, timeline, TransactionPanel, AccountScreen, OrderHistory, migration, Postman và hai bài E2E về điểm/hoàn tiền. |
| Giới hạn | Chỉ hoàn toàn bộ, trước pha hoặc sau bàn giao. Cổng sandbox trong thử nghiệm. Kho thực tế phải kiểm kê nếu cần nhập lại nguyên liệu. Có 57 refs ASM2 khớp bản ghi ban đầu. |

Xem [trình tự phê duyệt, đối soát và xác nhận](../architecture/adr/011-store-refunds.md).

## Nhà cung cấp và phiếu nhập

| Hạng mục | Kết quả |
|---|---|
| Trước thay đổi | Phiếu nhập có số lượng và giá vốn nhưng thiếu nguồn giao và mã chứng từ. |
| Migration và API | Suppliers1796516500000 thêm suppliers, supplier_changes và thông tin nguồn trên phiếu. GET/POST /inventory/suppliers, PUT /inventory/suppliers/:id. POST /inventory/ingredients/:id/movements nhận supplierId và invoiceReference trên phiếu nhập. |
| Luồng quản trị | Tạo, cập nhật hoặc ngừng giao trong phần Kho nguyên liệu. Nhà cung cấp và số chứng từ hiển thị trên lịch sử phiếu với tên lúc giao hàng. |
| Kiểm chứng | Qua Chromium, nhập 1,5 l với giá 45.000 đ tạo số dư 1.500 ml và giá vốn 30 đ/ml. Sau đổi tên và ngừng giao, thử lại trả đúng phiếu cũ. Đổi chứng từ khi dùng lại khóa, nhập mới từ nhà cung cấp ngừng giao và sửa trên phiên bản cũ đều bị từ chối. Khách chưa đăng nhập nhận 401, nhân viên nhận 403. PostgreSQL ghi đủ hai sự kiện quản trị. |
| Hồi quy | 151/151 API, 80/80 web component, 14/14 web unit. Build và lint của hai ứng dụng thành công. API còn tám cảnh báo kế thừa. Dữ liệu nhà cung cấp, công thức và tồn thực tế chờ quản trị nhập. |
| Tệp và phạm vi | Module inventory, migration, InventoryPanel, SupplierPanel, Postman, scripts/e2e-suppliers.mjs và kiểm thử Compose. Các phiếu cũ giữ nguyên được nguồn đã ghi nhận. 57 refs ASM2 khớp bản ghi Phase 0. |

Xem [quy tắc ghi nhận nhà cung cấp và chứng từ](../architecture/adr/012-suppliers.md).

[PR #38 · BrewPoints](https://github.com/vohuunghiaah/brewlite_v01/pull/38) tại `64fb8bf` đạt bốn [job CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47676344839). Hai bộ chọn Chromium cho size và mã ưu đãi đã được gắn tên truy cập cụ thể sau khi giỏ có thêm tùy chọn đổi điểm.

[PR #39 · Hoàn tiền](https://github.com/vohuunghiaah/brewlite_v01/pull/39) tại `7a4393ca5ae8708b7342062e236007e2e5006445` đạt bốn [job CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47676359680). [PR #40 · Nhà cung cấp](https://github.com/vohuunghiaah/brewlite_v01/pull/40) tại `2f81ad5336c2bc2f533fc3458768fa55e7fc7084` có [kết quả CI theo commit](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47676653422).

## Danh mục món và giá bán

| Hạng mục | Bằng chứng |
|---|---|
| Hiện trạng | Khách lọc món theo từ khóa trong tên, quản trị chưa có trang sửa giá. Seed tìm theo tên có thể tạo lại món sau khi đổi tên. |
| Dữ liệu | ProductCatalog1796516700000 thêm nhóm món, liên kết sản phẩm, ánh xạ nguồn seed và lịch sử danh mục. Cả 20 migration chạy được trên PostgreSQL trống. Hai lần seed cách nhau bởi thao tác đổi tên vẫn giữ đúng 15 món, đủ liên kết nhóm và khả năng bán bằng 0. |
| API và giao diện | GET, POST /catalog/categories và PUT /catalog/categories/:id. POST /catalog/products, PUT /catalog/products/:id, GET /catalog/changes. Trang cửa hàng cho quản trị sửa giá, tên, ảnh, nhóm và trạng thái. Bộ lọc khách dùng nhóm lưu trong cơ sở dữ liệu. |
| Kiểm thử | Chromium tạo nhóm và món mới, bán thử 30.000 đ rồi đổi giá thành 35.000 đ. Giỏ báo đổi giá, đơn cũ còn 30.000 đ và lịch sử lưu đúng người sửa. Từ chối sửa từ phiên bản cũ, ẩn nhóm đang dùng và tên trùng chữ hoa tiếng Việt. Khách chưa đăng nhập nhận 401. Nhân viên và khách không có quyền quản trị nhận 403. |
| Hồi quy | 151/151 API, 80/80 web component, 14/14 web unit. Build và lint của hai ứng dụng đạt. API còn tám cảnh báo lint kế thừa. Đã so 57 refs nguồn với Phase 0. |
| Tệp | Module products, migration, CatalogPanel, HomeScreen, MenuScreen, trang thực đơn, scripts/e2e-product-catalog.mjs, scripts/test-compose.mjs và bộ request Postman. |
| Còn lại | Quản lý phụ thu size/topping và danh bạ người dùng. Công thức và số kiểm kê thực tế do quản trị nhập trước khi mở bán. |

Xem [quyết định thiết kế và sơ đồ dữ liệu danh mục](../architecture/adr/014-product-catalog.md).

[PR 42 · Danh mục](https://github.com/vohuunghiaah/brewlite_v01/pull/42) tại `f1fe87970cb6ba0f9ffdd540816cafbdd3cd8c2a` đạt cả bốn [job CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47678152780).

## Danh bạ nhân viên và khách hàng

| Hạng mục | Kết quả |
|---|---|
| Trước thay đổi | Đổi quyền yêu cầu biết email chính xác. Quản trị chưa tra cứu được hồ sơ hoặc xem tác giả thay đổi. |
| Triển khai | GET /store/accounts tìm theo tên hoặc email, lọc vai trò, mỗi trang 25 tài khoản. GET /store/accounts/:id trả liên hệ và 50 sự kiện quản trị gần nhất. PUT /store/accounts/:id/profile kiểm tra phiên bản dùng chung với cập nhật hồ sơ của khách. Đổi vai trò xác nhận lại trên UI và kiểm tra vai trò đã đọc. |
| Migration và tệp | AccountDirectory1796516800000 thêm chỉ mục và admin_profile_changes. Module customer, StoreOperationsController, trang /store, AccountDirectory, Postman và scripts/e2e-account-directory.mjs. |
| Kiểm thử PostgreSQL và Chromium | Tra cứu 26 tài khoản thử cho hai trang 25 + 1 ID khác nhau. Quản trị cập nhật tên và điện thoại, khách thấy thông tin mới. Chuyển khách thành nhân viên, token đang dùng mở được hàng đợi. Gửi thông tin hoặc vai trò cũ nhận 409, lịch sử lưu đúng người thao tác. Khách và nhân viên truy cập danh bạ nhận 403, thiếu phiên nhận 401. |
| Hồi quy | 151/151 API, 80/80 web component và 14/14 web unit. Build và lint hai ứng dụng đạt. API có tám cảnh báo lint kế thừa. Đủ 57 refs nguồn trùng baseline. |
| Còn lại | Đối chiếu CI của nhánh, quản trị size/topping, tra cứu audit nhiều nghiệp vụ và quản trị lịch sử các đơn. |

Xem [quy tắc danh bạ và xử lý hồ sơ cập nhật đồng thời](../architecture/adr/015-account-directory.md).

[PR 43 · Danh bạ](https://github.com/vohuunghiaah/brewlite_v01/pull/43) tại `5b6e04734954eda0327d76323887bbf41950e2c3` đạt bốn [job CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47678964325).

## Size, topping và phụ thu

| Hạng mục | Kết quả |
|---|---|
| Trước thay đổi | Size và topping dùng giá cố định trong mã. Giỏ chỉ ghi giá gốc đã xác nhận. |
| Triển khai | MenuOptions1796516900000 giữ cấu hình mặc định hiện có, bổ sung trạng thái, phiên bản và giá phụ thu đã chốt trong giỏ. GET /menu-options cung cấp thực đơn tùy chọn. Quản trị dùng GET /catalog/options, POST /catalog/toppings và PUT /catalog/options/:id. |
| Luồng bán | Size và topping dùng chung giữa màn hình chọn món, sửa giỏ, công thức và tạo đơn. Ngừng bán size loại khả năng pha của size đó khỏi số ly. Đơn đã đặt giữ đơn giá đã chốt. |
| Kiểm chứng | Tạo topping bằng Chromium. Lúc thiếu công thức khả năng pha bằng 0, sau bổ sung công thức đạt 10 ly thử nghiệm. Món 30.000 đ cộng size M 6.500 đ và topping 7.500 đ hiển thị 44.000 đ. Tăng topping lên 8.500 đ, checkout cũ nhận 409. Khách xác nhận lại rồi thu 45.000 đ qua sandbox. Tắt size M đưa món chỉ có công thức M về 0 ly và giữ nguyên lịch sử đơn. |
| Hồi quy | 151/151 API, 80/80 web component, 14/14 web unit, build và lint hai ứng dụng đạt. Tám cảnh báo lint API kế thừa. Kiểm thử trình duyệt giỏ tài khoản và danh mục sản phẩm đạt. 57 refs ASM2 khớp baseline. |
| Tệp | Module products, inventory, cart và orders, UI ProductModal/CartDrawer/menu/store, migration, Postman và scripts/e2e-menu-options.mjs. |
| Còn lại | Tra cứu nhật ký xuyên nghiệp vụ và quản trị lịch sử đơn. Số liệu thật của cửa hàng chờ quản trị cung cấp. |

Xem [quy tắc tính phụ thu](../architecture/adr/016-menu-options.md).

## Tra cứu đơn hàng và nhật ký vận hành

| Hạng mục | Kết quả |
|---|---|
| Trước thay đổi | Hàng đợi chỉ có đơn cần pha hoặc bàn giao. Từng nghiệp vụ có lịch sử riêng, quản trị chưa lọc được sự kiện chung. |
| Triển khai | GET /store/orders lọc theo trạng thái, mã đơn và tên khách. GET /store/orders/:id trả các dòng đã chốt, chiết khấu và hoàn tiền. POST /store/orders/:id/cancel ghi lý do hủy có điều kiện. GET /store/audit hỗ trợ lọc theo nghiệp vụ, người thực hiện và đơn. |
| Dữ liệu và phạm vi | StoreAudit1796517000000 bổ sung admin_order_cancellations, chỉ mục và view store_audit_events dùng 18 nguồn. Hàm hủy dùng chung quy tắc của khách và quản trị. Cửa hàng mở lại được diễn biến đơn từ các sự kiện đã ghi nhận. |
| Kiểm chứng | 31 sự kiện cùng thời điểm trả hai trang 30 + 1, đủ 31 khóa riêng. Trong Chromium, quản trị tìm đơn, ghi lý do, xác nhận hủy và xem lịch sử. Hủy lại cho cùng trạng thái và một bản ghi. Hai đơn mỗi đơn 5 g, một đơn thu tiền và một đơn hủy, kho còn 25 g từ 30 g ban đầu và giữ 0 g. Đơn đã thu không thể hủy. |
| Hồi quy và quyền | 151/151 API, 80/80 web component, 14/14 web unit. Hai build và lint đạt, tám cảnh báo API kế thừa. Chạy web component tuần tự sau lỗi tạo worker trên Windows. Thiếu phiên bị từ chối 401, nhân viên/khách bị từ chối 403. Đã so lại đủ 57 refs ASM2. |
| Tệp | Module orders, customer, StoreHistory, /store, migration, Compose, Postman, scripts/e2e-store-history.mjs. |
| Giới hạn | Kết quả dựa trên nguồn ghi nhận từ khi mỗi nghiệp vụ bắt đầu lưu. Dữ liệu mở bán, thanh toán ngoài sandbox và triển khai thực tế là các điều kiện vận hành riêng. |

Xem [quy tắc truy vết và hủy đơn cửa hàng](../architecture/adr/017-store-history.md).

[PR 44 · Phụ thu](https://github.com/vohuunghiaah/brewlite_v01/pull/44) tại `cd11cd7261693d88e9e12a1e3f84b6ed07f746c4`. Lần CI đầu hoàn thành kịch bản phụ thu rồi hết thời gian đợi thông báo hết hạn biến mất. Kiểm thử khởi động lại cục bộ đã xác nhận thông báo trả HTTP 204 và biến mất, PostgreSQL giải phóng đúng 12 g một lần. Bài kiểm thử nay theo dõi cả phản hồi HTTP và giao diện. [Lịch sử CI](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47679723160).

## Xác nhận cuối

Thông báo hết hạn và màn hình lịch sử là hai phần tử cùng cấp từng dùng chung ID người dùng làm khóa React. Kiểm thử tái hiện bốn cảnh báo trước khi sửa. Khóa riêng cho thông báo loại bỏ cảnh báo. Qua khởi động lại API, Chromium xác nhận đọc thành công, nút biến mất và danh sách chưa đọc rỗng. Kiểm thử tiếp tục bắt buộc HTTP 204 và kiểm tra trên trình duyệt.

- [PR #44](https://github.com/vohuunghiaah/brewlite_v01/pull/44) tại `ba173a561f392cd15ec0de646b6712ea44ce2a60` đạt [4/4](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47682235044).
- [PR #45](https://github.com/vohuunghiaah/brewlite_v01/pull/45) tại `f1b2506d741c09bdbc919cc5a9e108cdefc66e41` đạt [4/4](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47682240801).
