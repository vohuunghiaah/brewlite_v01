# ADR 010 · Sổ điểm BrewPoints

Mỗi 10.000 đ thực trả của một đơn bán thành công được một điểm. Phần lẻ bỏ qua. Chương trình đổi điểm có tỷ lệ đồng/điểm do quản trị cấu hình, ban đầu tắt. Đơn chọn một mã khuyến mãi hoặc đổi điểm. Đổi điểm vẫn cần một số tiền dương để đi qua thanh toán. Số điểm và tỷ lệ đã chấp thuận được lưu trên đơn.

| Sự kiện | Bút toán |
|---|---|
| Checkout thành công | REDEEM ghi âm số điểm khách dùng. Nếu thiếu điểm thì rollback cả đơn, nguyên liệu và khóa thử lại. |
| Thanh toán thành công | EARN theo tổng sau giảm. |
| Đơn chưa thanh toán bị hủy hoặc hết hạn | RETURN trả điểm đã dùng đúng một lần. |
| Hoàn tiền đã xác nhận | REVERSE thu hồi điểm đã tích và RETURN trả điểm đã dùng. Nếu khách đã tiêu điểm tích từ đơn được hoàn, số dư có thể âm và lần đổi kế tiếp phải chờ có đủ điểm. |
| Điều chỉnh | ADJUST ghi số điểm, khách, quản trị, lý do và UUID chống lặp. |

Sổ điểm chỉ cho ghi thêm. Số dư theo tài khoản cập nhật trong cùng transaction với từng bút toán. Khóa duy nhất theo đơn và loại bút toán bảo vệ callback lặp. Lệnh điều chỉnh mới không được làm số dư âm. Phiên bản tỷ lệ chặn ghi đè từ màn hình quản trị cũ. Checkout khóa chia sẻ cấu hình tỷ lệ trong lúc xác nhận báo giá.

Khi nâng cấp, chỉ cộng lại đơn lịch sử có trạng thái đã bán và có giao dịch SUCCESS khớp số tiền. Đơn thiếu chứng từ thanh toán cần quản trị đối chiếu trước khi điều chỉnh. Mỗi điều chỉnh để lại lý do trong lịch sử khách nhìn thấy. API lịch sử phân trang theo ID và luôn lấy chủ tài khoản từ phiên đã xác thực.

```mermaid
sequenceDiagram
  actor K as Khách
  participant A as Checkout
  participant D as PostgreSQL
  participant P as Thanh toán
  K->>A: Chọn số điểm và xác nhận số tiền còn lại
  A->>D: Khóa cấu hình, ghi đơn, giữ điểm và nguyên liệu
  alt Thanh toán thành công
    P->>D: Ghi SUCCESS, cộng điểm theo thực trả
    opt Hoàn tiền đã xác nhận
      P->>D: Thu hồi điểm tích và trả điểm đổi của đơn
    end
  else Hủy hoặc hết hạn
    A->>D: Trả điểm và nguyên liệu đã giữ
  end
```
