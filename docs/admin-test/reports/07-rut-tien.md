# Báo cáo test — M7. Rút tiền (withdraw)
Ngày: 2026-12-16 · Tester: subagent A7

## Tóm tắt
- Tổng TC: 21 · Pass: 12 · Fail: 9 · Không test được: 0
- Kết luận: luồng cơ bản (tạo yêu cầu → giữ tiền → duyệt/từ chối tuần tự) chạy đúng, phân quyền chặt. **Chưa an toàn để dùng với tiền thật**: có 2 lỗi race condition CRITICAL làm **số dư ví bị âm** và **một yêu cầu rút được duyệt + hoàn tiền nhiều lần cùng lúc**. Ngoài ra màn admin không hiển thị thông tin ngân hàng của seller, và BE nhận số tiền lẻ/sai kiểu.

## Bảng đối chiếu API FE ↔ BE
| Chức năng | FE gọi (file:dòng) | BE route → controller | Khớp? | Ghi chú |
|---|---|---|---|---|
| Admin xem danh sách | `GET ${API}/withdraw/admin`, header Bearer từ localStorage — `fe/src/features/admin/withdraw.admin.tsx:52` | `withdraw.route.ts:23` → `adminGetAll` → `adminGetAllWithdrawRequests` (`withdraw.service.ts:~81`) | Có | BE trả mảng thẳng, FE đọc mảng (`:62`). Field `withdraw_id, amount(Int), status, note, created_at, processed_at, user{full_name,email,role}, admin{...}` khớp type FE. **BE không trả thông tin ngân hàng** (`bank_name/bank_account/bank_user_name`) và FE cũng không hiển thị. FE có type `admin` nhưng không render người duyệt. |
| Admin duyệt | `POST /withdraw/admin/approve` body `{withdraw_id}` — `withdraw.admin.tsx:96` | `withdraw.route.ts:30` → `adminApprove` đọc `req.body.withdraw_id` (`withdraw.controller.ts:39`) | Có | id gửi trong body, BE đọc body. Gọi dạng `/approve/:id` → 404 HTML. |
| Admin từ chối | `POST /withdraw/admin/reject` body `{withdraw_id, note}` — `withdraw.admin.tsx:110` | `withdraw.route.ts:37` → `adminReject` (`withdraw.controller.ts:55`) | Có | `note` của admin ghi đè `note` của seller (`withdraw.service.ts` `note: note ?? request.note`). |
| Seller tạo yêu cầu | `POST /withdraw` body `{amount}`, chỉ `credentials: include` (cookie) — `fe/src/features/seller/withdraw.seller.tsx:75-82` | `withdraw.route.ts:8` → `create` → `createWithdrawRequest` | Có | Chạy được trên localhost nhờ cookie `accessToken` do `authService.tsx:8` set (cookie không phân biệt port). Không gửi header Bearer như các màn khác. |
| Seller xem lịch sử | `GET /withdraw/me` (cookie) — `withdraw.seller.tsx:29` | `withdraw.route.ts:15` → `getMyRequests` | Có | FE không hiển thị `processed_at`; ghi chú hiển thị là "Ghi chú admin" kể cả khi đó là ghi chú seller. |
| Số dư seller | Không có trên màn rút tiền (phải sang `/wallet`, `fe/src/app/wallet/page.tsx:226`) | `GET /wallet/me` | — | Màn rút tiền không cho seller biết số dư khả dụng. |

## Kết quả test case
Số dư seller2 ghi dạng `balance / pending_balance`. Ban đầu seller2: `0 / 0`. Để có tiền, tôi tạo buyer `qa_withdraw_buyer@test.local`, nạp 1000 (deposit được admin duyệt), mua 3 lần dataset 199 của seller2 rồi release 3 escrow → seller2 `597 / 597` (597 pending là escrow của nhóm A6/A8 mua cùng lúc). **Lưu ý:** A6/A8 đồng thời release/refund escrow của seller2 nên pending_balance có lúc đổi do họ; tôi đã đối chiếu từng biến động với danh sách escrow.

