# Báo cáo test — M2. Người dùng (users)
Ngày: 2026-12-16 · Tester: subagent A2

## Tóm tắt
- Tổng TC: 30 · Pass: 11 · Fail: 19 · Không test được: 0
- Kết luận: phần hiển thị danh sách, tìm kiếm/lọc và chặn buyer/seller ở các route chỉ dành cho admin chạy được. Nhưng menu **chưa an toàn để dùng thật**:
  - Ai cũng tạo được tài khoản admin qua `POST /user` mà không cần token.
  - Buyer tự "in tiền" được bằng nested write trong `PUT /user/:id`.
  - Admin đổi mật khẩu thì tài khoản đó không đăng nhập được nữa.
  - Khoá tài khoản hay xoá user không có tác dụng với token đang có.
  - Xoá user làm mất luôn ví và số dư mà không báo gì.

Ghi chú: UI chỉ được kiểm bằng cách đọc code, vì không có trình duyệt. Số dòng của file BE/FE là số dòng thật trong từng file.

## Bảng đối chiếu API FE ↔ BE
| Chức năng | FE gọi (file:dòng) | BE route → controller | Khớp? | Ghi chú |
|---|---|---|---|---|
| Danh sách user | `user.admin.tsx:90` → `useUsers` (`hooks/user/useUser.tsx:13-19`) → `getAllUsers` `services/userService.tsx:5-12` `GET /user`, đọc `res.data.data` | `user.route.ts:14` `verifyToken, requireRole(admin)` → `getAll` → `userService.getAll` (select an toàn) | Có | BE trả `{success, data:[...]}`, FE đọc `res.data.data`. Các field FE render (`full_name, email, role, is_active, phone_number, bank_account, bank_name, wallet_address, user_id`) đều có trong response. FE **không render `created_at`**. |
| Tìm kiếm / lọc role | `user.admin.tsx:191-199` (lọc phía client) | — | Có | Không có phân trang, cũng không lọc phía server. Mọi user được tải về một lần. |
| Sửa user (form) | `user.admin.tsx:107-147` → `updateUser` `userService.tsx:30-35` `PUT /user/:id` body `{full_name,email,password?,phone_number?,bank_account?,bank_name?,wallet_address?,role,is_active}` | `user.route.ts:23` → `update` (`user.controller.ts:45-67`) → `prisma.user.update({data})` | Một phần | `password` được ghi thẳng vào DB dạng **plaintext**, không hash nên không đăng nhập được nữa. Field rỗng được gửi là `undefined`, nên không xoá được SĐT/STK. Không có `bank_user_name` trong form. |
| Khoá/mở khoá | `user.admin.tsx:168-180` `PUT /user/:id` `{is_active}` | như trên | Có (API) | Cập nhật DB thành công, nhưng BE **không kiểm tra `is_active` ở đâu cả**. |
| Xoá user | `user.admin.tsx:183-188` → `useDeleteUser` (`useUser.tsx:50-56`) → `DELETE /user/:id` | `user.route.ts:26` admin → `remove` → `prisma.user.delete` (không có `select`) | Có | FE hiện toast "đã xoá" **trước khi** có kết quả. Response BE lộ field `password`. |
| Tạo user | FE admin **không có** nút tạo. `createUser` (`userService.tsx:24-27`) gọi `POST /user` không token | `user.route.ts:20` **không có middleware** → `create` → `prisma.user.create({data: req.body})` | — | Endpoint public, nhận mass-assignment, có thể tạo admin. |
| Xem 1 user | `getUserById` `userService.tsx:16-21` (admin không dùng) | `user.route.ts:17` → `getById` (buyer/seller chỉ được xem chính mình) | Lệch nhẹ | FE khai báo kiểu `User` nhưng BE trả `{success,data}`. Hiện chưa có chỗ nào dùng. |

## Kết quả test case
Biến dùng trong lệnh: `B=http://localhost:3001`, `AT` = token admin, `T1`/`T2`/`T4` = token của qa_user_1/2/4.

