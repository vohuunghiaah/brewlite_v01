# BrewLite v01

BrewLite giúp khách chọn đồ uống, đặt món và theo dõi giờ nhận tại cửa hàng. Nhân viên xử lý đơn trên màn hình pha chế. Quản trị viên quản lý thực đơn, định mức theo cỡ và topping, tồn nguyên liệu, nhân sự, ưu đãi, điểm thưởng và giao dịch.

**Trạng thái phát hành** · Bản ứng viên đã diễn tập trên staging HTTPS biệt lập. Thanh toán hiện dùng sandbox trong kiểm thử và mặc định tắt trong cấu hình triển khai. Chưa phát hành production. Mười lăm món mẫu có số ly bán được bằng 0 cho đến khi quản trị cung cấp công thức và số dư thực tế.

[Hướng dẫn mở bán](docs/operations/MANUAL.md) · [Yêu cầu và truy vết](docs/product/PRODUCT.md) · [API](docs/api/README.md) · [Kết quả kiểm thử](docs/audit/PHASE_12.md) · [Ghi chú phát hành](docs/RELEASE_NOTES.md)

## Chạy tại máy phát triển

Cần Node.js 24 và Docker Compose. Sao chép .env.example thành .env.v01.local trong checkout riêng. Chọn tên database và người dùng riêng cho v01. Giữ hai nhóm POSTGRES và DATABASE đồng nhất. Tạo giá trị mới, khác nhau cho mật khẩu database, JWT_SECRET và khóa danh mục phát triển bằng lệnh sau cho từng bí mật.

```sh
node -p "require('node:crypto').randomBytes(48).toString('hex')"
```

Khởi động từ thư mục gốc.

```sh
docker compose --env-file .env.v01.local up --build -d --wait
```

