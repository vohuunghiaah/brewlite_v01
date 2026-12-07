# Phase 12 · Kiểm thử nghiệm thu

**Acceptance Status: PARTIAL.** Đã chạy kiểm thử tăng cường cục bộ. Chờ kết quả toàn bộ nhánh trên CI.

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
