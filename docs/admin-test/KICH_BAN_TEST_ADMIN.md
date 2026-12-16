# Kịch bản test Admin CMS — OpenDataMarket

Mục tiêu: kiểm tra từng menu trong Admin Panel xem FE gọi đúng API BE chưa, dữ liệu hiển thị đúng chưa, thao tác có chạy không, phân quyền có chặt không.

## 0. Môi trường & quy ước chung

| Thành phần | Giá trị |
|---|---|
| FE | http://localhost:3000/admin — [fe/src/app/admin/page.tsx](../../fe/src/app/admin/page.tsx) |
| BE | http://localhost:3001 — [be/src/index.ts](../../be/src/index.ts) |
| Auth | `POST /login` → `{ token }`, gửi `Authorization: Bearer <token>` |
| Backup DB trước khi test | `docs/admin-test/backup/before_admin_test.dump` (khôi phục: `pg_restore --clean -d <db> before_admin_test.dump`) |

Tài khoản seed: `admin@opendatamarket.tw / Admin@123`, `seller1|seller2@opendatamarket.tw / Seller@123`, `buyer1|buyer2@opendatamarket.tw / Buyer@123`.

**Cách test mỗi menu (bắt buộc làm đủ 4 lớp):**
1. **Đối chiếu FE ↔ BE (đọc code):** liệt kê mọi lời gọi API trong component FE (method, URL, body, field response FE đọc). Đối chiếu route → controller → service BE. Ghi lệch: sai URL/method, sai tên field, FE đọc `res.data.data` mà BE trả mảng thẳng, thiếu field, sai kiểu (Decimal/string), enum status lệch...
2. **Gọi API thật (curl) bằng token admin:** từng chức năng, happy path + case lỗi (id không tồn tại, body thiếu/sai, thao tác lặp 2 lần, trạng thái không hợp lệ).
3. **Phân quyền:** gọi endpoint admin không token (mong đợi 401), bằng token buyer/seller (mong đợi 403).
4. **Nghiệp vụ / toàn vẹn dữ liệu:** kiểm tra DB/balance sau thao tác (cộng/trừ tiền đúng, không âm, không cộng 2 lần, trạng thái chuyển đúng).

**Không có trình duyệt tự động** → UI được kiểm bằng đọc code (render field nào, nút nào gọi hàm nào, xử lý loading/lỗi/empty state). Ghi rõ những gì chỉ suy ra từ code.

**Mức độ lỗi:** `CRITICAL` (mất tiền/lộ quyền/crash) · `HIGH` (chức năng không dùng được) · `MEDIUM` (sai dữ liệu hiển thị, thiếu validate) · `LOW` (UI/UX, text, code thừa).

**Quy tắc cho tester:** KHÔNG sửa source code, KHÔNG tắt/restart BE. Tự tạo dữ liệu test của mình, đặt tên/email có tiền tố `qa_<menu>_` để dễ nhận biết. Chỉ thao tác trên dữ liệu mình tạo khi có thể.

---

## M0. Khung Admin — Auth guard, Sidebar, Bảng điều khiển, Cài đặt
FE: [page.tsx](../../fe/src/app/admin/page.tsx), [sideBar.admin.tsx](../../fe/src/features/admin/sideBar.admin.tsx), `fe/src/hooks/auth/useAuthGuard*`

- TC0.1 Chưa đăng nhập vào `/admin` → có redirect về `/login` không?
- TC0.2 Đăng nhập bằng buyer/seller vào `/admin` → có bị chặn không (guard có check role admin không)?
- TC0.3 Sidebar hiển thị tên/email: token JWT có field `name`/`email` không? (payload hiện chỉ có `user_id`, `role`) → có rơi về "Admin User / admin@example.com" không.
- TC0.4 Click từng menu → đổi tab đúng component; reload trang có giữ tab không.
- TC0.5 Đăng xuất: xoá token cookie + localStorage, về `/login`; sau đó vào lại `/admin` có bị chặn.
- TC0.6 Tab "Bảng điều khiển" và "Cài đặt": xác nhận đang là placeholder (chưa có chức năng).
- TC0.7 Login sai mật khẩu / email không tồn tại / body rỗng → mã lỗi và message.

## M1. Danh mục (categories)
FE: [category.admin.tsx](../../fe/src/features/admin/category.admin.tsx) · BE: `/category` (GET public; POST/PUT/DELETE admin)

- TC1.1 Danh sách hiển thị đủ, field FE đọc khớp response.
- TC1.2 Tạo mới hợp lệ; tạo tên rỗng; tạo trùng tên.
- TC1.3 Sửa tên/mô tả; sửa id không tồn tại.
- TC1.4 Xoá danh mục trống; xoá danh mục đang có dataset (lỗi FK có được xử lý hay 500?).
- TC1.5 Phân quyền POST/PUT/DELETE với buyer/seller/không token.

