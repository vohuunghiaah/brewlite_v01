# Phụ thuộc, milestone và tiêu chí nghiệm thu

Các phase trong yêu cầu là phạm vi sản phẩm. Mỗi PR nhỏ có thể đưa vào một phần của phase; chỉ đổi trạng thái toàn phase khi tất cả tiêu chí của phase đó đã có bằng chứng. Mỗi milestone duy trì bước build, lint, kiểm thử hồi quy, kiểm tra quyền, ghi SHA/PR/CI và so lại refs nguồn.

```mermaid
flowchart TD
  P0["0 · Tiếp nhận ASM2"] --> P1["1 · Đối chiếu nghiệp vụ"]
  P1 --> F["8 + 11 · Nền DB, quyền"]
  F --> I["2 · Nguyên liệu, công thức, kho"]
  F --> C["3 · Giỏ hàng theo tài khoản"]
  I --> O["4 · Checkout chống lặp"]
  C --> O
  O --> R["5 · Giữ chỗ và hạn 10 phút"]
  R --> P["6 · Thanh toán và đối soát"]
  P --> B["7 · Vận hành cửa hàng"]
  B --> X["9 + 10 · UML và giao diện hoàn chỉnh"]
  X --> Q["12 · Nghiệm thu hồi quy và tải"]
  Q --> D["13 · Diễn tập staging"]
  D --> H["14 · Bàn giao"]
```

Thiết kế database, quyền, API, UI, test và tài liệu đi cùng từng lát nghiệp vụ. Phase 8–12 kiểm tra lại tính đầy đủ xuyên suốt trước phát hành.

| Milestone / phase | Phụ thuộc và phạm vi PR | Bằng chứng cần có để nghiệm thu |
|---|---|---|
| M0, Phase 0 | Tiếp nhận mã và cấu hình | Hai SHA, backup, bảng phân loại mọi tệp, build hai app, PostgreSQL và browser, zero secret trong cây bàn giao, nguồn giữ nguyên. |
| M1, Phase 1 | Sau M0, truy vết và backlog | Mỗi khoảng trống gắn với lớp yêu cầu, UC, schema, endpoint, UI, test; có độ ưu tiên, người dùng và tiêu chí. |
| M2, Phase 8/11 nền tảng | Sau M1, IAM-01 và DB-01 | Phân vai mặc định an toàn, quản trị cấp quyền riêng; migration chạy trên fixture cũ và DB mới. Giữ nguyên bốn migration lịch sử. |
| M3, Phase 2 | M2, INV-01, RCP-01, INV-02 | Nhập 500 g cà phê, 200 g sữa, 150 g đường; công thức 20/20/10 cho đúng 10 ly. Topping/size đổi định mức. Hai món dùng chung sữa không bán vượt. Có giao diện admin và lịch sử tồn. |
| M4, Phase 3 | M2, nối với M3 khi kiểm tra khả dụng | Hai tài khoản, hai thiết bị, sửa giá/topping khi giỏ đang lưu, logout/login. Không giữ kho khi sửa giỏ. |
| M5, Phase 4 | M3–4, ORD-01/02 | Chứng minh 100 retry chỉ tạo một đơn, cấm đổi payload, tái dùng checkout mở và cho phép lần mua mới. |
| M6, Phase 5 | M5, RES-01 | DB giữ kho cùng transaction, TTL, worker nhiều instance, giữ lịch sử, thao tác tại biên 10 phút và recovery sau downtime. |
| M7, Phase 6 | M6, PAY-01/02 | Sandbox hoặc adapter test xác minh event đến muộn/lặp, số tiền thu/hoàn và reservation nhất quán. Provider thật cần hợp đồng và thông tin xác thực riêng. |
| M8, Phase 7 + hoàn tất Phase 8 | M7, CUS/STAFF/ADM/PROMO/LOY/BI | Mỗi vai trò hoàn thành luồng trên UI và API cùng dữ liệu PostgreSQL. Hoàn tiền, đổi điểm, nhận món đều truy nguyên được. ERD có PK, FK, unique, CHECK, index và chiến lược archive. |
| M9, Phase 9–10 | Các domain thực tế ở M3–8 | 12 nhóm use case; mỗi UC có luồng chính/phụ/lỗi, actor, ràng buộc, API và test. Có activity, sequence cho 6 cuộc đua, state machine và bản render. Kiểm UI thực trên mobile, tablet, desktop theo quyền. |
| M10, Phase 11–12 | M8–9 | Báo cáo bảo mật, khả năng truy cập, tải, tất cả ca trọng yếu dưới đây; phân biệt số ca thực thi với ca chờ. |
| M11, Phase 13 | M10 | Tách dev/test/staging/prod; kiểm tra restore từ backup mới và rollback release trên staging. Tạo cloud có phí và production thật cần phê duyệt. |
| M12, Phase 14 | M11 | README, vision, PRD, SRS, BR, UC, RTM, ADR, API, hướng dẫn sử dụng và quản trị, runbook, xử lý sự cố, release notes, roadmap và giới hạn có thể kiểm tra theo SHA. |

## Bộ tình huống nghiệm thu sản phẩm

Số thứ tự khớp yêu cầu gốc. Đây là tiêu chí cho bản sản phẩm sau tích hợp, tách khỏi kết quả baseline.

| Ca | Phép thử và hậu điều kiện | Nhóm |
|---|---|---|
| 1–3 | Hai khách tranh nguyên liệu cuối; hai món cùng dùng sữa; giỏ tổng nhu cầu vượt tồn. Chỉ các reservation vừa đủ được commit, không có đơn dở dang. | INV-02 |
| 4–8 | Nhấn nhiều lần, 100 request đồng thời, sai payload, mất 201 và retry. Cùng key/user trả một orderId; 409 khi đổi nội dung; một snapshot và một reservation. | ORD-01 |
| 9–12 | Logout/login, trình duyệt khác, hai tài khoản, thay đổi giá. Giỏ khôi phục đúng chủ và dòng/size/topping/note, giá đổi phải báo. | CART-01 |
| 13–16 | Đồng hồ vượt 10 phút, dịch vụ dừng tại thời hạn, khởi động lại, hai worker cùng chạy. EXPIRED một lần, lịch sử rõ, hệ số reserved không âm. | RES-01 |
| 17–21 | Thu tiền cùng lúc hủy/hết hạn, webhook đến muộn, lặp event, lặp release, lặp capture. Đơn chỉ đi theo một hướng, có refund nếu đã thu nhưng không thể giao. | PAY-01/02 |
| 22–24 | Ràng buộc chặn lượng âm, đổi công thức sau mua giữ snapshot cũ, lần mua mới cùng món hợp lệ. | INV/RCP/ORD |
| 25–28 | Nhân viên gọi API quản trị bị từ chối, lỗi sau lần ghi kho đầu rollback toàn bộ, refund có đối soát, thanh toán đơn cũ giữ nguyên dòng giỏ mới. | IAM/RES/PAY/CART |
