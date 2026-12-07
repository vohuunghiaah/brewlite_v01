# Hướng dẫn khách hàng và cửa hàng

## Khách hàng

1. Mở trang chủ, chọn nhóm hoặc **Khám phá thực đơn**. Tìm theo tên. Trạng thái hết hàng không cho thêm nhanh. Nếu thực đơn chưa mở bán, bạn vẫn xem được chi tiết.
2. Chọn **Chi tiết**, cỡ ly, topping và ghi chú. Giỏ hàng hiển thị từng cấu hình riêng. Chọn **Sửa món** để đổi lựa chọn. Khi đăng nhập, giỏ trong tab được nhập vào giỏ tài khoản. Kiểm tra cảnh báo và xác nhận lại giá nếu thay đổi.
3. Nhập thông tin nhận món. Xem tổng tiền sau khi áp dụng mã hoặc đổi điểm nếu đủ điều kiện. Chỉ cần xác nhận đặt hàng một lần. Nếu bị ngắt mạng, mở lại giỏ để tiếp tục đơn đã ghi.
4. Đọc đồng hồ giữ nguyên liệu và kiểm tra số tiền. Phiên bản thử nghiệm không chuyển tiền thật. Nếu bị từ chối, thử lại trong hạn. Nếu chưa rõ kết quả, xem lịch sử thanh toán hoặc đối soát trước khi thao tác lại.
5. Trong **Lịch sử**, mở vé xác nhận để xem tiến độ. Xuất trình mã nhận khi đồ uống sẵn sàng. Không chia sẻ ảnh mã khi chưa nhận. Đơn chưa thu có thể hủy nếu chưa có giao dịch chờ đối soát. Khi hết hạn, đọc thông báo và đặt lại từ giỏ.
6. Trong **Tài khoản**, sửa hồ sơ hoặc đăng xuất khi dùng thiết bị chung. Nếu quên mật khẩu, yêu cầu thư đặt lại, mở liên kết trên thiết bị tin cậy và đặt mật khẩu trong vòng 20 phút. Phiên trước sẽ mất hiệu lực. Luồng này cần cửa hàng đã cấu hình thư.

## Nhân viên

Mở **Tài khoản → Mở hàng đợi pha chế** hoặc /store. Bộ đếm tính trên trang hiện tại. Kiểm tra cảnh báo nguyên liệu và thời điểm cập nhật. Khi báo lỗi tải dữ liệu, dùng **Tải lại** trước khi xử lý một đơn cũ.

- Khi xem một đơn đang chờ pha, đang pha hoặc chờ giao, nhân viên và quản trị có thể chọn **Chuyển trạng thái đơn** ngay trong lịch sử của mình. Quản trị cũng có thể mở đơn trong **Tra cứu và quản lý đơn hàng** và chọn cùng liên kết.
- Chọn **Nhận đơn**, xem cỡ, ghi chú, tùy chọn, số lượng và cách nhận. Nếu người khác đã nhận, kiểm tra trạng thái mới.
- Chọn **Bắt đầu pha** rồi **Pha xong** khi đồ uống sẵn sàng. Dùng **Báo sự cố** để ghi vấn đề thực tế. Không ghi dữ liệu thanh toán hoặc mật khẩu vào ghi chú.
- Đối chiếu đơn và nhập mã khách đưa. Chỉ giao sau khi **Xác nhận giao** thành công. Mã sai giữ đơn ở trạng thái sẵn sàng. Không tự đoán mã. Khi quyền bị thu hồi, đăng nhập lại với tài khoản hợp lệ.

## Quản trị viên trước khi mở bán

**Hiện chưa có công thức hoặc số kiểm kê thật cho 15 món.** Giữ các món chưa đủ điều kiện ở trạng thái không bán được. Danh mục cài sẵn trong phát triển và kiểm thử chỉ giúp đối chiếu. Bản triển khai mới không tự seed danh mục.

1. Đăng nhập bằng tài khoản quản trị đã xác minh. Ở /store, kiểm tra nhóm, món, giá cơ bản, cỡ, phụ thu và topping. Chỉ bật những lựa chọn dự kiến phục vụ. Nếu cần, dùng danh bạ để cấp quyền nhân viên đúng người.
2. Chọn **Kho và công thức**. Tạo nhà cung cấp, nguyên liệu, đơn vị g, ml hoặc cái, ngưỡng cảnh báo và chính sách theo lô. Chọn đơn vị trước khi ghi số dư. Xem thêm [quy tắc kho](../product/INVENTORY.md).
3. Đối chiếu chứng từ với số lượng đếm. Ghi nhập với lượng và tổng giá mua có căn cứ. Với hàng theo lô, khai báo đúng mã lô và hạn dùng. Kiểm kê theo số đếm, không nhập lại cùng một lượng bằng nhiều phiếu. Đối chiếu tồn, giữ, khả dụng và giá vốn. Không dùng tồn ly ASM2 để suy ra số lượng nguyên liệu.
4. Trong **Công thức pha chế**, chọn từng món và từng cỡ được bán, thêm định mức thực tế rồi lưu phiên bản. Lặp lại đối với từng topping. Xem thử lượng cần, khả năng pha và giá vốn. Nếu thiếu công thức hoặc số ly bằng 0, kiểm tra trạng thái thành phần, lô, lượng giữ và lựa chọn.
5. Kiểm tra với tài khoản khách độc lập. So sánh số ly của hai món dùng chung thành phần, thử thay đổi cỡ và thêm topping. Xác nhận giỏ không giữ hàng, đặt đơn có giữ và hủy đơn hợp lệ giải phóng đúng phần đã giữ. Chỉ dùng giao dịch thử ở môi trường được phép.
6. Trước khi nhận tiền thật, xác nhận tích hợp cổng, cơ chế hoàn, đối soát và thông báo đã được phê duyệt. Không dùng kết quả mô phỏng làm biên nhận thật.

## Quản trị trong ca

Ở /store, tra cứu đơn bằng mã hoặc tên. Xem nhật ký trước khi hủy và ghi lý do. Đơn đã thu phải xử lý qua giao dịch. Hoàn toàn bộ chỉ áp dụng cho trạng thái cho phép. Không nhập kho lại một cách tự động sau hoàn. Kiểm tra lịch sử nếu cổng chưa xác nhận.

Trong **Kinh doanh**, chọn ngày báo cáo theo giờ Việt Nam, đối chiếu thực thu, hoàn, giá vốn và cảnh báo thiếu dữ liệu. Kiểm tra mã giảm, tỷ lệ điểm và lịch sử điều chỉnh khi có tranh chấp. Trước khi kết thúc ca, đối chiếu chênh lệch tồn, đơn đang pha, đơn chờ giao và giao dịch chờ đối soát. Sự cố hạ tầng xử lý theo [sổ tay vận hành](RELEASE.md).