| TC | Mô tả | Kết quả | Bằng chứng |
|---|---|---|---|
| 2.1a | `GET /user` admin: đủ field, không lộ password | PASS | `curl $B/user -H "Authorization: Bearer $AT"` → `{"success":true,"data":[{"user_id":..,"email":"admin@..","role":"admin","is_active":true,"created_at":..}]}`, `grep -c '"password'` = 0 |
| 2.1b | FE hiển thị ngày tạo | FAIL (LOW) | `user.admin.tsx:257-336` không render `created_at` (grep `created_at` trong file: 0 kết quả) |
| 2.1c | `GET /user` không token / buyer / seller | PASS | lần lượt 401 `{"error":"Thiếu token"}`, 403 `Forbidden: insufficient role`, 403 |
| 2.2 | Tìm kiếm / lọc / phân trang | PASS (ghi chú) | Lọc và tìm theo tên/email/ID chạy phía client (`user.admin.tsx:191-199`). Không có phân trang, sẽ chậm khi có nhiều user. |
| 2.3a | `POST /user` **không token** tạo `role: admin` | **FAIL (CRITICAL)** | `curl -X POST $B/user -d '{"email":"qa_user_6@test.local","password":"<bcrypt hash tự tính>","role":"admin"}'` → 200 `"role":"admin"`. Sau đó `POST /login` → có token, `GET /user` bằng token đó → 200, xem được toàn bộ user. |
| 2.3b | `POST /user` lưu password plaintext | FAIL (HIGH) | Tạo qa_user_5 với `"password":"Qa@12345"` → DB `password: 'Qa@12345'`. Login → 401 `Sai mật khẩu`. |
| 2.3c | `POST /user` thiếu `role` / trùng email | FAIL (MEDIUM) | Cả hai trả 500, message là stack Prisma (`Argument \`role\` is missing.`) |
| 2.3d | `POST /register` với `role: admin` | PASS | Token trả về có `"role":"buyer"` (`register.service.ts:29` hạ quyền) |
| 2.3e | `POST /register` với `role: seller` | FAIL (HIGH) | `-d '{"email":"qa_user_4@..","role":"seller","bank_account":"QA999000111"}'` → 201, token `"role":"seller"`. Thành seller mà không qua duyệt xác minh (M4). |
| 2.4a | Buyer `PUT /user/<id người khác>` | PASS | → 403 `Forbidden: cannot update others` |
| 2.4b | Buyer tự đổi `role/is_active/password` | PASS | `-d '{"role":"admin","is_active":false,"password":"x","full_name":"..edited"}'` → 200, role vẫn `buyer`, is_active vẫn `true`, chỉ đổi tên |
| 2.4c | Buyer mass-assignment quan hệ lồng (nested write) vào ví | **FAIL (CRITICAL)** | `curl -X PUT $B/user/$U2 -H "Authorization: Bearer $T2" -d '{"wallet":{"update":{"balance":123456789,"pending_balance":5}}}'` → 200; `GET /wallet/me` → `"balance":123456789,"pending_balance":5`. Với user chưa có ví: `{"wallet":{"create":{"balance":999999}}}` → ví mới có `balance 999999`. `POST /user` ẩn danh cũng làm được: `{"wallet":{"create":{"balance":5000000}}}` |
| 2.4d | Buyer đổi `created_at` / email của chính mình | FAIL (MEDIUM) | `-d '{"created_at":"2000-01-01T00:00:00.000Z"}'` → 200 `"created_at":"2000-01-01..."`. Email đổi tự do, không xác minh. |
| 2.4e | `PATCH /user/me` với nested wallet + role | PASS | Bị whitelist lọc bỏ, ví không đổi |
| 2.4f | Admin sửa user (payload giống FE, không có password) | PASS | → 200, đổi được role buyer→seller, phone, bank |
| 2.4g | Admin đổi mật khẩu qua form | **FAIL (HIGH)** | `PUT /user/$U2 -d '{"password":"NewPass@1"}'` → 200. Login `NewPass@1` → 401 `Sai mật khẩu`, login mật khẩu cũ cũng 401. DB: `password: 'NewPass@1'` (plaintext). |
| 2.4h | Khoá tài khoản (`is_active:false`) có tác dụng | **FAIL (HIGH)** | Khoá qa_user_4 → `"is_active":false`. `POST /login` vẫn trả token. Token cũ gọi `GET /user/me` và `GET /wallet/me` → 200. |
| 2.4i | Đổi role thì token cũ mất quyền | FAIL (HIGH) | Admin đổi qa_user_4 seller→buyer. Token cũ vẫn có payload `"role":"seller"`, gọi `GET /api/complaints/seller` → 200 (token sống 24h) |
| 2.4j | Validate input (role sai, id không tồn tại, email trùng, `is_active:"false"`) | FAIL (MEDIUM) | Tất cả → **500** kèm stack Prisma và đường dẫn tuyệt đối `D:\dự án đài loan\...\user.services.ts:46:28` |
| 2.4k | Email rỗng / họ tên rỗng | FAIL (MEDIUM) | `-d '{"email":"","full_name":""}'` → 200 `"email":""` (BE không validate, user không đăng nhập được) |
| 2.4l | FE form: sửa user chưa có thông tin thanh toán | FAIL (MEDIUM) | `user.admin.tsx:113-118` bắt buộc phải có STK hoặc ví. User mới đăng ký không có cả hai, nên admin không lưu được thay đổi (kể cả đổi role) nếu không nhập dữ liệu ngân hàng giả. |
| 2.5a | Xoá user không tồn tại / xoá 2 lần | FAIL (MEDIUM) | `DELETE /user/0000...` → 500 `No record was found for a delete.` (mong đợi 404) |
| 2.5b | Xoá user có `WithdrawRequest` | FAIL (MEDIUM) | qa_user_2 tạo withdraw rồi `DELETE` → 500 `Foreign key constraint violated on the constraint: WithdrawRequest_user_id_fkey`. FE vẫn báo xoá thành công. |
| 2.5c | Xoá user có ví / nạp tiền đang chờ | **FAIL (HIGH)** | qa_user_7 có ví `balance: 5000000` → `DELETE` 200, ví thành `null` (cascade `schema.prisma:270`). qa_user_3 có deposit PENDING `30acd09a-...` → sau khi xoá, `walletTransaction` = `null` (cascade `schema.prisma:286`). Mất số dư và lịch sử giao dịch mà không có cảnh báo. |
| 2.5d | Response `DELETE` lộ password | **FAIL (HIGH)** | `DELETE /user/810740d4-...` → `{"data":{..,"password":"Qa@12345",..}}` (`user.services.ts:54-58` không dùng `select`) |
| 2.5e | Token của user đã bị xoá còn dùng được | **FAIL (HIGH)** | Admin qa_user_6 tự xoá chính mình → 200. Sau đó `GET /user` bằng token cũ → **200** (`VerifyToken.ts:38` chỉ verify chữ ký, không tra DB) |
| 2.5f | Chống tự xoá / xoá admin cuối cùng | FAIL (MEDIUM) | qa_user_6 (admin) tự `DELETE` chính mình → 200. Code không chặn admin xoá hoặc hạ quyền admin khác hay chính mình. |
| 2.5g | FE toast khi xoá | FAIL (LOW) | `user.admin.tsx:185-186` gọi `deleteUser.mutate(...)` rồi `toast.success(...)` ngay, không chờ kết quả hay xử lý `onError` |
| 2.6a | Buyer `GET /user/<id khác>` | PASS | → 403 `Forbidden: cannot view others` |
| 2.6b | Buyer xem chính mình / admin xem id không tồn tại | PASS | 200 với dữ liệu an toàn / 404 `Không tìm thấy người dùng` |

