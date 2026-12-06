# Triển khai, giám sát và khôi phục BrewLite v01

## Tách biệt môi trường

| Môi trường | Cấu hình và mục đích |
|---|---|
| Phát triển | docker-compose.yml, tệp .env.v01.local riêng, web 23000 và API 23001. Dùng PostgreSQL v01 riêng. |
| Kiểm thử | scripts/test-compose.mjs tạo dự án ngẫu nhiên, database mới, Mailpit, Chromium và thông tin xác thực tổng hợp. |
| Staging | compose.staging.yml, Caddy 28080 và 28443 chỉ trên loopback. Web và API dùng ảnh runner đã build, PostgreSQL chỉ ở mạng Compose. |
| Production | Chưa cấp đích triển khai. Dùng ảnh runner cùng digest đã nghiệm thu, mạng và kho bí mật mới, cấu hình tên miền và chứng chỉ riêng được phê duyệt. Không dùng volume, domain, máy ảo hoặc thông tin đăng nhập của ASM2. |

## Diễn tập tự động

Job **Isolated staging and HTTPS recovery** chạy trên máy Linux GitHub riêng. Xem [kịch bản](../../scripts/rehearse-staging.sh). Không đẩy ảnh lên registry. Tên dự án ngẫu nhiên, kiểm tra mô hình Compose trước khi khởi động. Hai ảnh production được gắn SHA, không bật thanh toán. Kiểm tra Caddy bằng CA nội bộ của đúng lần chạy. Thử mất PostgreSQL, yêu cầu cảnh báo 503, khôi phục, dừng API và kiểm tra lại sau khi khởi động. Chỉ dọn volume thuộc dự án diễn tập tạm. Kiểm thử phục hồi bản dump chạy ở job Compose riêng với dữ liệu tổng hợp.

## Chuẩn bị staging bền vững

Từ checkout v01 sạch ở SHA đã duyệt, chuẩn bị tệp .env.v01.staging.local ngoài kiểm soát phiên bản. Dùng thư mục riêng có quyền truy cập giới hạn. Đặt POSTGRES_DB và POSTGRES_USER có tiền tố brewlite_v01_staging, POSTGRES_PASSWORD và JWT_SECRET độc lập, ngẫu nhiên ít nhất 32 byte. Cấu hình FRONTEND_URL=https://localhost:28443, DOMAIN=localhost, CADDY_HOSTS=localhost và PAYMENT_PROVIDER=disabled. Mật khẩu khôi phục cần máy SMTP riêng với RESET_MAIL_HOST, RESET_MAIL_PORT, RESET_MAIL_FROM, RESET_MAIL_USER, RESET_MAIL_PASSWORD và RESET_TOKEN_SECRET. Nếu chưa có thì không quảng bá khả năng gửi thư thật.

Dùng terminal sạch và Docker context đã xác nhận thuộc v01. Ví dụ shell dưới đây tạo hai ảnh cục bộ và chạy riêng staging trên máy mới. Không áp dụng lên môi trường có dữ liệu trước khi sao lưu và soát migration.

```sh
set -eu
sha=$(git rev-parse HEAD)
export API_IMAGE_REF=brewlite-v01-staging-api:$sha
export WEB_IMAGE_REF=brewlite-v01-staging-web:$sha
docker build --target runner -t "$API_IMAGE_REF" apps/api
docker build --target runner --build-arg NEXT_PUBLIC_API_URL=/api -t "$WEB_IMAGE_REF" apps/web
stage() { docker compose --env-file .env.v01.staging.local -p brewlite-v01-staging -f compose.staging.yml "$@"; }
stage config --quiet
stage up -d --wait --wait-timeout 180
stage ps
stage cp caddy:/data/caddy/pki/authorities/local/root.crt ./v01-local-root.crt
RELEASE_ORIGIN=https://localhost:28443 RELEASE_CA=./v01-local-root.crt node scripts/probe-release.mjs
```

