# Phase 8 · Mô hình và toàn vẹn dữ liệu

**Acceptance Status: PASS.** Đã kiểm chứng migration, khóa, ràng buộc và dữ liệu kế thừa trên PostgreSQL 16. Trên Linux, CI phục hồi bản sao vào database mới. Cả 44 bảng và 27 sequence khớp nguồn, 4 view truy vấn được và 36 đơn thử nghiệm được bảo toàn.

| Hạng mục | Bằng chứng |
|---|---|
| Mục tiêu và hiện trạng | Sau Phase 7, các bảng nghiệp vụ mới đã có khóa, ràng buộc và lịch sử. Bảng sản phẩm, đơn, dòng đơn và thanh toán kế thừa vẫn cho phép một số giá trị sai khi ghi trực tiếp vào PostgreSQL. |
| Thiết kế | Mô hình gồm 44 bảng và 4 view, có 44 khóa chính và 61 khóa ngoại. Từ điển sinh từ catalog của PostgreSQL. Tám sơ đồ SVG gồm toàn hệ thống và bảy miền, mỗi sơ đồ có nguồn DOT đi kèm. |
| Migration | DomainIntegrity1796517100000 bổ sung 10 ràng buộc và hai chỉ mục. Ràng buộc được PostgreSQL kiểm tra trên các dòng hiện có. Dòng tiền và giá đã chốt được bảo toàn. |
| Kiểm chứng nâng cấp | Tạo database độc lập với bốn migration cũ, một món tồn 17 và đơn hoàn thành 60.000 đ gồm hai món đơn giá 30.000 đ. Áp dụng đến migration 24, chạy lại không còn migration chờ. Trạng thái, giá, tổng tiền và tồn cũ đúng; kho nguyên liệu không phát sinh và khả năng pha bằng 0. |
| Kiểm chứng toàn vẹn | Có đủ 44 khóa chính và mọi constraint đều đã xác thực. 15 lần ghi dữ liệu sai bị chặn gồm giá âm, NaN, tham chiếu sai, sai trạng thái, thiếu đơn cha, sai thành tiền và hoàn vượt tiền đơn. Giao dịch thử được rollback. |
| API và ứng dụng | DTO tạo/sửa qua API máy chủ kiểm tra giá phù hợp với numeric(10,2). Luồng giao diện sử dụng các API nghiệp vụ hiện có. |
| Sao lưu và phục hồi | Script backup dùng pipeline ghi hết dữ liệu và kiểm đầu/cuối bản dump. Restore dùng psql trong một transaction, dừng khi gặp lỗi SQL. Sau các kịch bản bán hàng, CI dừng tiến trình ghi, tạo database đích mới, nạp bản dump rồi so nội dung tất cả bảng, sequence và truy vấn các view. Bản dump thử được giữ ngoài artifact. |
| Hồi quy và bảo mật | 151/151 kiểm thử API trên PostgreSQL, build và lint API đạt. Tám cảnh báo kế thừa. Từ điển chỉ thu metadata về schema. Đã đối chiếu đủ 57 refs ASM2. |
| File thay đổi | Migration, database.ts, DTO sản phẩm, scripts/schema-model.mjs, verify-data-integrity.mjs, verify-database-restore.mjs, verify-schema-upgrade.cjs, test-compose.mjs, backup-db.mjs, restore-db.mjs và docs/architecture/database. |
| Giới hạn | Chưa thực hiện khôi phục dữ liệu thật của cửa hàng. PostgreSQL và Chromium cục bộ chạy độc lập; xác nhận công cụ backup/restore qua job Compose có Docker trên Linux. Việc mở bán vẫn cần công thức và kiểm kê thật. |

[Mô hình, giao dịch và quy tắc lưu trữ](../architecture/database/MODEL.md) · [Từ điển dữ liệu](../architecture/database/DICTIONARY.md) · [Sơ đồ toàn hệ thống](../architecture/database/erd.svg)

[PR #46](https://github.com/vohuunghiaah/brewlite_v01/pull/46) tại `31692251d04ec79b149d7ed0c6d2d3628f3c0323` đạt [4/4 nhóm kiểm tra](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47682244872). [Nhật ký nâng cấp, kiểm tra toàn vẹn và phục hồi](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47682244872/job/146185749314). Đã đối chiếu lại 57/57 tham chiếu Git của ASM2 sau khi CI hoàn tất.
