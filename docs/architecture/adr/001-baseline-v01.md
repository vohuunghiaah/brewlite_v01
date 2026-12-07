# ADR 001 · Một runtime sản phẩm từ hai dòng phát triển

Ngày 06/12/2026. Quyết định áp dụng cho môi trường v01 mới.

**Vấn đề.** Bản đích lưu người dùng và đơn với khóa chuỗi trong Prisma. ASM2 dùng khóa nguyên, TypeORM, migration có phiên bản và thanh toán có phục hồi. Trộn hai bộ entity vào một database sẽ khiến quan hệ và mã đơn không còn nhất quán.

**Quyết định.** Dùng modular monolith trong `apps/api`, Next.js trong `apps/web` và một database PostgreSQL mới. Giữ nguyên bốn migration ASM2. Mọi thay đổi lược đồ tiếp theo có migration riêng. Xem `backend/` và `frontend/` là nguồn tham chiếu cho nghiệp vụ v01 cũ. Branch backup giữ nguyên lockfile, lịch sử và công cụ Prisma của bản đích.

**Bảo tồn nghiệp vụ.** Lịch sử ở `/orders` điều hướng sang màn hình lịch sử đã xác thực. Số điểm tích từ đơn là phần nguyên số tiền đã thanh toán chia 10.000 trên từng đơn, sau đó cộng theo tài khoản. Cơ sở tính là giá chụp tại thời điểm đặt. Chức năng sử dụng/hoàn điểm về sau cần sổ giao dịch có khóa duy nhất, theo Phase 7. Ảnh cà phê, trà và bánh của v01 làm ảnh dự phòng.

**Giới hạn chuyển đổi.** Một bản cài v01 mới khởi tạo rỗng. Muốn chuyển một cơ sở dữ liệu Prisma đang vận hành cần kế hoạch riêng với ánh xạ ID, tài khoản, điểm, thanh toán và kiểm kê trước/sau. Chưa có ủy quyền đọc, di chuyển hoặc ghi dữ liệu thực tế. Không suy ngược số gam nguyên liệu từ số ly tồn trước đây.

**Khả năng quay lại.** Checkout nhánh backup trong một thư mục độc lập để tra cứu hoặc dựng lại bản v01 cũ với dữ liệu thử nghiệm riêng. Bản ASM2 và hạ tầng nộp bài giữ lịch sử độc lập.