Phát hiện phụ (không đánh số TC): user có `password = null`, ví dụ tạo qua `POST /user` không kèm password, khi login trả **500** `Lỗi server` (`login.service.ts:16` gọi `bcrypt.compare` với `null`). Mức LOW.

## Lỗi phát hiện

### [CRITICAL] `POST /user` public, nhận mass-assignment → ai cũng tạo được tài khoản admin
- Vị trí: `be/src/routes/user.route.ts:20`; `be/src/controllers/user.controller.ts:35-42`; `be/src/services/user.services.ts:37-42` (`prisma.user.create({ data })`)
- Tái hiện: tạo bcrypt hash của một mật khẩu, rồi `curl -X POST $B/user -H "Content-Type: application/json" -d '{"email":"x@x","password":"<bcrypt>","role":"admin"}'` → 200. Login được và có full quyền admin (đã xác nhận bằng `GET /user` → 200).
- Mong đợi / Thực tế: endpoint phải yêu cầu token admin, hoặc bị gỡ đi (đã có `/register`). Thực tế không cần token, nhận mọi field kể cả `role` và quan hệ lồng `wallet`.
- Gợi ý sửa: thêm `verifyToken, requireRole(["admin"])`. Whitelist field, hash password bằng bcrypt, validate `role`. Nếu đây là luồng đăng ký thì xoá route và dùng `/register`.

### [CRITICAL] Buyer/seller tự sửa số dư ví qua nested write trong `PUT /user/:id`
- Vị trí: `be/src/controllers/user.controller.ts:54-60` (chỉ `delete` 3 key `role/password/is_active`, phần còn lại của `req.body` truyền thẳng); `be/src/services/user.services.ts:45-51`
- Tái hiện: `curl -X PUT $B/user/<id mình> -H "Authorization: Bearer <buyer>" -d '{"wallet":{"update":{"balance":123456789}}}'` → `GET /wallet/me` cho thấy `balance 123456789`. Dùng `{"wallet":{"create":{...}}}` với user chưa có ví cũng được. Kẻ tấn công có thể sửa thêm `pending_balance` và các quan hệ khác (`withdrawRequests`, `datasets`, …).
- Mong đợi / Thực tế: chỉ cho sửa các field hồ sơ an toàn. Thực tế người dùng tạo ra tiền được.
- Gợi ý sửa: dùng whitelist như `updateProfile` (`user.controller.ts:93-112`) cho non-admin. Với admin cũng nên whitelist các field vô hướng và không cho truyền object lồng. Validate bằng zod/joi.

