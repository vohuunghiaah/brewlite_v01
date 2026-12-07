# Phase 10 · Giao diện BrewLite

**Acceptance Status: PARTIAL.** Phạm vi đầu tiên gồm trang chủ, thực đơn và các điều khiển dùng chung. Còn màn hình vận hành, kiểm tra luồng khách và CI tổng hợp.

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
