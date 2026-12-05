# Phase 1 · Nghiệm thu phân tích nghiệp vụ

**Acceptance Status: PASS** cho phạm vi phân tích tại commit `4d4ee8a2f613c83ef2d764f6b6971dc34f3a186e`. [PR #26](https://github.com/vohuunghiaah/brewlite_v01/pull/26) · [CI của commit](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47565783614)

**Mục tiêu và hiện trạng.** ASM2 có RTM nhưng hoãn luồng nhân viên, khuyến mãi, loyalty và idempotency khi tạo đơn. Bản v01 cũ có đường chuyển trạng thái chỉ xác thực JWT. Mốc Phase 0 đã giữ mã tham chiếu, dùng TypeORM cho runtime mới và có kiểm thử thực.

**Bàn giao.** [Ma trận đối chiếu](../product/BASELINE_TRACEABILITY.md) ghi lớp dữ liệu, API, UI, bằng chứng test và lỗ hổng theo actor. [Product Backlog](../product/PRODUCT_BACKLOG.md) phân mức P0–P3. [Milestone Plan](../product/MILESTONES.md) có sơ đồ phụ thuộc, cổng nghiệm thu từng phase và đủ 28 ca bắt buộc. Các file trên cùng biên bản này là phạm vi thay đổi.

**Review và kiểm thử.** Đối chiếu file nguồn và ma trận lịch sử; xác minh liên kết tương đối tồn tại và dải ca 1–28 liên tục. Rủi ro quyền, cô lập tài khoản, vòng đời giữ chỗ, hoàn tiền muộn và kiểm soát giao dịch được gắn backlog cụ thể. Phase này chỉ thay tài liệu. Không phát sinh schema, API hay thay đổi UML runtime. CI và kết quả regression tham chiếu theo run gắn SHA trên.

**Giới hạn.** Các ngưỡng vận hành thật và hợp đồng nhà cung cấp sẽ cần thông tin của cửa hàng trước khi cắt chuyển. Bước tiếp theo là nền quyền, sổ kho nguyên liệu và công thức.
