# BrewLite · Tầm nhìn, yêu cầu sản phẩm và đặc tả hệ thống

## Tầm nhìn và phạm vi

Khách biết món nào còn pha được, thanh toán một lần và nhận đúng đồ uống. Quầy biết việc tiếp theo của từng đơn. Quản trị viên có thể truy lại lượng nguyên liệu, khoản thu, lần hoàn và quyết định đổi giá. Đơn vị vận hành trong phiên bản này là một cửa hàng, một kho và một thực đơn. Chưa quản lý chuỗi cửa hàng, giao vận bên thứ ba hoặc thanh toán thật.

## Yêu cầu sản phẩm

| Nhu cầu | Kết quả có thể nghiệm thu |
|---|---|
| Lựa chọn đáng tin cậy | Tìm theo tên, lọc nhóm, hiển thị giá, lựa chọn, số ly và hết hàng. Món thiếu định mức không thể đặt. |
| Mua liên tục qua thiết bị | Giỏ được lưu theo tài khoản. Thay đổi giá cần xác nhận. Khi mất phản hồi, khách tiếp tục đơn đang chờ theo khóa cũ. |
| Không bán vượt kho | Giữ đủ nguyên liệu của toàn giỏ cùng giao dịch tạo đơn. Cùng một định mức có thể dùng cho nhiều món. Không để tổng giữ vượt số dư. |
| Thu đúng và bàn giao đúng | Đơn chưa trả có cửa sổ 10 phút. Lần thu chưa rõ phải đối soát. Chỉ đơn thu thành công vào quầy và chỉ bàn giao sau khi đối chiếu mã. |
| Quản trị có thể kiểm tra lại | Ghi lịch sử thay đổi sản phẩm, kho, phiên bản công thức, quyền, trạng thái, điểm và tiền. Báo cáo tách khoản hoàn và cảnh báo khi thiếu giá vốn. |

## Quy tắc nghiệp vụ và đặc tả

1. Dùng g, ml hoặc cái làm đơn vị cơ sở. Nhập kg hoặc l quy đổi theo hệ số 1.000 trong đúng loại đơn vị. Tồn đầu kỳ và công thức do quản trị cung cấp. Không chuyển tồn ly kế thừa thành nguyên liệu.
2. Với từng lựa chọn, cộng định mức theo nguyên liệu cho cả cỡ và topping. Loại lô hết hạn hoặc không còn đủ hạn cho thời gian giữ. Trừ phần đã giữ và nhu cầu giỏ hiện có. Số phần thêm được là giá trị nguyên nhỏ nhất của tỷ số giữa phần còn dùng được và định mức tương ứng, chặn dưới bằng 0. Quyết định cuối được kiểm tra khi ghi.
3. Không khóa kho lúc sửa giỏ. Cập nhật theo phiên bản và mã yêu cầu. Sau thu tiền chỉ bỏ những đơn vị hàng thuộc lần đặt, bảo toàn phần thêm sau đó.
4. Mỗi khóa đặt gắn một tài khoản và nội dung chuẩn hóa. Cùng khóa khác nội dung trả 409. Giới hạn ba đơn chưa trả còn hạn và 20 khóa đặt mới trong một phút trên mỗi tài khoản. Có thể mua lại hợp lệ bằng phiên mới.
5. Khởi tạo PENDING và HELD cùng giao dịch. Thanh toán thành công đúng hạn chuyển PAID và CONSUMED. Từ chối dứt điểm cho phép thử lại trong hạn cũ. Hết hạn hoặc hủy hợp lệ chỉ giải phóng phần HELD. Thu muộn xử lý hoàn bù. Không tạo phần giữ mới để hợp thức hóa giao dịch muộn.
6. Quầy nhận đơn đã thu, bắt đầu pha, xác nhận sẵn sàng và đối chiếu mã nhận mười ký tự. Không đưa số điện thoại hoặc mã nhận thật vào dữ liệu hàng đợi. Sau hoàn tiền không tự hoàn nguyên liệu đã tiêu hao.
7. Báo giá ưu đãi và điểm là tạm tính. Xác minh lại điều kiện khi đặt. Báo cáo theo ngày Việt Nam, phân biệt tồn hiện tại và hoạt động trong kỳ. Không suy diễn giá vốn thiếu dữ liệu.
8. API xác thực và phân quyền cho từng thao tác. Ghi tiền và số lượng chính xác trong PostgreSQL. Xử lý chồng lấn bằng khóa dòng, giao dịch, khóa chống lặp và ràng buộc. Thời gian quyết định theo cơ sở dữ liệu.

## Ma trận truy vết hiện hành

Mỗi mã trong cột ca sử dụng dẫn tới nhóm đặc tả chứa luồng, điều kiện, API và liên kết kiểm thử. Mã yêu cầu đối chiếu [backlog gốc](PRODUCT_BACKLOG.md). [Ma trận thử nghiệm](../testing/ACCEPTANCE.md) ghi 28 tình huống bắt buộc.

| Yêu cầu | Ca sử dụng hoặc mô hình | Bằng chứng |
|---|---|---|
| IAM-01, CUS-01 | [A1–A4](../uml/use-cases/auth.md), [C1–C4](../uml/use-cases/customer.md) | [Tài khoản](../audit/PHASE_7.md) |
| INV-01, RCP-01, INV-02 | [I1–I5](../uml/use-cases/inventory.md), [R1–R3](../uml/use-cases/recipes.md) | [Kho](../audit/PHASE_2.md) |
| CART-01 | [G1–G4](../uml/use-cases/cart.md) | [Giỏ](../audit/PHASE_3.md) |
| ORD-01, ORD-02 | [O1–O4](../uml/use-cases/orders.md) | [Đặt đơn](../audit/PHASE_4.md) |
| RES-01 | [Phần giữ](../uml/states/reservation.svg), [T3](../uml/use-cases/reports.md) | [Hết hạn](../audit/PHASE_5.md) |
| PAY-01, PAY-02 | [P1–P5](../uml/use-cases/payment.md) | [Thanh toán](../audit/PHASE_6.md) |
| STAFF-01, ADM-01 | [S1–S4](../uml/use-cases/staff.md), [M1–M5](../uml/use-cases/admin.md) | [Quầy](../audit/PHASE_7.md) |
| PROMO-01, LOY-01, BI-01 | [B1–B4](../uml/use-cases/benefits.md), [T1–T2](../uml/use-cases/reports.md) | [Quản trị](../audit/PHASE_7.md) |
| DB-01 | [Mô hình dữ liệu](../architecture/database/MODEL.md) | [Nâng cấp và khôi phục](../audit/PHASE_8.md) |
| DOC-01 | [UML](../uml/README.md), [API](../api/README.md) | [Kiểm tra tài liệu](../audit/PHASE_9.md) |
| UX-01, SEC-01 | [Giao diện](../audit/PHASE_10.md), [Bảo mật](../architecture/SECURITY.md) | [Thử nghiệm bảo mật](../audit/PHASE_11.md) |
| QA-01, PERF-01 | [Kiểm thử](../testing/ACCEPTANCE.md) | [Kết quả](../audit/PHASE_12.md) |
| OPS-01 | [Phát hành và phục hồi](../operations/RELEASE.md) | [Diễn tập](../audit/PHASE_13.md) |