## M2. Người dùng (users)
FE: [user.admin.tsx](../../fe/src/features/admin/user.admin.tsx) · BE: `/user`

- TC2.1 Danh sách user: field hiển thị (tên, email, role, trạng thái, ngày tạo), response có lộ `password_hash` không.
- TC2.2 Tìm kiếm / lọc / phân trang (nếu FE có) — làm ở client hay server.
- TC2.3 Tạo user từ admin (nếu FE có): `POST /user` — endpoint này **không có verifyToken** → kiểm tra ai cũng tạo được user, kể cả tạo `role: admin`?
- TC2.4 Sửa user / đổi role / khoá tài khoản: `PUT /user/:id` cho phép buyer/seller → buyer có sửa được user khác hoặc tự nâng mình lên admin không?
- TC2.5 Xoá user (có ràng buộc ví, đơn hàng, dataset → 500?).
- TC2.6 `GET /user/:id` buyer xem được thông tin user khác không.

## M3. Dataset
FE: [dataset.admin.tsx](../../fe/src/features/admin/dataset.admin.tsx) · BE: `/dataset`

- TC3.1 Admin xem toàn bộ dataset (mọi seller, mọi trạng thái).
- TC3.2 Duyệt / từ chối / ẩn / đổi trạng thái dataset (FE gọi endpoint nào, BE có hỗ trợ không).
- TC3.3 Xem chi tiết, preview, tải file/sample.
- TC3.4 Xoá dataset đã có đơn hàng.
- TC3.5 Seller có sửa/xoá được dataset của seller khác qua `PUT/DELETE /dataset/:id` không (ownership check).
- TC3.6 `GET /dataset/:id/download` không cần token → có tải được file dataset trả phí không.

## M4. Seller (duyệt xác minh seller)
FE: [seller.admin.tsx](../../fe/src/features/admin/seller.admin.tsx) · BE: `/seller/verification/*`, `/seller-upload/images`

- Chuẩn bị: đăng ký buyer mới `qa_seller_*`, upload ảnh CCCD/avatar, gửi `POST /seller/verification`.
- TC4.1 Danh sách hồ sơ hiển thị đúng (ảnh CCCD load được qua `/upload/seller/...`, ai_score khi thiếu OPENROUTER key).
- TC4.2 Duyệt → user đổi role thành seller? Token cũ còn role buyer thì sao?
- TC4.3 Từ chối (có lý do?) → user gửi lại được không.
- TC4.4 Duyệt/từ chối 2 lần, duyệt hồ sơ đã bị từ chối, id không tồn tại.
- TC4.5 `/seller-upload/images` không cần token → ai cũng upload được file? Có giới hạn loại file/kích thước?
- TC4.6 Ảnh CCCD public tĩnh ở `/upload/seller` → lộ dữ liệu cá nhân không cần đăng nhập.

## M5. Ví người dùng (wallets) + Duyệt nạp tiền (deposits)
FE: [wallet.admin.tsx](../../fe/src/features/admin/wallet.admin.tsx), [deposit.admin.tsx](../../fe/src/features/admin/deposit.admin.tsx) · BE: `/wallet`, `/wallet/admin/adjust`, `/deposit/*`

- Chuẩn bị: đăng ký user mới `qa_wallet_*` (không dùng buyer1/2, seller1/2 để tránh đụng nhóm khác).
- TC5.1 Danh sách ví: hiển thị user, balance, pending_balance khớp DB.
- TC5.2 Điều chỉnh số dư: cộng, trừ, trừ quá số dư (âm?), số 0, số âm, chuỗi, rất lớn; có ghi transaction/log lý do không.
- TC5.3 User gửi yêu cầu nạp `POST /deposit/request` → hiện ở tab Duyệt nạp tiền.
- TC5.4 Duyệt nạp → balance tăng đúng 1 lần; duyệt lại lần 2 có cộng tiếp không (double credit).
- TC5.5 Từ chối → balance không đổi; từ chối rồi duyệt lại được không.
- TC5.6 Nạp số tiền âm/0/không phải số.
- TC5.7 Duyệt đồng thời 2 request song song cùng 1 deposit (race).

## M6. Tiền giam (escrow)
FE: [escrow.admin.tsx](../../fe/src/features/admin/escrow.admin.tsx) · BE: `/escrow/admin`, `/escrow/:id/release|refund|extend`, cron `autoReleaseExpiredEscrows`

