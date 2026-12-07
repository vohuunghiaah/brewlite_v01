# BrewLite v01 · Ghi chú bản ứng viên

Ngày tổng hợp 07/12/2026 theo giờ Việt Nam. Đây là bản đánh giá trước phát hành. Chuỗi PR đang ở trạng thái nháp, chưa tạo bản phát hành production.

## Nhật ký thay đổi

| Giai đoạn | Thay đổi cho người dùng và vận hành |
|---|---|
| 0–1 | Kế thừa ASM2 vào kho v01, xác định phạm vi, yêu cầu và tiêu chí nghiệm thu riêng. |
| 2–5 | Thay số ly nhập tay bằng khả năng pha từ định mức, kho dùng chung và lô. Lưu giỏ theo tài khoản, chống đặt trùng và giữ nguyên liệu trong 10 phút. |
| 6–7 | Thêm quyết toán thử, đối soát, hoàn tiền, mã bàn giao, danh bạ, báo cáo, ưu đãi, điểm thưởng và nhật ký quản trị. |
| 8–9 | Bổ sung ràng buộc, nâng cấp database cũ, kiểm tra khôi phục, mô hình và ca sử dụng có truy vết. |
| 10–12 | Cải thiện trang chủ, lọc quầy và truy cập quản trị. Sửa thông báo hết hạn trùng, giờ đơn lệch múi giờ và nhấn hai lần trước khi nút bị khóa. Giới hạn yêu cầu xác thực và lọc thông tin lỗi. |
| 13–14 | Diễn tập hai ảnh triển khai sau HTTPS, giám sát lỗi database và khởi động lại. Bổ sung OpenAPI, hướng dẫn vận hành và tài liệu sản phẩm. |

## Trước khi nâng cấp

Áp dụng [quy trình phát hành](operations/RELEASE.md). Kiểm tra 24 migration trên bản sao, đối chiếu đơn và giá cũ. Không dùng giá trị stock kế thừa làm tồn nguyên liệu. Sau chuyển đổi, quản trị khai báo định mức và tồn đã kiểm kê theo [hướng dẫn mở bán](operations/MANUAL.md). Không chạy lại dữ liệu mẫu trên cửa hàng thật.

## Giới hạn và lộ trình

1. **Trước mở bán** · Có người chịu trách nhiệm duyệt công thức, số dư, giá vốn và cấu hình lô. Xác minh tài khoản quản trị đầu tiên, SMTP và quy trình xử lý sự cố. Hoàn tất tích hợp nhà cung cấp thanh toán thật với đối soát và hoàn tiền ở môi trường được cấp phép.
2. **Trước production** · Cấp máy chủ và tên miền riêng, chứng chỉ, kho bí mật và nơi lưu backup mã hóa. Xác nhận ngưỡng cảnh báo, thời gian phục hồi và mức chấp nhận mất dữ liệu. Thử quay lui với phiên bản liền trước trên bản sao. Chưa có dịch vụ cảnh báo trực bên ngoài.
3. **An toàn phiên và khả năng tiếp cận** · Đánh giá phương án loại token khỏi localStorage, thu hồi theo thiết bị và chính sách script chặt hơn. Thử với bàn phím, trình đọc màn hình và thiết bị thật trong ca đông khách.
4. **Năng lực vận hành** · Đo tải kéo dài với giỏ độc lập, nhiều công thức chung nguyên liệu và giao dịch đến muộn. Chưa có số liệu dự báo công suất production hay cam kết thời gian phản hồi.

Xem [các kiểm soát bảo mật](architecture/SECURITY.md), [kết quả thử nghiệm](audit/PHASE_12.md) và [biên bản diễn tập](audit/PHASE_13.md).
