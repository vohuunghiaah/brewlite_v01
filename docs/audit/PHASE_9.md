# Phase 9 · Mô hình nghiệp vụ và kiến trúc

**Acceptance Status: PASS.** [PR #47](https://github.com/vohuunghiaah/brewlite_v01/pull/47) tại `6d5ec0aa8ff9f965261b404d0f2cd37a311bb25f` đạt [4/4 nhóm kiểm tra](https://github.com/vohuunghiaah/brewlite_v01/actions/runs/47683183481), gồm Gitleaks, API, web và Compose với PostgreSQL cùng Chromium.

| Hạng mục | Bằng chứng |
|---|---|
| Mục tiêu và hiện trạng | Tài liệu ASM2 không mô tả các giao dịch giữ nguyên liệu, khôi phục phiên đặt, thanh toán muộn hoặc phân quyền quầy hiện hành. |
| Phạm vi | 45 đặc tả với mã yêu cầu, API và liên kết kiểm thử. 12 sơ đồ ca sử dụng, 17 hoạt động, 6 tuần tự, 8 lớp, 3 trạng thái và 6 kiến trúc. Dùng lại 8 ERD từ Phase 8. |
| Triển khai | [Mục lục và danh sách tệp](../uml/README.md), [ADR 018](../architecture/adr/018-uml-traceability.md), apps/api/scripts/class-diagrams.cjs, scripts/verify-uml.mjs, .github/workflows/quality.yml và báo cáo Phase 7–9. |
| Migration, API và quy tắc | Không đổi. Đối chiếu trạng thái đơn, thử thu, hoàn bù, phần giữ và luồng tranh chấp trên PostgreSQL. Phân biệt cổng thử nghiệm với nhà cung cấp thực. |
| Kiểm thử | PlantUML dựng 52/52 SVG, đọc XML thành công. Kiểm tra mã yêu cầu, tên tuyến, 57 liên kết tới tệp kiểm thử và tên ca sử dụng. Đã so nguồn lớp với TypeScript tại bảy miền. |
| Bảo mật | Sơ đồ chỉ chứa vai trò và tên kỹ thuật, không sao chép thông tin đăng nhập. Kiểm tra tĩnh chặn script và foreignObject trong SVG. |
| Giới hạn và việc còn lại | Đối chiếu tuyến và tệp không đo độ bao phủ từng nhánh ngoại lệ. Cần cập nhật bản dựng và tài liệu khi thay đổi hành vi. Không triển khai hoặc cung cấp thông tin vận hành thật. |
