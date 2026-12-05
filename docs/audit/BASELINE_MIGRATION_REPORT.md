# Phase 0 · Báo cáo tiếp nhận BrewLite

Ngày kiểm tra 06/12/2026. Phạm vi gồm toàn bộ cây Git hai repository, phần mềm chạy chính, bộ kiểm thử và cách tách môi trường. Chứng cứ gắn với SHA trong bảng dưới.

| Mốc | Bằng chứng |
|---|---|
| ASM2 chỉ đọc | `45a3de46457a6e45b518a5491a07bb289143a1ed`, 301 tệp. Clone độc lập bằng `--no-checkout`, đọc object Git. Push URL của clone là `DISABLED://read-only`, push mặc định tắt. |
| v01 trên máy ban đầu | `671b222305eb2dfb3f192bbd955aa638a84ef64b`. `git status --short` trống. Tệp môi trường bỏ qua bởi Git của checkout cũ không được nhập vào worktree. |
| v01 trên GitHub trước tích hợp | `a6c0f2a679e34df9287fb392a9f7dc2be2783942`, 133 tệp. Hai commit mới hơn HEAD local. Quyền tài khoản GitHub ở đích là ADMIN. |
| Backup đích | [backup/pre-asm2-a6c0f2a](https://github.com/vohuunghiaah/brewlite_v01/tree/backup/pre-asm2-a6c0f2a) trỏ đúng SHA trước tích hợp. |
| Phạm vi thay đổi | [Diff với backup](https://github.com/vohuunghiaah/brewlite_v01/compare/backup/pre-asm2-a6c0f2a...codex/phase-0-baseline), [PR #25](https://github.com/vohuunghiaah/brewlite_v01/pull/25). Commit tích hợp `a64bd12a16c8cde8f6998d68046ca7ff656619ac`. Sửa shutdown và tách tệp cấu hình tại `92cf2a99a7028f10478d5cfbed95295022b4c126`. |
| Tính toàn vẹn nguồn | So sánh 57 ref Git do `ls-remote` trả về trước và sau khi push vào đích, không có khác biệt. Không chạy lệnh liên quan hạ tầng ASM2. |

## Kết quả đối chiếu

| Thành phần | Quyết định và tác động |
|---|---|
| Ứng dụng và API | Tiếp nhận Next.js, NestJS, DTO, entities, services, controllers, JWT và ownership. Khách xem thực đơn, tùy biến món, tạo đơn, thử thanh toán, xem mã nhận và lịch sử. Catalog mutation được bảo vệ bởi khóa quản trị. |
| Cơ sở dữ liệu | Giữ cả bốn migration và 15 sản phẩm mẫu. TypeORM chạy với `synchronize: false`. Thanh toán dùng transaction, OCC theo sản phẩm, khóa theo giao dịch và worker đối soát. Giỏ hàng hiện nằm trong sessionStorage. |
| Chức năng riêng của v01 | Giữ ảnh dự phòng, URL `/orders`, mã nguồn cũ và tài liệu TASK. Endpoint lịch sử tích hợp trả thêm `loyaltyPointsAwarded`; tài khoản cộng điểm từ các đơn của chính người dùng. Mã pha chế cũ chỉ kiểm tra JWT nên được lưu tham chiếu để phục hồi sau khi có RBAC. Hai mã giảm giá phía client từng thay đổi số hiển thị mà không đổi số tiền server thu; nghiệp vụ định giá chính thức thuộc Phase 7. |
| Kiểm thử | Tiếp nhận Jest, Node test, Supertest, suite PostgreSQL, Playwright, kiểm tra catalog và Postman local. Sửa glob Jest để suite web cũng được chạy dưới worktree có thư mục `.codex` trên Windows. Giữ kiểm tra ảnh bánh khi dùng ảnh cục bộ. |
| DevOps | Dockerfile nhiều stage, Compose dev/test, mẫu staging, Caddy, quality workflow. Các cổng host mặc định là 23000, 23001, 25432. Ảnh và container staging mang tên v01. Trình chạy nghiệm thu tạo volume theo UUID và kiểm tra volume đã được thu dọn. |
| Tài liệu | Lưu SRS, FR/NFR, UC, nguồn và bản render UML, RTM, ADR, hướng dẫn kiểm thử tại `docs/history/asm2`. Screenshot luồng tài khoản/đơn, bằng chứng vận hành cũ và workflow triển khai Lightsail được tham chiếu theo SHA nguồn. Không coi kết quả nghiệm thu ASM2 là kết quả v01. |

[Bảng đối chiếu 301 đường dẫn](ASM2_FILE_INVENTORY.md) · [Quyết định ORM và bảo tồn dữ liệu](../architecture/adr/001-baseline-v01.md)

## Kết quả nghiệm thu

| Bộ kiểm tra | Kết quả |
|---|---|
| API | 131/131 tại bản sửa shutdown, 17 suite (bản tích hợp đầu tiên có 130 ca). Bao gồm kiểm thử khóa, retry, rollback và refund trên PostgreSQL 16.16 độc lập. |
| Web | 14/14 Node test, 80/80 Jest component test. |
| Đồng bộ catalog | 24/24 theo Node test runner, bao gồm nhóm test và ca con. Các thao tác rollback chạy trên dữ liệu thử nghiệm. |
| Môi trường | 9/9 quy tắc kiểm tra môi trường. |
| Khởi động toàn ứng dụng | 1/1 Supertest qua. Lần đầu teardown ghi lỗi worker dùng kết nối sau khi đóng. Sửa lifecycle để chờ lượt đối soát đang chạy, xác minh lại bootstrap và bổ sung regression test. |
| Build và lint | Nest và Next build thành công. ESLint web qua. Oxlint API trả 0, còn cảnh báo về phép spread DTO/entity. |
| An ninh | Gitleaks 8.24.3 quét cây tích hợp không còn finding. Một fingerprint chính xác của ví dụ badge Nest trong lịch sử v01 được chú thích. `npm audit --omit=dev` của hai app báo 0 advisory. |
| CI đã hoàn tất | [Run 47564987446](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47564987446) qua cả 4 job. Chromium qua 14/14 bước, kiểm tra health nhận 200 → 503 → 200 khi dừng và mở lại DB. |
| CI sau sửa shutdown | Cả 4 job qua tại [Run 47565378026](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47565378026). |

## Giới hạn và nợ kỹ thuật

Thanh toán đang mô phỏng. API tạo đơn chưa có khóa chống lặp. Kiểm kho theo số ly trên sản phẩm và trừ khi thanh toán; nhiều món dùng chung nguyên liệu chưa được bảo đảm. Đơn PENDING chưa có hạn 10 phút. Giỏ chưa lưu PostgreSQL. RBAC, quy trình nhân viên, khuyến mãi có hiệu lực, sổ điểm, refund qua nhà cung cấp và báo cáo tài chính cần triển khai. Những màn hình giới thiệu tính năng hoãn trong ASM2 chưa phải chức năng sản phẩm.

Môi trường staging hiện có cấu hình, chưa có bằng chứng triển khai lên máy chủ độc lập. Backup/restore chưa được diễn tập trên hạ tầng triển khai. Chỉ sử dụng database thử nghiệm mới. Việc cắt chuyển dữ liệu cũ cần đối soát và quyền riêng.

**Acceptance Status: PASS** cho Phase 0 tại commit triển khai `92cf2a9`. Các bộ đếm local ở phiên bản này gồm API 131, bootstrap 1, web 94, catalog 24 và an toàn môi trường 9, tổng cộng 259 PASS, 0 FAIL, 0 SKIPPED theo các runner. Browser nghiệm thu 14 bước trên CI được ghi riêng. Cập nhật tài liệu nghiệm thu không thay đổi code thực thi.