### [HIGH] Admin đổi mật khẩu thì tài khoản bị khoá vĩnh viễn (lưu plaintext)
- Vị trí: FE `fe/src/features/admin/user.admin.tsx:127` gửi `password`; BE `user.services.ts:45-51` không hash
- Tái hiện: `PUT /user/<id> -d '{"password":"NewPass@1"}'` (admin) → login bằng mật khẩu mới và mật khẩu cũ đều 401. DB lưu `'NewPass@1'`.
- Mong đợi / Thực tế: mật khẩu mới được hash bằng bcrypt và đăng nhập được. Thực tế lưu plaintext (lộ mật khẩu) và user không đăng nhập được nữa.
- Gợi ý sửa: trong `update`, nếu có `password` thì `bcrypt.hash(password, 10)` trước khi lưu. `create` cũng vậy.

### [HIGH] Khoá tài khoản (`is_active=false`) không có tác dụng
- Vị trí: `be/src/services/login.service.ts:9-19` không kiểm tra `is_active`; `be/src/middleware/VerifyToken.ts:18-44` không tra DB. Grep `is_active` trong `be/src` chỉ thấy liên quan đến dataset.
- Tái hiện: admin khoá qa_user_4 → user đó vẫn login được, token cũ vẫn gọi `/user/me`, `/wallet/me` → 200.
- Gợi ý sửa: chặn ở login (`if (!user.is_active) 403`) và trong `verifyToken` (tra DB hoặc cache trạng thái/role, hoặc dùng `token_version`).

### [HIGH] Token vẫn hợp lệ sau khi user bị xoá hoặc đổi role
- Vị trí: `be/src/middleware/VerifyToken.ts:38`; `be/src/utils/jwt.ts` (token sống 24h)
- Tái hiện: admin qa_user_6 bị xoá nhưng token cũ vẫn gọi `GET /user` → 200 (vẫn là admin). qa_user_4 bị hạ seller→buyer nhưng token cũ vẫn gọi `GET /api/complaints/seller` → 200.
- Gợi ý sửa: trong `verifyToken`, load user từ DB để kiểm tra tồn tại, `is_active` và lấy `role` mới nhất. Hoặc dùng token ngắn hạn kèm refresh token và revoke.

### [HIGH] Xoá user cascade mất ví, số dư và giao dịch nạp tiền đang chờ
- Vị trí: `be/prisma/schema.prisma:270` (`Wallet.user onDelete: Cascade`), `:286` (`WalletTransaction` cascade), `:137` (Dataset cascade); `user.services.ts:54-58`
- Tái hiện: xoá qa_user_7 (`balance 5000000`) → 200, ví biến mất. Xoá qa_user_3 có deposit PENDING → bản ghi giao dịch biến mất.
- Mong đợi: từ chối xoá khi còn số dư, tiền treo hoặc giao dịch, hoặc dùng soft-delete (`is_active=false`). Thực tế xoá cứng không cảnh báo, mất dữ liệu tài chính và không còn dấu vết audit.
- Gợi ý sửa: dùng soft-delete. Nếu vẫn hard delete thì kiểm tra ràng buộc trước và trả 409 kèm lý do.

### [HIGH] Response `DELETE /user/:id` lộ password
- Vị trí: `be/src/services/user.services.ts:54-58` (không có `select: userSelectSafe`)
- Tái hiện: `DELETE /user/<id>` → `"password":"Qa@12345"` (với user hash bcrypt thì lộ hash).
- Gợi ý sửa: thêm `select: userSelectSafe` hoặc chỉ trả `{success:true}`.

### [HIGH] `/register` cho phép tự đăng ký `role: seller`, bỏ qua duyệt xác minh seller
- Vị trí: `be/src/services/register.service.ts:29`
- Tái hiện: `POST /register -d '{"email":"..","password":"..","role":"seller","bank_account":"QA999000111"}'` → 201, token `role: seller`.
- Gợi ý sửa: luôn tạo `buyer`. Chỉ nâng lên seller qua luồng `/seller/verification` có admin duyệt.

