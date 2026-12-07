# ADR 015 · Danh bạ nhân viên và khách hàng

Quản trị có thể tìm tài khoản theo tên liên hệ hoặc email, lọc theo vai trò rồi mở hồ sơ để sửa tên, điện thoại và phân quyền. Để áp dụng ngay quyền mới trên thiết bị đang đăng nhập, API tiếp tục đọc vai trò hiện tại của người dùng từ PostgreSQL ở mỗi yêu cầu có xác thực.

Mỗi trang danh bạ có tối đa 25 tài khoản, sắp theo ID. API chi tiết trả về 50 thao tác quản trị gần nhất. Danh sách chỉ trả về ID, tên, email và vai trò. Điện thoại xuất hiện ở trang chi tiết. Mật khẩu băm, token khôi phục và phiên đăng nhập nằm ngoài dữ liệu trả về.

Thay đổi thông tin liên hệ dùng cùng số phiên bản với trang hồ sơ của khách. Máy chủ ghi thao tác quản trị cùng giao dịch với bản sửa, lưu người thực hiện và những trường đã đổi. Số điện thoại cũ không được sao chép sang nhật ký. Đổi quyền dùng lại cơ chế khóa quản trị và bảng lịch sử của hàng đợi. Giao diện gửi vai trò đã đọc trước khi yêu cầu thay đổi để phát hiện cập nhật đồng thời.

```mermaid
sequenceDiagram
    actor A as Quản trị
    participant S as API cửa hàng
    participant D as PostgreSQL
    A->>S: Tìm tên, email, vai trò
    S->>D: Đọc tối đa 26 dòng để xác định trang tiếp
    S-->>A: Trang 25 tài khoản và con trỏ
    A->>S: Sửa liên hệ kèm phiên bản
    S->>D: Khóa, so phiên bản, ghi hồ sơ và nhật ký
    alt Phiên bản còn hiệu lực
        S-->>A: Phiên bản mới
    else Hồ sơ đã thay đổi
        S-->>A: 409, tải lại tài khoản
    end
```
