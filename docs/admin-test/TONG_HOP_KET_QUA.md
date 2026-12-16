# Tổng hợp kết quả test Admin CMS — OpenDataMarket

Ngày test: 2026-12-16 · Kịch bản: [KICH_BAN_TEST_ADMIN.md](KICH_BAN_TEST_ADMIN.md) · Chi tiết từng menu: [reports/](reports/)

> **Cập nhật 2026-12-17:** đã sửa lỗi, xem [BAO_CAO_SUA_LOI.md](BAO_CAO_SUA_LOI.md). Nội dung dưới đây là kết quả test **trước khi sửa**.

## 1. Kết luận

**Admin CMS chưa dùng được trong thực tế.** Phần lớn màn hình đã gọi đúng API và hiển thị được danh sách. Nhưng mọi chức năng đụng đến tiền đều cộng hoặc hoàn được tiền 2 lần. Thêm vào đó, nhiều API cho phép người dùng thường tự sửa dữ liệu mà lẽ ra chỉ admin được sửa: tự tạo tài khoản admin, tự đặt số dư ví.

| # | Menu | TC | Pass | Fail | Skip | CRIT | HIGH | Báo cáo |
|---|---|---|---|---|---|---|---|---|
| 1 | Khung admin + Danh mục | 17 | 8 | 9 | 0 | 0 | 2 | [01](reports/01-khung-danh-muc.md) |
| 2 | Người dùng | 30 | 11 | 19 | 0 | 2 | 6 | [02](reports/02-nguoi-dung.md) |
| 3 | Dataset | 16 | 6 | 10 | 0 | 1 | 4 | [03](reports/03-dataset.md) |
| 4 | Seller (duyệt xác minh) | 15 | 6 | 9 | 0 | 0 | 3 | [04](reports/04-seller.md) |
| 5 | Ví + Nạp tiền | 14 | 5 | 9 | 0 | 1 | 3 | [05](reports/05-vi-nap-tien.md) |
| 6 | Escrow | 15 | 8 | 7 | 0 | 1 | 2 | [06](reports/06-escrow.md) |
| 7 | Rút tiền | 21 | 12 | 9 | 0 | 2 | 0 | [07](reports/07-rut-tien.md) |
| 8 | Khiếu nại | 23 | 8 | 14 | 1 | 4 | 3 | [08](reports/08-khieu-nai.md) |
| | **Tổng** | **151** | **64** | **86** | **1** | **11** | **23** | |

Tab "Bảng điều khiển" và "Cài đặt" mới là placeholder, chưa có chức năng gì.

## 2. Năm nguyên nhân gốc

Gần như mọi lỗi đều thuộc một trong 5 nhóm sau. Sửa theo từng nhóm sẽ nhanh hơn nhiều so với sửa từng lỗi một.