| TC | Mô tả | Kết quả | Bằng chứng (lệnh curl + response rút gọn) |
|---|---|---|---|
| TC7.1 | Admin xem danh sách: user, số tiền, ngân hàng, trạng thái | **FAIL** | `curl $B/withdraw/admin -H "Authorization: Bearer $ADMIN"` → keys: `admin, admin_id, amount, created_at, note, processed_at, status, user{user_id,full_name,email,role}, user_id, withdraw_id`. **Không có thông tin ngân hàng** → admin không biết chuyển tiền về đâu. Không có lọc trạng thái/phân trang. |
| TC7.2a | Rút quá số dư (100000; 598 khi balance 597) | PASS | `POST /withdraw {"amount":598}` → `400 {"error":"Số dư ví không đủ để rút"}`; balance giữ `597/597`. |
| TC7.2b | Rút số âm / 0 / thiếu / chuỗi | PASS | `-50`, `0`, `{}`, `"abc"` → đều `400 {"error":"Số tiền rút phải > 0"}`. |
| TC7.2c | Số lẻ / sai kiểu | **FAIL** | `{"amount":1.5}` → 200, lưu `amount:1`; `{"amount":0.5}` → 200, **tạo yêu cầu `amount:0`** (id `518740f8…`) và admin duyệt được (200, APPROVED); `{"amount":[5]}` → 200 amount 5; `{"amount":true}` → 200 amount 1; `{"amount":"1e2"}` → 200 amount 100. |
| TC7.2d | Tiền bị giữ lúc tạo hay lúc duyệt | PASS | Giữ lúc tạo: sau 4 yêu cầu (100+1+5+1) `597/597` → `490/704` (balance −107, pending +107), log `WITHDRAW_REQ -100, -1, -5, -1`. |
| TC7.3a | Duyệt → trừ đúng 1 lần | PASS | `POST /withdraw/admin/approve {"withdraw_id":"073cc550…"}` (100) → 200 APPROVED, `admin_id`, `processed_at` có; ví `490/505` → `490/405`. |
| TC7.3b | Duyệt lần 2 (tuần tự) | PASS | Gọi lại → `400 {"error":"Yêu cầu rút đã được xử lý"}`; ví giữ `490/405`. |
| TC7.3c | Duyệt + từ chối **đồng thời** cùng 1 yêu cầu (race) | **FAIL (CRITICAL)** | Script node `Promise.all` gửi `approve, reject, approve, reject` cho `38602325…` (94): **cả 4 đều 200**. Ví `-188/1083` → `0/707`: pending −376 (4×94), balance +188 (hoàn 2 lần) trong khi đã "chuyển tiền" 2 lần. Log ví: 2×`WITHDRAW_DONE`, 2×`ADJUST +94` cùng lúc 16:41:18. Trạng thái cuối `REJECTED`. |
| TC7.4a | Từ chối → hoàn tiền | PASS | `reject {"withdraw_id":"cb981ff3…","note":"qa_withdraw reject test"}` (5) → 200 REJECTED; ví `490/405` → `495/400`; log `ADJUST +5`. |
| TC7.4b | Từ chối sau khi duyệt / duyệt sau khi từ chối / từ chối 2 lần (tuần tự) | PASS | Đều `400 {"error":"Yêu cầu rút đã được xử lý"}`, ví không đổi. |
| TC7.5a | id trong body, BE đọc đúng | PASS | FE gửi body `{withdraw_id}`, BE đọc `req.body.withdraw_id`. `{}` → `400 "Thiếu withdraw_id"`; uuid không tồn tại / `"not-a-uuid"` → `400 "Yêu cầu rút không tồn tại"`. |
| TC7.5b | id sai kiểu / thiếu Content-Type | **FAIL** | `{"withdraw_id":123}` hoặc `{"withdraw_id":{"not":null}}` → 400 kèm **stack Prisma lộ đường dẫn server** `D:\dự án đài loan\...\withdraw.service.ts:111:46` và mã nguồn. Không gửi Content-Type → `400 "Cannot destructure property 'withdraw_id' of 'req.body' as it is undefined."` |
| TC7.6 | Seller tạo nhiều yêu cầu cùng lúc vượt số dư | **FAIL (CRITICAL)** | Balance 94. `node race.js` gửi 20 `POST /withdraw {"amount":94}` song song → **3 thành công** (`88d51e96…`, `38602325…`, `5bdd42f4…`), ví `94/801` → **`-188/1083`**. (Với curl `&` tuần tự hơn thì chỉ 1/20 thành công — race chỉ lộ khi request thật sự đồng thời.) |
| TC7.P1 | Không token gọi admin & seller endpoint | PASS | `GET /withdraw/admin`, `POST /withdraw/admin/approve`, `POST /withdraw` → `401 {"error":"Thiếu token"}`. |
| TC7.P2 | Seller/buyer gọi endpoint admin | PASS | `GET /withdraw/admin`, `POST .../approve`, `POST .../reject` với token seller2/buyer2 → `403 "Forbidden: insufficient role"`. |
| TC7.P3 | Buyer/admin tạo yêu cầu rút, buyer xem `/withdraw/me` | PASS | `POST /withdraw` token buyer2/admin → 403; `GET /withdraw/me` token buyer2 → 403. |
| TC7.P4 | Token sai định dạng | **FAIL (LOW)** | `Authorization: Bearer invalid.token.x` → `403 "Token không hợp lệ hoặc hết hạn"` (nên là 401 để FE xử lý đăng nhập lại). |
| TC7.UI1 | Admin bấm "Từ chối" rồi bấm Cancel ở hộp prompt | **FAIL** | Đọc code `withdraw.admin.tsx:107`: `prompt(...) \|\| undefined` → Cancel trả `null` → vẫn gọi API reject. Không có cách huỷ thao tác. Nút "Duyệt" (`:199`) cũng không có confirm. |
| TC7.UI2 | Seller nhập số tiền có dấu thập phân | **FAIL** | Đọc code `withdraw.seller.tsx:66`: `Number(amount.replace(/[^0-9]/g, ""))` → nhập `99.5` gửi `995`, nhập `1.5` gửi `15`. `min={100}` ở input (`:211`) không được kiểm ở JS lẫn BE. |
| TC7.I1 | Toàn vẹn pending_balance | **FAIL** | `pending_balance` dùng chung cho escrow chờ giải ngân và tiền rút chờ duyệt (`schema.prisma:262-265`). Kiểm tra `pending_balance < amount` trong approve/reject không phân biệt nguồn tiền. Hiện tại tổng yêu cầu PENDING của seller2 = 6×100 + 2×94 + 1 + 1 = **790** nhưng `pending_balance` = **707** (thiếu 83 do race TC7.3c, vẫn được che một phần bởi 199 "mồ côi" từ escrow `d5206f8d` bị hoàn qua complaint mà không trừ pending của seller — xem ghi chú liên module). Yêu cầu cuối cùng sẽ không duyệt/từ chối được nữa. |
| TC7.I2 | Nhật ký giao dịch khi duyệt | **FAIL (LOW)** | Approve ghi `WITHDRAW_DONE` với `amount: 0` (`withdraw.service.ts` ~dòng 140) → lịch sử ví không thể hiện số tiền thực sự đã chuyển ra; reject ghi type `ADJUST` thay vì loại riêng. |
| TC7.UI3 | Seller FE xác thực bằng cookie | PASS (ghi chú) | Chạy trên localhost vì cookie `accessToken` dùng chung giữa port 3000/3001. Nếu FE/BE khác domain khi deploy thì `/withdraw` và `/withdraw/me` sẽ 401 (không gửi Bearer). |

