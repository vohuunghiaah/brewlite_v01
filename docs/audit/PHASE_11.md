# Phase 11 · Bảo mật HTTP và xác thực

**Acceptance Status: PARTIAL.** Chờ kết quả xác thực proxy, kiểm tra bảo mật và hồi quy trên CI.

| Hạng mục | Kết quả |
|---|---|
| Hiện trạng và mục tiêu | Chưa giới hạn đăng nhập liên tiến trình. Tác vụ nền có thể ghi nguyên văn lỗi. Thiếu tiêu đề bảo vệ khi truy cập trực tiếp web và API. |
| Thay đổi | [Kiểm soát và giới hạn](../architecture/SECURITY.md), [ADR 020](../architecture/adr/020-credential-throttling.md). Bổ sung giới hạn HTTP 429 và Retry-After cho đăng nhập, đăng ký, đặt lại mật khẩu. Không thay đổi cấu trúc DTO hoặc quyền nghiệp vụ. |
| File | http-security.ts và spec, main.ts, prepare-database.ts, order-expiry.worker.ts, payments-recovery.worker.ts, next.config.ts, Caddyfile, quality.yml, scripts/e2e-http-security.mjs, test-compose.mjs và tài liệu. |
| Migration và UML | Dùng lại bảng recovery_request_limits với khóa HMAC có tiền tố riêng. Không thêm migration hoặc đổi lớp nghiệp vụ. |
| Kiểm thử | 155/155 API trên PostgreSQL. Build, lint API và web đạt với tám cảnh báo API kế thừa. 12 lần đăng nhập đồng thời cùng email trả 10 lần 401 và 2 lần 429. Khách khác vẫn truy cập được. Kiểm tra tiêu đề web và API, CORS, DTO, từ chối cookie và webhook có chữ ký đạt. |
| Bảo mật | npm audit --omit=dev tại API, web và scripts báo 0 phát hiện tại thời điểm kiểm tra. Không kết luận về phụ thuộc phát triển. |
| Còn lại | Hạn mức mạng dùng chung khi sau proxy. Chưa dùng nonce cho script của Next.js. Đăng xuất là cục bộ, JWT còn hạn lưu tại trình duyệt. Không có refresh token hay nhà cung cấp thanh toán production. |
