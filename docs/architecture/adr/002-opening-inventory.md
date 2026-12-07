# ADR 002 · Điều kiện mở bán theo nguyên liệu

Ngày 06/12/2026. Chủ sản phẩm xác nhận chưa có bảng công thức và số tồn đầu kỳ cho 15 món. Quản trị viên sẽ nhập trước khi mở bán.

**Dữ liệu ban đầu.** Migration tạo kho và danh sách công thức rỗng. Từng nguyên liệu cần đơn vị cơ sở và số dư được ghi từ phiếu kho; với kiểm kê đầu kỳ, ghi nhận giá mua bằng phiếu nhập khi cần tính giá vốn. Giá trị stock theo ly của ASM2 không có phép biến đổi có căn cứ thành gram, ml hoặc cái. Công thức trong kiểm thử là fixture cho database thử nghiệm riêng.

**Quy tắc.** Mỗi biến thể món/size có dãy phiên bản riêng. Topping có công thức riêng, dùng chung cho các món. Công bố phiên bản mới yêu cầu phiên bản trước khớp dữ liệu server. Phiên bản và định mức đã ghi được giữ lại. Số phần tính được dùng tổng nhu cầu nguyên liệu của cả giỏ, kể cả khi một nguyên liệu xuất hiện ở nhiều công thức. Thành phần thiếu công thức, nguyên liệu ngừng dùng hoặc không đủ khả dụng làm số phần tương ứng bằng 0.

**Phạm vi áp dụng.** API xem trước và màn hình quản trị đã áp dụng quy tắc. Bản ghi item mới chụp phiên bản, định mức, giá vốn, tên, đơn vị tại thời điểm insert. Item lịch sử giữ NULL khi chưa từng có thông tin công thức. Checkout mới giữ nguyên liệu trong transaction tạo đơn. PostgreSQL ấn định hạn 10 phút và tiêu hao hoặc giải phóng mỗi phần giữ đúng một lần. Chỉ mở bán thật sau khi kiểm tra các luồng đó, nhập công thức và xác nhận kiểm kê.