## Lỗi phát hiện

### [CRITICAL] Race condition khi tạo yêu cầu rút → số dư ví âm, rút vượt số dư
- Vị trí: `be/src/services/withdraw.service.ts` hàm `createWithdrawRequest` (đọc `wallet.balance` rồi so sánh `wallet.balance < amount`, sau đó `update ... decrement`) — check-then-act trong `$transaction` mức READ COMMITTED, không khoá dòng.
- Tái hiện: seller2 balance 94 → gửi 20 `POST /withdraw {"amount":94}` đồng thời (`Promise.all` trong node) → 3 request 200, ví thành `balance -188`, `pending_balance +282`.
- Mong đợi / Thực tế: chỉ 1 request thành công, balance ≥ 0 / 3 request thành công, balance âm; nếu admin duyệt cả 3 thì seller rút 282 từ 94.
- Gợi ý sửa: trừ có điều kiện nguyên tử: `tx.wallet.updateMany({ where: { wallet_id, balance: { gte: amount } }, data: {...} })` và kiểm `count === 1`; hoặc `SELECT ... FOR UPDATE`, hoặc isolation `Serializable`; thêm CHECK constraint `balance >= 0` ở DB.

### [CRITICAL] Race condition duyệt/từ chối cùng một yêu cầu → xử lý nhiều lần, hoàn tiền + chi tiền đồng thời
- Vị trí: `withdraw.service.ts` `adminApproveWithdraw` và `adminRejectWithdraw` (đọc `request.status !== PENDING` rồi mới update; update `withdrawRequest` không có điều kiện status).
- Tái hiện: gửi đồng thời `approve, reject, approve, reject` cho `withdraw_id=38602325-6bcf-4fe0-ad26-627476dec5be` (94) → cả 4 trả 200; pending −376, balance +188; 2 log `WITHDRAW_DONE` + 2 log `ADJUST +94`.
- Mong đợi / Thực tế: chỉ đúng 1 thao tác thắng / cả 4 thao tác áp dụng lên ví. Admin bấm đúp hoặc 2 admin cùng xử lý là có thể "chi" và "hoàn" cùng lúc (FE chỉ disable nút theo `actionId` ở 1 tab).
- Gợi ý sửa: chuyển trạng thái nguyên tử trước tiên: `tx.withdrawRequest.updateMany({ where: { withdraw_id, status: 'PENDING' }, data: { status: ... } })`, nếu `count === 0` → báo "đã được xử lý" và không đụng ví.

