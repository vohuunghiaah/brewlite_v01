# Phase 12 · Kiểm thử nghiệm thu

**Acceptance Status: PASS.** [PR #51](https://github.com/vohuunghiaah/brewlite_v01/pull/51) tại `864b3bacd1dfef44981085fd70504844203b36aa` đạt [4/4 nhóm kiểm tra](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47685384679).

Trên Linux, 155 kiểm thử API, 1 kiểm thử E2E Jest riêng, 14 đơn vị web và 81 thành phần web đều đạt. Tổng 251 đạt, 0 thất bại, 0 bỏ qua trong bốn bộ này. Kịch bản Compose được tính riêng. [Nhật ký tích hợp](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47685384679/job/146195613466) xác nhận cả hai thứ tự thu và hủy, khôi phục sau mất phản hồi và phục hồi 38 đơn cùng 44 bảng, 27 sequence và 4 view. Đợt 100 yêu cầu cùng khóa trên Linux với 4 CPU logic, 16 GiB RAM cho p50 221 ms, p95 264 ms, p99 269 ms và 355 yêu cầu/giây, tối đa 9 tiến trình chờ khóa trong 22 lần lấy mẫu.

| Hạng mục | Bằng chứng |
|---|---|
| Mục tiêu và hiện trạng | [Ma trận 28 tình huống](../testing/ACCEPTANCE.md). Thiếu kiểm tra hai thứ tự xử lý tranh chấp hủy và thu, phép đo tải cùng khóa và đối chiếu Postman tự động. |
| Vấn đề và sửa lỗi | Hai lần kích hoạt nút cùng lượt xử lý đã phát hai POST trước khi React cập nhật trạng thái. Lần đầu kiểm thử thất bại 2 so với 1. Dùng ref chặn đồng bộ, bỏ chốt trong finally. Vẫn giữ khóa chống lặp trên máy chủ. |
| Kiểm thử sau sửa | 81/81 kiểm thử thành phần web, build và lint web đạt. Hai kịch bản checkout và tranh chấp thu/hủy đạt, 0 lỗi và 0 bỏ qua trong lần chạy lại. Hai lần kích hoạt tạo một POST, ngắt phản hồi 201 rồi tải lại khôi phục đúng đơn. |
| Khóa PostgreSQL | Chờ quan sát hai giao dịch bị chặn trên cùng hàng. Hủy trước trả 200, thu nhận 400 và còn 20 g. Thu trước trả 201, hủy nhận 409 và còn 15 g. Đều giữ 0 g sau xử lý. |
| Đo tải | Windows, Node 24.19.0, 12 CPU logic và 12 GiB RAM, PostgreSQL 16 cục bộ. Sau đợt có 23 đơn trong database. 100 yêu cầu cùng khóa trong 312 ms, 321 yêu cầu/giây, p50 262 ms, p95 300 ms, p99 303 ms. 19 lần lấy mẫu thấy tối đa 9 tiến trình chờ khóa, 0 đơn quá hạn chờ xử lý cuối đợt. Một đơn, một lần giữ. |
| API, UML, migration và quy tắc | Không thay đổi hợp đồng hoặc dữ liệu. Kiểm thử O1, O2, O3 và P1. 94 yêu cầu Postman bao phủ 78 mẫu tuyến và 60 biến môi trường. Không coi kiểm tra tĩnh là chạy toàn bộ Postman. |
| Tệp | menu/page.tsx, scripts/e2e-checkout-intent.mjs, e2e-payment-cancel-race.mjs, verify-postman.mjs, test-compose.mjs, quality.yml, hai tệp Postman, báo cáo và ma trận kiểm thử. |
| Bảo mật và giới hạn | Chỉ dùng tài khoản tổng hợp và database kiểm thử cục bộ. Không lưu giá trị bí mật trong môi trường Postman. Đợt đo ngắn không đủ để cam kết SLO hay suy ra năng lực production. |