Mở [trang chủ](http://localhost:23000/), [thực đơn](http://localhost:23000/menu), [quầy](http://localhost:23000/store) hoặc [readiness](http://localhost:23001/health). PostgreSQL phát triển dùng loopback 25432. Ứng dụng tự chạy migration. Chỉ môi trường phát triển và kiểm thử tạo danh mục mẫu. Xem [sổ tay vận hành](docs/operations/RELEASE.md) khi chuẩn bị staging.

## Chạy thử luồng mua hàng mà không mở bán

Trên Node.js 24, chạy từ thư mục gốc. Cần Chrome, Edge hoặc Chromium của Playwright. Nếu máy chưa có trình duyệt, chạy `node scripts/node_modules/playwright/cli.js install chromium --only-shell` sau khi cài phụ thuộc.

```sh
npm ci --prefix apps/web
npm ci --prefix scripts
npm run demo:checkout
```

Lệnh trên build giao diện Next.js và chạy [kịch bản trình duyệt](scripts/demo-checkout.mjs) trên loopback, với hai kích thước 1366 × 900 và 390 × 844. Có thể cần mạng khi cài gói và build phông chữ. Nếu đã build đúng phiên bản, chỉ cần chạy `node scripts/demo-checkout.mjs`. Mỗi lần chạy lưu 10 ảnh trong thư mục riêng `test-results/checkout-demo-*`, in đường dẫn rồi đóng trình duyệt.

- Dữ liệu **mô phỏng trong trình duyệt**: bốn món, trong đó một món hết hàng. Kiểm tra thanh điều hướng, lọc theo tình trạng bán, tìm kiếm, đặt lại bộ lọc và nhóm món. Đặt một ly, kiểm tra chỉ tạo một đơn, đổi phương thức bằng bàn phím và đóng bằng Escape.
- Sau phản hồi chờ đối soát, tải lại trang với giỏ đã trống. Mở lại đơn, kiểm tra số tiền và phương thức ban đầu, gửi lại với cùng khóa, xem vé. Giao diện không coi việc mất phản hồi là thất bại.
- Không cần tài khoản thật, Docker, API chạy riêng hay PostgreSQL. Demo không ghi vào kho và không chứng minh tính đúng của giao dịch phía máy chủ. Dùng bộ nghiệm thu Compose bên dưới cho kiểm tra tích hợp.

Trong ứng dụng, lần thanh toán chưa rõ kết quả giữ khóa riêng theo tài khoản và đơn trong tab hiện tại. Nếu tắt bộ nhớ phiên, ứng dụng chỉ giữ khóa khi trang còn mở. Kiểm tra lịch sử trước khi thử lại ở tab khác. Khi đăng xuất, chuyển tài khoản ở tab khác hoặc phiên hết hạn, giao diện bỏ thông tin của phiên cũ. Để tìm lại đơn, đăng nhập đúng tài khoản và mở **Lịch sử**.

## Kiểm tra thay đổi

```sh
npm ci
npm ci --prefix scripts
npm run lint
npm run build
node apps/api/scripts/openapi.cjs --check
node apps/api/scripts/class-diagrams.cjs --check
node scripts/verify-uml.mjs
node scripts/verify-postman.mjs
node scripts/node_modules/playwright/cli.js install chromium --only-shell
node scripts/test-compose.mjs --quality
```

Bộ nghiệm thu tạo môi trường tạm riêng. Không dùng thông tin đăng nhập hoặc dữ liệu cửa hàng cho kiểm thử. Trên Linux có thể cần cài thư viện hệ thống của Chromium với --with-deps. [Chiến lược và 28 tình huống bắt buộc](docs/testing/ACCEPTANCE.md) mô tả kiểm thử giao dịch, bảo mật và tải.

## Bản đồ dự án

| Khu vực | Tài liệu |
|---|---|
| Sản phẩm | [Tầm nhìn, đặc tả và quy tắc](docs/product/PRODUCT.md) · [Backlog](docs/product/PRODUCT_BACKLOG.md) · [Mốc và phụ thuộc](docs/product/MILESTONES.md) |
| Khách và cửa hàng | [Sổ tay theo vai trò](docs/operations/MANUAL.md) · [Giỏ hàng](docs/product/CART.md) · [Kho và công thức](docs/product/INVENTORY.md) |
| Kiến trúc | [52 sơ đồ và 45 ca sử dụng](docs/uml/README.md) · [Quyết định kiến trúc](docs/architecture/adr) · [Bảo mật](docs/architecture/SECURITY.md) |
| Dữ liệu | [Mô hình và 8 ERD](docs/architecture/database/MODEL.md) · [Từ điển dữ liệu](docs/architecture/database/DICTIONARY.md) |
| Tích hợp | [OpenAPI 3.1](docs/api/openapi.json) · [Postman](postman) · [API và lỗi](docs/api/README.md) |
| Vận hành | [Triển khai, cảnh báo, sao lưu và khôi phục](docs/operations/RELEASE.md) · [Diễn tập staging](docs/audit/PHASE_13.md) · [Nghiệm thu theo phase](docs/audit) |

Mã chạy hiện hành nằm trong apps/api và apps/web. BrewLite phát triển từ ASM1 và ASM2. Các thư mục frontend, backend và docs/history/asm2 lưu tài liệu hoặc mã tham chiếu trước tích hợp. [Báo cáo tiếp nhận](docs/audit/BASELINE_MIGRATION_REPORT.md) và [bảng đối chiếu tệp](docs/audit/ASM2_FILE_INVENTORY.md) ghi nguồn gốc và ngoại lệ.

Hồ sơ Scrum của Sprint 1 gồm [backlog](docs/scrum/product-backlog.md), [kế hoạch](docs/scrum/sprint-01.md), [tiến độ](docs/scrum/sprint-01-progress.md), [tiêu chí hoàn thành](docs/scrum/definition-of-done.md) và [bảng theo dõi](docs/scrum/github-project-tracking.md).