### G1. Đưa nguyên `req.body` vào Prisma (mass assignment) — CRITICAL
Controller truyền thẳng `req.body` vào `prisma.X.create/update({ data })`. Client vì vậy sửa được mọi cột, kể cả bảng liên quan thông qua nested write.
- `POST /user` không có `verifyToken`: ai cũng tạo được user `role: "admin"` — [user.route.ts:20](../../be/src/routes/user.route.ts), [user.services.ts:37](../../be/src/services/user.services.ts#L37)
- `PUT /user/:id`: buyer tự đặt `{"wallet":{"update":{"balance":123456789}}}`, tự đổi role — [user.services.ts:45](../../be/src/services/user.services.ts#L45)
- `/category` POST/PUT: đổi được khoá chính, chạy được `datasets.deleteMany` — [Category.service.ts:16](../../be/src/services/Category.service.ts#L16)
- `/dataset` POST/PUT: seller tự gán `seller_id`
- Khiếu nại: `seller_id` lấy từ body, nên giả mạo được.

**Cách sửa:** whitelist từng field (dùng zod hoặc destructure). Field định danh (`user_id`, `seller_id`) phải lấy từ `req.user`, không lấy từ body.

### G2. Kiểm tra trạng thái/số dư xong mới cập nhật, ở giữa không khoá bản ghi — CRITICAL
Mẫu chung: `findUnique` → `if (status !== PENDING) throw` → `update`. Dù code đã bọc trong `$transaction`, ở mức cô lập mặc định (READ COMMITTED) các request song song vẫn cùng lọt qua bước kiểm tra.

| Chức năng | Đã tái hiện được |
|---|---|
| Duyệt nạp tiền — [deposit.service.ts:51](../../be/src/services/deposit.service.ts#L51) | Ví bị cộng 2 lần (4000 thay vì 3000) |
| Seller tạo yêu cầu rút — [withdraw.service.ts:26](../../be/src/services/withdraw.service.ts#L26) | Ví 94, gửi 20 yêu cầu song song, ví còn **-188** |
| Duyệt và từ chối rút cùng lúc — [withdraw.service.ts:110](../../be/src/services/withdraw.service.ts#L110) | Cả 4 lệnh đều trả 200: tiền vừa bị chi ra, vừa được hoàn lại |
| Escrow refund — escrow.service.ts:220 | Escrow 299, buyer nhận lại 598 |
| Escrow release | Chưa tái hiện được, nhưng code dùng cùng mẫu kiểm tra không khoá |

**Cách sửa:** gộp kiểm tra và cập nhật làm một lệnh có điều kiện, rồi kiểm tra số dòng bị ảnh hưởng (`count === 0` thì báo "đã xử lý"):
```ts
const r = await tx.walletTransaction.updateMany({ where: { wallet_tx_id: id, status: "PENDING" }, data: { status: "COMPLETED" } });
if (r.count === 0) throw new Error("Đã xử lý");
```
Trừ tiền cũng làm tương tự: `wallet.updateMany({ where: { wallet_id, balance: { gte: amount } }, data: { balance: { decrement: amount } } })`.

### G3. Thiếu kiểm tra trạng thái và quyền sở hữu — CRITICAL/HIGH
Đây là lỗi tuần tự, không cần gửi song song mới gặp.
- **Khiếu nại:** hoàn tiền chỉ chặn `RELEASED`, nên hoàn được 2 lần, và vẫn hoàn được sau khi đã đóng khiếu nại ([complaint.service.ts:70](../../be/src/services/complaint.service.ts#L70)). Hoàn được bằng `escrow_id` của đơn khác. Buyer khiếu nại được đơn của người khác và chiếm luôn đơn đó (`order_id` là unique). Seller phản hồi được khiếu nại của seller khác.
- **Từ chối nạp tiền:** nhận cả giao dịch đã COMPLETED và cả loại khác như ADJUST. Trạng thái thành FAILED nhưng tiền vẫn nằm trong ví ([deposit.service.ts:82](../../be/src/services/deposit.service.ts#L82)).
- **Duyệt/từ chối seller:** không kiểm tra trạng thái. Từ chối hồ sơ đã duyệt thì hồ sơ REJECTED nhưng user vẫn là seller.
- **Escrow extend:** nhận số ngày âm (lùi hạn về quá khứ, rồi cron tự giải ngân) và chạy được trên escrow đã RELEASED.
- **Luồng khiếu nại ↔ escrow không nối với nhau:**
  - Tạo khiếu nại không chuyển escrow sang DISPUTED, nên cron vẫn giải ngân cho seller.
  - Hoàn tiền qua khiếu nại không trừ `pending_balance` của seller.
  - Đơn đã refund vẫn ở trạng thái "completed", nên buyer vẫn tải được file.

### G4. Xác thực và phân quyền
- **CRITICAL:** `GET /dataset/:id/preview?limit=100000` không cần token, `limit` không có trần, nên lấy được trọn file dataset trả phí, kể cả dataset đang ẩn — [Dataset.controller.ts:187](../../be/src/controllers/Dataset.controller.ts#L187).
- **HIGH:** `/register` với `role: "seller"` thành seller ngay, bỏ qua bước xác minh — [register.service.ts:29](../../be/src/services/register.service.ts#L29).
- **HIGH:** Login không kiểm tra `is_active`, nên khoá tài khoản không có tác dụng. JWT không đối chiếu lại DB, nên user đã bị xoá hoặc đã đổi role vẫn dùng token cũ được.
- **HIGH:** `/seller-upload/images` không cần token, nhận file 30MB, chỉ lọc theo đuôi file.
- **MEDIUM:**
  - Ảnh CCCD xem được công khai qua `/upload/seller`.
  - API công khai lộ số tài khoản ngân hàng của seller.
  - `DELETE /user` trả về cả password hash.

### G5. Validate input và xử lý lỗi — MEDIUM
- Số tiền: admin trừ được ví xuống âm (-4300). Nạp hoặc rút được 0 đồng hay số lẻ. Giá `abc` thành `null`, khiến dataset biến thành miễn phí.
- Gửi body rỗng hoặc sai kiểu thì trả 500, kèm message Prisma thô và **đường dẫn file trên server**. Id không tồn tại trả 400 thay vì 404.
- Tên danh mục rỗng hoặc chỉ có khoảng trắng vẫn tạo được.
- Admin đổi mật khẩu cho user thì mật khẩu lưu nguyên chữ, không hash, nên user đó không đăng nhập được nữa.
- Xoá user thì ví, số dư và giao dịch của họ bị xoá theo, không cảnh báo.
- Ví chỉ được tạo khi user mở trang ví lần đầu.

## 3. Lỗi FE ↔ BE không khớp (chức năng hỏng trên UI)

| Menu | Lỗi | Mức |
|---|---|---|
| Dataset | Nút bật/tắt Active báo thành công nhưng không đổi gì: FE gửi `{id, data}`, hook đọc `{id, formData}`, nên PUT đi không có body | HIGH |
| Dataset | Tìm theo người bán luôn rỗng: BE trả `{message, data}`, FE chờ mảng | HIGH |
| Dataset | Không xoá được dataset đã có đơn (lỗi FK escrow, kèm stack trace) | HIGH |
| Nạp tiền | Crash khi user không có `full_name` ([deposit.admin.tsx:83](../../fe/src/features/admin/deposit.admin.tsx#L83)) — chỉ suy ra từ code | HIGH |
| Rút tiền | Màn admin không hiện tài khoản ngân hàng, nên admin không biết chuyển tiền vào đâu | MEDIUM |
| Rút tiền | Bấm Cancel ở hộp lý do vẫn từ chối yêu cầu | MEDIUM |
| Rút tiền | FE seller đọc "99.5" thành 995 | MEDIUM |
| Ví | `/wallet/topup` luôn lỗi `createTopupLink is not a function` (FE hiện chưa gọi) | MEDIUM |
| Khiếu nại | UI ghi "tự động sau 24H" nhưng BE không có logic này | MEDIUM |
| Khung | Sidebar luôn hiện "Admin User / admin@example.com" vì JWT không có `name`/`email` | LOW |
| Khung | Reload trang thì về lại tab Bảng điều khiển | LOW |
| Chung | Các nút duyệt/hoàn tiền không khoá khi đang gửi; nhiều màn nuốt lỗi khi tải danh sách | LOW |

## 4. Đề xuất thứ tự sửa

1. **G1:** whitelist field ở `user`, `category`, `dataset`, `complaint`; thêm `verifyToken` + `requireRole(["admin"])` cho `POST /user`.
2. **G4 phần CRITICAL:** giới hạn `limit` của preview (ví dụ tối đa 20 dòng); bỏ `role` khỏi `/register`.
3. **G2:** chuyển tất cả thao tác tiền sang mẫu `updateMany` có điều kiện (nạp, rút, escrow release/refund, hoàn tiền khiếu nại).
4. **G3:** máy trạng thái cho khiếu nại ↔ escrow ↔ order; kiểm tra quyền sở hữu đơn và khiếu nại.
5. Sửa 4 lỗi FE HIGH ở mục 3.
6. **G5** + middleware xử lý lỗi chung (ẩn message Prisma, trả đúng 400/404).

## 5. Giới hạn của đợt test

- Không có trình duyệt tự động: UI chỉ kiểm bằng đọc code. Nên bấm thử tay các lỗi FE ở mục 3.
- Lỗi nặng nhất của mỗi nhóm đã được review lại bằng đọc code. Riêng preview dataset có gọi thử lại thật.
- Các agent test song song trên cùng một DB. Mỗi agent dùng tài khoản riêng, nhưng số dư `pending_balance` của seller1 và seller2 bị nhiều luồng cùng tác động.

## 6. Dữ liệu sau test — cần khôi phục

Số dư các ví đang sai do các lỗi trên: buyer1 thừa 299, buyer2 thừa 797, seller1/seller2 lệch `pending_balance`, seller2 âm, `qa_wallet_3` thừa 1000. Ngoài ra còn rất nhiều user, đơn, khiếu nại, yêu cầu rút có tiền tố `qa_`.

Khôi phục về trạng thái trước test (dừng BE trước khi chạy):
```bash
pg_restore --clean --if-exists -d "<DATABASE_URL không có ?schema=public>" docs/admin-test/backup/before_admin_test.dump
```
Lưu ý: file ảnh và CSV do agent upload vào `be/public/upload/` không nằm trong backup, cần xoá tay nếu muốn sạch.
