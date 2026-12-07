# Bảo mật BrewLite v01

## Phạm vi kiểm soát

| Rủi ro | Biện pháp và cách kiểm tra |
|---|---|
| Đoán mật khẩu | [ADR 020](adr/020-credential-throttling.md). Chạy scripts/e2e-http-security.mjs trên API thử nghiệm. Đổi chữ hoa, dấu cách, dấu gạch cuối và tiêu đề chuyển tiếp không tạo hạn mức email mới. |
| Phiên | JWT HS256 có exp và sub, bí mật tối thiểu 32 byte, kiểm tra lại vai trò và phiên bản tài khoản. bcrypt độ khó 10, nhận tối đa 72 byte UTF-8. Thử token hết hạn, sai chữ ký và tài khoản lạ trong auth.e2e.spec.ts. Liên kết đặt lại mật khẩu dùng fragment, mã có hạn và chỉ dùng một lần. |
| Quyền đối tượng | Người gọi không được chọn chủ giỏ hoặc chủ đơn qua DTO. Truy vấn gắn với ID đã xác thực. Kịch bản account-cart, order-expiry, store-queue, account-directory và store-history kiểm tra chéo tài khoản và vai trò. |
| Dữ liệu đầu vào và SQL | ValidationPipe chuyển kiểu, chỉ nhận trường được khai báo và từ chối trường thừa. Dùng tham số cho giá trị SQL. Không ghép dữ liệu người dùng vào câu lệnh, bộ lọc sắp xếp hoặc tên bảng. Khi thêm tuyến mới cần kiểm tra cả kiểu, biên số lượng và kích thước chuỗi. |
| CSRF và CORS | API đọc Bearer từ Authorization, không lấy phiên từ cookie. CORS chỉ cho nguồn cấu hình FRONTEND_URL, tắt credentials. CORS không thay thế kiểm tra quyền. Nếu chuyển sang cookie phải bổ sung biện pháp CSRF trước khi bật. |
| XSS và nhúng trang | React hiển thị dữ liệu dưới dạng văn bản. Web chặn object, base, nhúng khung và đích biểu mẫu ngoài nguồn. API chặn toàn bộ nội dung chủ động. Cả hai đặt nosniff, DENY và no-referrer. Web chưa áp dụng nonce cho script nội tuyến Next.js. Token trong localStorage vẫn có thể bị đọc nếu XSS xảy ra. |
| Thanh toán | Sandbox kiểm tra chữ ký HMAC trên thân gốc, cửa sổ 300 giây, sự kiện trùng và đối chiếu số tiền. Chạy e2e-payment-webhook.mjs. Không nhận hoặc lưu số thẻ, CVV. Không dùng thông tin nhà cung cấp thật trong thử nghiệm. |
| Nhật ký | Bộ lọc lỗi truy vấn chỉ ghi thông báo cố định. Tác vụ hết hạn, đối soát và chuẩn bị database không in thông báo lỗi gốc. Caddy loại bỏ request và tiêu đề phản hồi khỏi nhật ký truy cập. Nhật ký nghiệp vụ quản trị có phân quyền riêng. |
| Phụ thuộc và bí mật | Trong apps/api, apps/web và scripts chạy npm audit --omit=dev. Cổng CI Gitleaks kiểm tra lịch sử bằng cấu hình che giá trị. Không đưa file môi trường, bản sao database hoặc dữ liệu cá nhân vào artifact. |

## Khi nghi lộ thông tin

Khoanh vùng nơi phát sinh, hạn chế truy cập và ghi nhận thời điểm, ID nghiệp vụ cùng phạm vi ảnh hưởng. Không sao chép khóa hoặc JWT vào phiếu xử lý. Quản trị môi trường phải thay khóa bị ảnh hưởng, thu hồi phiên, kiểm tra sự kiện hoàn tiền và đối chiếu nhật ký đã lọc. Luôn thử quy trình trong môi trường độc lập trước khi thay đổi production. Chỉ người có thẩm quyền được thực hiện thao tác trên production.

Đây là bằng chứng kiểm tra trong phạm vi ứng dụng và môi trường thử nghiệm. Chưa kiểm thử xâm nhập độc lập, chưa đánh giá nhà cung cấp thanh toán thật và chưa chứng nhận vận hành production.
