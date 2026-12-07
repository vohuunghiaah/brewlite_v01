# Phase 10 · Giao diện BrewLite

**Acceptance Status: PASS.** Đã xác minh luồng khách, nhân viên và quản trị trong Compose. Kiểm tra vật lý với thiết bị hỗ trợ vẫn nằm ngoài phạm vi thử nghiệm tự động.

- [PR #48](https://github.com/vohuunghiaah/brewlite_v01/pull/48) tại `a23c87039fb518d4728d750aaf4f0e8b9c9c2853` đạt [4/4](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47683871187).
- [PR #49](https://github.com/vohuunghiaah/brewlite_v01/pull/49) tại `66a2f82da9742572577ac270e649f8366eef3044` đạt [4/4](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47684333684). Đối chiếu 57 tham chiếu của ASM2 không có sai khác.

## Trang chủ và thực đơn

| Hạng mục | Kết quả |
|---|---|
| Vấn đề | Nhóm món cố định lệch danh mục, bộ lọc cũ che kết quả từ trang chủ. Thống kê cố định và nội dung đồ án gây nhầm lẫn. Mục đang lọc nằm ngoài vùng nhìn ở 320 px. |
| Giải pháp | Hiển thị nhóm theo dữ liệu máy chủ, ưu tiên món có thể bán, phân biệt rỗng, lỗi và chờ mở bán. Banner dùng ảnh cục bộ. Trang chủ ghi rõ thanh toán thử nghiệm. Chọn nhóm từ trang chủ xóa tìm kiếm cũ. |
| Khả năng tiếp cận | Nút nhóm dùng phần tử button, bộ lọc có aria-pressed, đếm kết quả bằng vùng trạng thái. Tăng kích thước điều khiển và độ tương phản, hỗ trợ giảm chuyển động và viền khi dùng bàn phím. |
| Tệp | HomeScreen.tsx, Header.tsx, MenuScreen.tsx, menu/page.tsx, globals.css, review-fixes.test.tsx, ui-v2-features.test.tsx, scripts/e2e-opening-menu.mjs và test-compose.mjs. |
| API, migration, UML và quy tắc | Không đổi. Liên quan C1 và R1. Không tự điền định mức hoặc tồn đầu kỳ. |
| Kiểm thử | Build, lint, 81/81 kiểm thử thành phần và 14/14 kiểm thử đơn vị web đạt. Chromium đã thử 320, 375, 768, 1024 và 1440 px với 15 món chưa mở bán, chọn nhóm trà còn ba món, tìm rỗng rồi quay lại đủ 15 món. |
| Bảo mật và giới hạn | Trang chủ không in nội dung lỗi nội bộ. Kiểm tra console tách lỗi mạng của máy chủ ảnh bên ngoài. Ảnh món phụ thuộc URL trong danh mục và có phương án hiển thị tên khi ảnh lỗi. |

## Hàng đợi và quản trị

- [Quyết định thiết kế](../architecture/adr/019-storefront-queue.md) ghi nhận lỗi lệch giờ, quy tắc đếm trên trang và hành vi chuyển bộ lọc.
- Thay đổi store/page.tsx, menu/page.tsx, globals.css, store-operations.controller.ts, store-history.controller.ts, e2e-store-queue.mjs và e2e-account-directory.mjs. Giữ nguyên cấu trúc API, không có migration. Điều chỉnh cách đọc createdAt của ba truy vấn tại cửa hàng.
- Trên Chromium 820 px, nhân viên soạn nội dung sự cố, chuyển bộ lọc rồi quay lại vẫn còn nội dung. Đã xác nhận từ chối mã nhận sai, giao với mã đúng, ẩn hàng đợi khi mất quyền. Tài khoản nhân viên không có lối tắt quản trị. Trên màn hình 900 px đã thử lối tắt doanh thu và kho.
- Đã kiểm tra trên PostgreSQL với tiến trình Node chạy giờ Việt Nam. Giờ đặt khớp thời hạn trừ 600 giây. Kịch bản hàng đợi, lịch sử cửa hàng và danh bạ đều đạt. Build và lint hai ứng dụng đạt với tám cảnh báo API kế thừa. 151/151 API, 81/81 thành phần web, 14/14 đơn vị web. Kiểm tra lớp và 52 sơ đồ đạt.
- Chưa đo toàn bộ giao diện bằng công nghệ hỗ trợ trên thiết bị vật lý. Kiểm tra trên Chromium ở kích thước mô phỏng. Số lượng trên quầy phản ánh từng trang, không phải tổng hàng đợi.