### [MEDIUM] Lỗi validate/không tồn tại/trùng đều trả 500 và lộ stack Prisma
- Vị trí: `user.controller.ts` (mọi `catch` trả `err.message` với status 500)
- Tái hiện: `PUT /user/nope`, `PUT` với `role:"superadmin"`, email trùng, `is_active:"false"`, `DELETE` id không tồn tại, `POST /user` thiếu role → đều 500. Message chứa đường dẫn tuyệt đối trên server và đoạn source.
- Gợi ý sửa: map `P2025` sang 404, `P2002` sang 409, lỗi validate sang 400. Trả message chung, chỉ log chi tiết ở server.

### [MEDIUM] Xoá user có ràng buộc FK (WithdrawRequest, Order, Escrow, Complaint, SellerVerification, Conversation…) → 500
- Vị trí: `user.services.ts:54-58`
- Tái hiện: qa_user_2 có withdraw → `DELETE` → 500 `WithdrawRequest_user_id_fkey`.
- Gợi ý sửa: kiểm tra trước và trả 409 kèm thông báo rõ ràng. FE cần hiển thị lỗi.

### [MEDIUM] Thiếu validate dữ liệu khi sửa user
- Email rỗng `""` lưu được (`PUT -d '{"email":""}'` → 200). Buyer sửa được `created_at`. Không kiểm tra định dạng email/SĐT.
- Gợi ý sửa: validate schema và whitelist field.

### [MEDIUM] Không chặn admin tự xoá, tự hạ quyền, hay xoá admin cuối cùng
- Vị trí: `user.controller.ts:45-77`
- Tái hiện: admin qa_user_6 `DELETE` chính mình → 200.
- Gợi ý sửa: chặn khi `targetId === currentUser.user_id` với DELETE hoặc khi đổi role, và đảm bảo luôn còn ít nhất 1 admin.

### [MEDIUM] FE form bắt buộc STK/ví nên admin không sửa được user mới (kể cả đổi role)
- Vị trí: `fe/src/features/admin/user.admin.tsx:113-118`
- Gợi ý sửa: bỏ ràng buộc này ở form admin, hoặc chỉ áp dụng khi role là seller.

### [LOW] FE: toast xoá thành công trước khi có kết quả; không render `created_at`; không xoá được field (gửi `undefined`)
- Vị trí: `user.admin.tsx:185-186`, `:257-336`, `:124-134`
- Gợi ý sửa: dùng `mutateAsync` kèm try/catch hoặc `onSuccess/onError`. Hiển thị ngày tạo. Gửi `null` khi admin muốn xoá giá trị.

### [LOW] Login với user có `password = null` → 500
- Vị trí: `be/src/services/login.service.ts:16`
- Gợi ý sửa: `if (!user.password) throw new Error('Sai mật khẩu')`.

## Dữ liệu test đã tạo
| Email | user_id | Trạng thái cuối |
|---|---|---|
| qa_user_1@test.local → đã đổi thành **qa_user_1b@test.local** | d2cea022-25eb-44e7-97e1-e9835c2b0733 | còn; buyer; ví được tạo qua nested write, đã reset `balance=0, pending=0`; `created_at` đã khôi phục |
| qa_user_2@test.local | 6a41c104-8968-4d1b-8021-3ac7b6a8acea | còn; **seller** (admin đã đổi); password DB đang là hash bcrypt của `Qa@12345`; ví đã reset về 0/0; có withdraw `34bcde0c-d046-4dca-852f-2db42d53ba3c` đã **REJECTED**, nên không xoá được user vì FK |
| qa_user_3@test.local | 886908a2-d540-429a-b445-0ad6c1ae3b38 | đã xoá (deposit PENDING `30acd09a-...` mất theo cascade) |
| qa_user_4@test.local | 559d6f55-907a-4247-bf1f-5aa65fe2e79d | còn; đã hạ xuống buyer; **is_active=false**; bank_account `QA999000111` |
| qa_user_5@test.local | 810740d4-73f6-4585-ac98-88c2946f4f8f | đã xoá (admin tạo qua `POST /user` ẩn danh) |
| qa_user_6@test.local | a3447681-27dd-4e3b-90f9-f8e51e0545bc | đã xoá (admin tạo qua `POST /user` ẩn danh, tự xoá chính mình) |
| qa_user_7@test.local | f677bd34-384f-4254-89c2-af34d77a4014 | đã xoá (ví 5.000.000 mất theo cascade) |

Không đụng vào tài khoản seed nào (admin/seller1/seller2/buyer1/buyer2). Lưu ý cho nhóm A7: trong danh sách rút tiền có 1 yêu cầu REJECTED 1000 của qa_user_2 do A2 tạo để test FK.
