# Phase 13 · Diễn tập phát hành độc lập

**Acceptance Status: PASS.** [PR #52](https://github.com/vohuunghiaah/brewlite_v01/pull/52) tại `f310ac0558e7b458573f2860a6defc12b899101f` đạt [5/5 nhóm kiểm tra](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47685832035).

[Diễn tập staging Linux](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47685832035/job/146197010741) xác minh HTTPS bằng CA nội bộ, nhật ký không chứa giá trị thử, 0 migration còn chờ, cảnh báo khi database trả 503 và khởi động lại API. Trang chủ, /health, /api/health và /api/products đều trả 200 ở ba vòng kiểm tra bình thường. Môi trường tạm được dọn khi kết thúc job.

| Hạng mục | Kết quả |
|---|---|
| Mục tiêu | Chứng minh có thể khởi động bản dựng triển khai riêng không phụ thuộc hạ tầng ASM2. |
| Hiện trạng | Compose kiểm thử xác minh dữ liệu nhưng chưa diễn tập hai ảnh runner sau Caddy. Kiểm tra kiểu bổ sung phát hiện 9 lỗi trong fixture và mock kế thừa. |
| Thay đổi | [Quy trình phát hành](../operations/RELEASE.md). Job staging tạo ảnh và tài nguyên tách biệt, kiểm tra cấu hình, TLS, lọc nhật ký, migration, cảnh báo, phục hồi và dừng API. Thêm kiểm tra kiểu và npm audit. |
| Tệp | quality.yml, compose.staging.yml, scripts/rehearse-staging.sh, probe-release.mjs, verify-release-model.mjs và sáu tệp kiểm thử thuộc auth, orders, payments, products. |
| Migration, API, quy tắc, UML | Không thêm migration hoặc sửa hợp đồng. Chỉ cho phép quản trị theo tài khoản trên staging. Sơ đồ triển khai Phase 9 mô tả bộ kiểm thử Compose. |
| Cục bộ | Cấu hình Compose được phân tích qua docker compose config và xác minh tên, cổng, mạng, ảnh, volume. Bash qua kiểm tra cú pháp. tsc --noEmit đạt cả web và API. Sau khi sửa fixture, 155/155 API đạt, 0 thất bại và 0 bỏ qua. Lint API còn 8 cảnh báo kế thừa. |
| Giới hạn | Chưa có đích production, tên miền, cổng thanh toán hoặc SMTP thật được cấp phép. Chưa cấu hình kênh báo động bên ngoài. Không phát hành ảnh lên registry hay tạo tài nguyên cloud. |
