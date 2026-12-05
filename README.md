# BrewLite v01

Ứng dụng đặt đồ uống và nhận món tại cửa hàng. Khách có thể chọn món, tùy chỉnh size và topping, đăng nhập, tạo đơn, thử thanh toán và theo dõi lịch sử mua. Cổng thanh toán hiện là bộ mô phỏng có trạng thái trong PostgreSQL.

## Chạy môi trường phát triển

Dùng Node.js 24 và Docker Compose v2. Tạo tệp `.env.v01.local` riêng cho checkout v01 từ `.env.example`. Đặt mật khẩu mới giống nhau cho `POSTGRES_PASSWORD` và `DATABASE_PASSWORD`. Sinh riêng `JWT_SECRET` và `CATALOG_ADMIN_KEY` bằng `node -p "require('node:crypto').randomBytes(48).toString('hex')"` cho từng giá trị.

```sh
docker compose --env-file .env.v01.local up --build -d --wait
```

Mở [thực đơn](http://localhost:23000/menu) hoặc [trạng thái API](http://localhost:23001/health). PostgreSQL phát triển dùng cổng loopback 25432 và volume của dự án Compose `brewlite-v01-local`. API tự áp dụng migration và seed danh mục mẫu ở môi trường phát triển.

## Kiểm thử

```sh
npm ci
npm run lint
npm run build
npm ci --prefix scripts
node scripts/node_modules/playwright/cli.js install chromium --only-shell
node scripts/test-compose.mjs --quality
```

Bộ nghiệm thu Compose tạo database, volume, tên container và thông tin xác thực mới cho mỗi lượt chạy. Trên Linux có thể cần thêm `--with-deps` khi cài Chromium. Khi chạy `npm test` trực tiếp, cấu hình `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` cho database thử nghiệm riêng có hậu tố `_test`. Bộ kiểm thử tạo và thay đổi dữ liệu trong database đó.

## Cấu trúc

- `apps/api` chứa NestJS, TypeORM, bốn migration ASM2 và các module xác thực, danh mục, đơn, thanh toán.
- `apps/web` chứa Next.js cho khách hàng. Đường dẫn `/orders` dẫn vào lịch sử đơn.
- `postman` chứa collection và environment giới hạn ở API local v01.
- `frontend`, `backend` và `docs/TASK-*.md` lưu phần triển khai v01 trước tích hợp để tra cứu. Lệnh chạy chính sử dụng hai ứng dụng trong `apps/`.
- `docs/history/asm2` chứa tài liệu ASM2 tại thời điểm tiếp nhận. Hướng dẫn vận hành trong kho lịch sử chỉ có giá trị tham chiếu.
- [Báo cáo tiếp nhận](docs/audit/BASELINE_MIGRATION_REPORT.md) và [bảng đối chiếu từng tệp](docs/audit/ASM2_FILE_INVENTORY.md) ghi phạm vi, kết quả và ngoại lệ.

Dự án kế thừa ASM1 và ASM2. Quản lý nguyên liệu, giỏ hàng theo tài khoản, giữ chỗ 10 phút và các quy trình vận hành cửa hàng nằm trong lộ trình phát triển.
