# Phase 11 · Bảo mật HTTP và xác thực

**Acceptance Status: PASS.** [PR #50](https://github.com/vohuunghiaah/brewlite_v01/pull/50) tại `55b89b4646236ed3b62aa3281adf77d59733cca6` đạt [4/4 nhóm kiểm tra](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47684853192). Caddy xác thực được cấu hình lọc nhật ký. Các giới hạn vận hành được ghi riêng phía dưới.

| Hạng mục | Kết quả |
|---|---|
| Hiện trạng và mục tiêu | Chưa giới hạn đăng nhập liên tiến trình. Tác vụ nền có thể ghi nguyên văn lỗi. Thiếu tiêu đề bảo vệ khi truy cập trực tiếp web và API. |
| Thay đổi | [Kiểm soát và giới hạn](../architecture/SECURITY.md), [ADR 020](../architecture/adr/020-credential-throttling.md). Bổ sung giới hạn HTTP 429 và Retry-After cho đăng nhập, đăng ký, đặt lại mật khẩu. Không thay đổi cấu trúc DTO hoặc quyền nghiệp vụ. |
| File | http-security.ts và spec, main.ts, prepare-database.ts, order-expiry.worker.ts, payments-recovery.worker.ts, next.config.ts, Caddyfile, quality.yml, scripts/e2e-http-security.mjs, test-compose.mjs và tài liệu. |
| Migration và UML | Dùng lại bảng recovery_request_limits với khóa HMAC có tiền tố riêng. Không thêm migration hoặc đổi lớp nghiệp vụ. |
| Kiểm thử | 155/155 API trên PostgreSQL. Build, lint API và web đạt với tám cảnh báo API kế thừa. 12 lần đăng nhập đồng thời cùng email trả 10 lần 401 và 2 lần 429. Khách khác vẫn truy cập được. Kiểm tra tiêu đề web và API, CORS, DTO, từ chối cookie và webhook có chữ ký đạt. |
| Bảo mật | npm audit --omit=dev tại API, web và scripts báo 0 phát hiện tại thời điểm kiểm tra. Không kết luận về phụ thuộc phát triển. |
| Còn lại | Hạn mức mạng dùng chung khi sau proxy. Chưa dùng nonce cho script của Next.js. Đăng xuất là cục bộ, JWT còn hạn lưu tại trình duyệt. Không có refresh token hay nhà cung cấp thanh toán production. |