- Chuẩn bị: buyer1 mua 1 dataset trả phí (`POST /order`) để sinh escrow. Ghi balance buyer1, seller trước/sau.
- TC6.1 Danh sách escrow: field, trạng thái, hạn giải ngân hiển thị đúng.
- TC6.2 Release → seller nhận đúng tiền (có trừ phí sàn?), pending_balance giảm, trạng thái đổi.
- TC6.3 Refund → buyer nhận lại đúng tiền, seller không nhận.
- TC6.4 Extend → hạn được gia hạn bao nhiêu, gọi nhiều lần.
- TC6.5 Release sau khi đã refund (và ngược lại), release 2 lần → có cộng tiền 2 lần không.
- TC6.6 Logic auto-release khi hết hạn (đọc code index.ts/escrow.service).

## M7. Rút tiền (withdraw)
FE: [withdraw.admin.tsx](../../fe/src/features/admin/withdraw.admin.tsx) · BE: `/withdraw`, `/withdraw/admin`, `/withdraw/admin/approve|reject`

- Chuẩn bị: seller2 tạo yêu cầu rút (`POST /withdraw`).
- TC7.1 Danh sách yêu cầu rút: user, số tiền, thông tin ngân hàng, trạng thái.
- TC7.2 Seller rút quá số dư / số âm / 0 → bị chặn chưa? Tiền bị trừ/giữ lúc tạo yêu cầu hay lúc duyệt?
- TC7.3 Duyệt → balance trừ đúng 1 lần; duyệt 2 lần.
- TC7.4 Từ chối → tiền được hoàn (nếu đã giữ); từ chối sau khi đã duyệt.
- TC7.5 Body approve/reject: FE gửi id trong body hay URL, BE đọc đúng chưa.
- TC7.6 Seller tạo nhiều yêu cầu cùng lúc vượt tổng số dư.

## M8. Khiếu nại (complaints)
FE: [complaints.admin.tsx](../../fe/src/features/admin/complaints.admin.tsx) · BE: `/api/complaints/*`

- Chuẩn bị: buyer2 mua dataset trả phí → tạo khiếu nại `POST /api/complaints`; seller phản hồi `PATCH /:id/seller`.
- TC8.1 Danh sách khiếu nại admin: thông tin đơn, buyer, seller, nội dung, phản hồi seller, trạng thái.
- TC8.2 Admin hoàn tiền → buyer nhận tiền, escrow liên quan chuyển refunded, không cho release nữa.
- TC8.3 Admin đóng khiếu nại (không hoàn).
- TC8.4 Hoàn tiền 2 lần; hoàn tiền khi escrow đã release; đóng rồi hoàn.
- TC8.5 Buyer khiếu nại đơn không phải của mình / đơn miễn phí / khiếu nại 2 lần.

---

## Phân công subagent & file báo cáo

| Agent | Menu | Tài khoản dùng | File báo cáo |
|---|---|---|---|
| A1 | M0 Khung + M1 Danh mục | admin, buyer1 (chỉ để check quyền) | `reports/01-khung-danh-muc.md` |
| A2 | M2 Người dùng | admin, user `qa_user_*` tự tạo | `reports/02-nguoi-dung.md` |
| A3 | M3 Dataset | admin, seller1 | `reports/03-dataset.md` |
| A4 | M4 Seller | admin, user `qa_seller_*` tự tạo | `reports/04-seller.md` |
| A5 | M5 Ví + Nạp tiền | admin, user `qa_wallet_*` tự tạo | `reports/05-vi-nap-tien.md` |
| A6 | M6 Escrow | admin, buyer1 | `reports/06-escrow.md` |
| A7 | M7 Rút tiền | admin, seller2 | `reports/07-rut-tien.md` |
| A8 | M8 Khiếu nại | admin, buyer2 | `reports/08-khieu-nai.md` |

## Mẫu báo cáo (mỗi file)

```markdown
# Báo cáo test — <Menu>
Ngày: ... · Tester: subagent <A?>

## Tóm tắt
- Tổng TC: x · Pass: x · Fail: x · Không test được: x
- Kết luận 1–2 câu: menu dùng được chưa.

## Bảng đối chiếu API FE ↔ BE
| Chức năng | FE gọi (file:dòng) | BE route → controller | Khớp? | Ghi chú |

## Kết quả test case
| TC | Mô tả | Kết quả (PASS/FAIL/SKIP) | Bằng chứng (lệnh curl + response rút gọn) |

## Lỗi phát hiện
### [SEVERITY] Tiêu đề ngắn
- Vị trí: file:dòng
- Tái hiện: ...
- Mong đợi / Thực tế: ...
- Gợi ý sửa: ...

## Dữ liệu test đã tạo
(id/email để dọn dẹp)
```
