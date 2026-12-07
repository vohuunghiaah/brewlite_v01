# ADR 018 · Kiểm tra tài liệu nghiệp vụ cùng mã nguồn

**Chấp nhận cho v01.** Sơ đồ ASM2 được giữ trong lịch sử. Phạm vi thực thi của API, phân quyền, công thức và quy trình thanh toán đã thay đổi. Người đọc cần mở được sơ đồ ngay trên GitHub và lần theo các đường dẫn trong đặc tả.

Lưu PlantUML và SVG cùng tên. Chia sơ đồ theo mục tiêu, dùng chung mã ca sử dụng giữa tổng quan và chi tiết. Giữ ERD sinh từ catalog PostgreSQL ở một nơi duy nhất. Trích tên lớp, phương thức công khai và phụ thuộc hàm tạo trực tiếp từ cây cú pháp TypeScript của bảy miền API. Đối chiếu mã yêu cầu, tuyến HTTP và liên kết kiểm thử trong CI.

Kiểm tra tĩnh phát hiện đổi tên hoặc thiếu tệp. Tính đúng của điều kiện nghiệp vụ, ngữ nghĩa giao dịch, hướng mũi tên và độ bao phủ của ca kiểm thử vẫn cần được rà soát trong PR. Tác vụ chạy trong NestJS thuộc biên hệ thống. Cổng thanh toán trong sơ đồ nghiệp vụ là vai trò theo hợp đồng, hiện do bộ mô phỏng trong ứng dụng đảm nhiệm.