Dùng trực tiếp địa chỉ HTTPS kèm cổng 28443. Chỉ tin CA thử trong phạm vi công cụ kiểm tra. Không bỏ qua kiểm tra TLS. Không sao chép khóa riêng của CA. API áp dụng migration khi khởi động. Không tự sinh danh mục thử trên ảnh production. Cần tài khoản quản trị đầu tiên được người vận hành xác minh và cấp quyền trên database v01 riêng. Chỉ nhập danh mục, công thức và tồn sau kiểm kê. Không bật nhận tiền khi chưa tích hợp nhà cung cấp thật.

## Giám sát và xử lý

Chạy scripts/probe-release.mjs với RELEASE_ORIGIN là nguồn HTTPS cần kiểm tra. Chỉ đặt RELEASE_CA cho CA nội bộ. Kết quả JSON có thời điểm, thời lượng và trạng thái từng tuyến. Mã thoát khác 0 phát cảnh báo CI. Chưa cấu hình gửi cảnh báo ra dịch vụ bên ngoài.

- Mất HTTPS hoặc không thấy trang chủ thì kiểm tra chứng chỉ, cổng và trạng thái web, caddy. Kiểm tra cùng nguồn /api, tránh trỏ trình duyệt tới localhost của máy khách.
- /health và /api/health trả 503 thì ngừng nhận lưu lượng mới, kiểm tra db, kết nối API, dung lượng và migration. Khôi phục db và chờ hai tuyến trả 200 trước khi tiếp tục.
- Đơn giữ quá hạn thì truy vấn GET /operations/orders/expiry bằng quyền quản trị. Xem số đơn đến hạn và độ trễ qua nhiều lượt quét 5 giây. Kiểm tra tiến trình, khóa PostgreSQL và lỗi tác vụ. Không cập nhật tay trạng thái phần giữ.
- Khoản thu chưa rõ thì tra theo khóa, đối soát trước khi thử giao dịch khác. Không ghi token, nội dung thư khôi phục hoặc dữ liệu thẻ vào nhật ký xử lý.
- Khi dừng API, cho tác vụ nền hoàn tất, tránh cưỡng bức dừng container. Sau khởi động kiểm tra lại đơn đến hạn, hoàn tiền chờ và các lần thu chưa rõ.

## Sao lưu, khôi phục và quay lui

Ghi lại SHA và digest hiện hành, phiên bản migration, database đích và thời gian trước phát hành. Đặt ENV_FILE trỏ đúng tệp staging, DB_CONTAINER, POSTGRES_USER, POSTGRES_DB và BACKUP_DIR của v01. Chạy `node scripts/backup-db.mjs`. Chỉ tiếp tục khi dump đầy đủ và có bản sao mã hóa, hạn chế quyền đọc ngoài máy chạy. Không tải dump lên artifact CI.

Tạo database thử mới và rỗng trong cụm v01 biệt lập, xác minh tên database bằng current_database(). Khi được phép, sử dụng `node scripts/restore-db.mjs --container <container-v01> --user <user-v01> --db <database-moi> --backup-file <dump.sql> --confirm-restore-database`. Đối chiếu bảng, sequence, view, đơn, phần giữ và dòng tiền với nguồn tại cùng thời điểm ngừng ghi. [Kịch bản kiểm chứng](../../scripts/verify-database-restore.mjs) chỉ dành cho database acceptance cô lập. Chưa có mục tiêu RPO/RTO được cửa hàng duyệt.

Nếu schema tương thích ngược, chuyển API_IMAGE_REF và WEB_IMAGE_REF về cặp ảnh đã duyệt trước đó và thay thế riêng dịch vụ web, api. Giữ nguyên database và volume. Nếu schema không tương thích, ngừng ghi, lưu bằng chứng và chuẩn bị bản sửa tiến hoặc database khôi phục song song. Không tự chạy down migration, xóa volume hoặc ghi đè database. Chỉ chuyển lưu lượng sau khi được duyệt và đã đối chiếu các giao dịch phát sinh sau bản sao lưu.
