# Giỏ hàng theo tài khoản

Khách có thể chọn size, topping, ghi chú và số lượng trên thực đơn. Trong giỏ, chọn **Sửa món** để đổi lựa chọn, dùng nút tăng giảm, xóa một dòng hoặc xóa toàn bộ. Giỏ khách vãng lai chỉ thuộc tab đang dùng. Khi đăng nhập, các dòng đó được cộng vào giỏ tài khoản đúng một lần. Giỏ cũ ở trình duyệt từ phiên bản chưa lưu chủ sở hữu không được tự gán cho tài khoản đăng nhập tiếp theo.

Sau đăng xuất, mở giỏ sẽ thấy giỏ khách trống. Khi đăng nhập trên một thiết bị khác, ứng dụng lấy giỏ từ PostgreSQL, tính lại giá, kiểm tra trạng thái kinh doanh cùng khả năng cung ứng nguyên liệu và hiển thị thay đổi trong ngăn giỏ. Chọn **Chấp nhận giá mới** sau khi xem giá. Sửa giỏ không giữ kho.

## API

| Thao tác | Yêu cầu và kết quả |
|---|---|
| GET /cart | Bearer JWT, trả revision, items và warnings. Dòng gồm ID bền vững, giá, số lượng, size, topping và ghi chú. |
| PUT /cart | Bearer JWT, revision từ lần đọc, requestId UUID mới và danh sách items. Mỗi dòng có productId, size, toppings, note, quantity. Gửi danh sách rỗng để xóa toàn bộ. |
| Hợp nhất giỏ khách | PUT thêm guestImportId UUID của giỏ khách. Server giữ dấu đã nhập trong transaction của tài khoản để thử lại sau gián đoạn. |
| POST /orders | Gửi thêm cartRevision để yêu cầu checkout giỏ hiện tại. Revision, số lượng, phiên bản giá và nội dung phải khớp. Sau thanh toán PostgreSQL dọn các đơn vị hàng tương ứng với đơn. |
| Xung đột | Hai thiết bị sửa cùng revision với nội dung khác nhau chỉ một lần ghi thành công. Thiết bị còn lại nhận 409 và tải lại giỏ. Cá nhân hóa yêu cầu bằng JWT, server không nhận userId để chọn chủ giỏ. |

## Khi đơn hàng đang chờ

Mỗi dòng giỏ có ID và tổng tích lũy số đơn vị đã thêm. Checkout chụp ID dòng, số đơn vị đã mua và mốc tích lũy. Nếu đặt 2 ly rồi tăng lên 3 trong lúc chờ, khi thanh toán thành công còn 1 ly. Dòng đã xóa rồi thêm lại có ID mới. Đơn không bắt nguồn từ giỏ tài khoản không có dòng để dọn. Tồn kho, trạng thái đơn, xác nhận thanh toán và dọn giỏ cùng commit. Đơn hết hạn giữ nguyên giỏ để khách điều chỉnh và đặt lại.

```mermaid
sequenceDiagram
  actor K as Khách hàng
  participant A as API
  participant D as PostgreSQL
  K->>A: Đọc giỏ theo tài khoản
  A->>D: Đọc dòng giỏ, giá và nguyên liệu
  A-->>K: Giỏ, phiên bản và cảnh báo
  K->>A: Lưu thay đổi với phiên bản đã đọc
  A->>D: Khóa giỏ và so phiên bản
  alt Đúng phiên bản
    D-->>A: Ghi dòng giỏ và tăng phiên bản
    A-->>K: Giỏ đã lưu
  else Thiết bị khác đã sửa
    A-->>K: Yêu cầu tải lại giỏ
  end
```