### [MEDIUM] Màn admin không có thông tin ngân hàng của seller
- Vị trí: `withdraw.service.ts` `adminGetAllWithdrawRequests` (select user chỉ `user_id, full_name, email, role`); `fe/src/features/admin/withdraw.admin.tsx:160-191` không render ngân hàng.
- Tái hiện: `GET /withdraw/admin` → không có `bank_name/bank_account/bank_user_name`.
- Mong đợi / Thực tế: admin thấy tài khoản nhận để chuyển khoản trước khi bấm "Duyệt" / không thấy, phải tra cứu nơi khác. BE cũng không bắt seller phải có `bank_account` khi tạo yêu cầu.
- Gợi ý sửa: thêm `bank_name, bank_account, bank_user_name` vào select và hiển thị; chặn tạo yêu cầu nếu seller chưa có tài khoản ngân hàng.

### [MEDIUM] BE chấp nhận số tiền lẻ / sai kiểu, tạo được yêu cầu rút 0 đồng
- Vị trí: `be/src/controllers/withdraw.controller.ts:9-13` (`Number(amount)`), `withdraw.service.ts` check `!amount || amount <= 0`; cột `amount Int`.
- Tái hiện: `{"amount":0.5}` → 200, `amount:0`, admin duyệt được; `{"amount":1.5}` → lưu 1; `[5]`, `true`, `"1e2"` đều được chấp nhận.
- Mong đợi / Thực tế: 400 với số không nguyên/không phải number / được chấp nhận và cắt bớt phần lẻ.
- Gợi ý sửa: validate `typeof amount === 'number' && Number.isInteger(amount) && amount >= MIN` (ví dụ 100 như FE gợi ý).

### [MEDIUM] FE seller parse sai số tiền có dấu thập phân
- Vị trí: `fe/src/features/seller/withdraw.seller.tsx:66`.
- Tái hiện (đọc code): nhập `99.5` → regex xoá dấu `.` → gửi `995`.
- Mong đợi / Thực tế: báo lỗi hoặc dùng `parseInt` / gửi số gấp 10 lần ý định (nếu đủ số dư thì bị giữ tiền sai).
- Gợi ý sửa: `const value = Number(amount); if (!Number.isInteger(value) || value < 100) ...`; hiển thị số dư khả dụng trên màn rút tiền.

### [MEDIUM] Bấm Cancel ở hộp lý do vẫn từ chối yêu cầu
- Vị trí: `fe/src/features/admin/withdraw.admin.tsx:107`.
- Tái hiện (đọc code): `prompt()` trả `null` khi Cancel → `|| undefined` → vẫn gọi `/withdraw/admin/reject`.
- Gợi ý sửa: `const note = prompt(...); if (note === null) return;`. Thêm `confirm()` cho nút "Duyệt".

### [MEDIUM] pending_balance dùng chung cho escrow và rút tiền → kiểm tra số dư vô nghĩa, sổ sách lệch
- Vị trí: `be/prisma/schema.prisma:262-265`, `withdraw.service.ts` (check `wallet.pending_balance < request.amount`), `escrow.service.ts:161,230`.
- Thực tế: seller2 có tổng PENDING withdraw 790 nhưng `pending_balance` 707; có 199 tiền escrow "mồ côi" bị tính vào. Check pending trong approve/reject không phát hiện được thâm hụt của riêng tiền rút; yêu cầu cuối cùng sẽ bị kẹt ("pending_balance không đủ...").
- Gợi ý sửa: tách cột (vd `withdraw_pending`) hoặc tính tiền rút đang chờ từ bảng `WithdrawRequest` (SUM status PENDING) thay vì dựa vào pending_balance.

### [MEDIUM] Lộ stack Prisma và đường dẫn server trong response lỗi
- Vị trí: `withdraw.controller.ts` tất cả `catch` trả `err.message` thô.
- Tái hiện: `POST /withdraw/admin/approve {"withdraw_id":123}` → `{"error":"\nInvalid \`tx.withdrawRequest.findUnique()\` invocation in\nD:\\dự án đài loan\\OpendataMarket-Xia-Xia\\be\\src\\services\\withdraw.service.ts:111:46 ..."}`.
- Gợi ý sửa: validate `typeof withdraw_id === 'string'` (uuid); log lỗi phía server, trả message chung cho lỗi không mong đợi (500).

### [LOW] Log WITHDRAW_DONE ghi amount 0; note admin ghi đè note seller
- Vị trí: `withdraw.service.ts` (approve: `amount: 0`; reject: `note: note ?? request.note`).
- Gợi ý sửa: ghi `amount: -request.amount` (hoặc thêm trường) cho log chi tiền; tách `admin_note` khỏi `note` của seller. Seller FE đang gắn nhãn mọi note là "Ghi chú admin" (`withdraw.seller.tsx:186`).

### [LOW] Token không hợp lệ trả 403 thay vì 401; UI thiếu thông tin
- Vị trí: `be/src/middleware/VerifyToken.ts:42`.
- Ghi chú: admin list không hiển thị người duyệt (`admin`) dù BE có trả; không có lọc trạng thái/phân trang; seller FE không hiển thị `processed_at` và số dư khả dụng; seller FE chỉ dựa vào cookie (không gửi Bearer) — sẽ hỏng nếu FE/BE khác domain.

### Ghi chú liên module (ngoài phạm vi M7, báo để nhóm liên quan kiểm)
- `POST /escrow/:id/release` không có body JSON → `{"message":"Cannot read properties of undefined (reading 'note')"}` (M6).
- Escrow `d5206f8d…` (buyer2 → seller2) ở trạng thái REFUNDED qua complaint nhưng `pending_balance` của seller2 không bị trừ (`complaint.service.ts` ~dòng 104-108 không đụng ví seller) → seller giữ 199 không thuộc về mình, và có thể rút được sau khi escrow khác giải ngân (M8).
- `POST /register` cho phép `role: "seller"` trực tiếp (chỉ cần `bank_account`) — bỏ qua quy trình xác minh seller, tức ai cũng có thể thành seller và tạo yêu cầu rút (M2/M4).

## Dữ liệu test đã tạo
- User: `qa_withdraw_buyer@test.local` / `Qa@12345` (user_id `e396fc24-6ae3-45c5-b29c-980a3f1b7e8c`, wallet `c04e7caf-39c8-48e9-b502-c94e3ca268a1`, còn balance 403).
- Deposit: wallet_tx `5eef28c7-2879-4ff8-acc6-7270cb1ae173` (1000, COMPLETED).
- Order (dataset `0ad14d73…` của seller2): `4379ba16-2f60-4d20-bb96-b001ac70196e`, `fb131d47-9282-44f6-a3bb-e563ecd0a37b`, `2ec0ff38-2d2d-4a79-9c6f-fbcda16fc026`; escrow đã RELEASED: `861b6390…`, `78f80397…`, `aec682cd…`.
- WithdrawRequest của seller2 (`861398c3-e462-4784-97dd-3814aead1f44`):
  - APPROVED: `073cc550-e616-4bd1-8513-685d6ba0f20d` (100), `518740f8-0766-4b62-bac5-7c4e44da54c5` (0)
  - REJECTED: `cb981ff3-506b-49ea-b834-a187325e5c23` (5), `f7de567b-497f-4cfe-8182-fb5ddfd17343` (94), `38602325-6bcf-4fe0-ad26-627476dec5be` (94, đã bị approve 2 lần + reject 2 lần do race)
  - PENDING (chưa xử lý, để lại làm bằng chứng): `dddeb423…`, `b1dd3daa…`, `2b8a4ba4…`, `3861e10d…`, `3e4b4942…`, `d0c6c747…` (mỗi cái 100, note `qa_withdraw_par_*`), `88d51e96…`, `5bdd42f4…` (94, note `qa_withdraw_race2_*`), `021b67fb…` (1), `11b3a490…` (1).
- Trạng thái ví seller2 khi kết thúc: `balance 0 / pending_balance 707` (tổng PENDING withdraw = 790 → lệch 83). Ví seller2 cần được khôi phục từ backup `docs/admin-test/backup/before_admin_test.dump` sau đợt test.
