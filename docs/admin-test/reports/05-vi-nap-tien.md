# Báo cáo test — M5. Ví người dùng + Duyệt nạp tiền
Ngày: 2026-12-16 · Tester: subagent A5

## Tóm tắt
- Tổng TC: 14 · Pass: 5 · Fail: 9 · Không test được: 0 (UI kiểm bằng đọc code)
- Kết luận: Luồng cơ bản (liệt kê ví, cộng/trừ, gửi yêu cầu nạp, duyệt/từ chối tuần tự) chạy được và phân quyền đúng, nhưng **chưa an toàn để dùng thật**: duyệt nạp song song gây **cộng tiền 2 lần** (đã tái hiện được), từ chối được cả giao dịch đã duyệt (tiền vẫn ở trong ví), admin trừ được ví xuống âm, và tab "Duyệt nạp tiền" sẽ crash khi có user không có `full_name`.

## Bảng đối chiếu API FE ↔ BE
| Chức năng | FE gọi (file:dòng) | BE route → controller | Khớp? | Ghi chú |
|---|---|---|---|---|
| Danh sách ví | `GET ${apiBase}/wallet` — fe/src/features/admin/wallet.admin.tsx:66 | `GET /wallet` (verifyToken + admin) → `adminGetAllWallets` → wallet.service.ts:37 | Có | BE trả mảng thẳng, FE đọc mảng `WalletItem[]` (dòng 78). Field `balance`, `pending_balance`, `user.{full_name,email,role,user_id}` khớp; kiểu Int → number OK. Không có phân trang/tìm kiếm. |
| Cộng/trừ số dư | `POST /wallet/admin/adjust` body `{user_id, amountDelta, reason}` — wallet.admin.tsx:124-135 | `POST /wallet/admin/adjust` → `adminAdjustWallet` (wallet.controller.ts:37) → wallet.service.ts:54 | Có | FE chặn số ≤ 0 (dòng 114) nhưng không chặn trừ quá số dư; BE cũng không chặn. FE đọc `updated.balance` — BE trả object Wallet, khớp. |
| DS nạp chờ duyệt | `GET /deposit/admin/pending` — fe/src/features/admin/deposit.admin.tsx:37 | `GET /deposit/admin/pending` → `getPending` → deposit.service.ts:28 | Có | FE đọc `wallet.user.full_name/email`; BE select đúng nhưng `full_name` nullable (schema.prisma:79) → FE `.toLowerCase()` crash (dòng 83). |
| Duyệt nạp | `POST /deposit/admin/approve/:id` — deposit.admin.tsx:57 | → `approve` → `adminApproveDeposit` deposit.service.ts:51 | Có | Nút không bị disable trong lúc gửi request (dòng 148-153) → double-click gửi 2 request. |
| Từ chối nạp | `POST /deposit/admin/reject/:id` — deposit.admin.tsx:72 | → `reject` → `adminRejectDeposit` deposit.service.ts:82 | Có (URL) | BE không kiểm tra status/type trước khi từ chối. |
| User gửi yêu cầu nạp | `POST /deposit/request` `{amount: Number(amount)}` — fe/src/app/wallet/payment/page.tsx:32-38 | → `requestDeposit` → deposit.service.ts:5 | Có | `amount` lấy từ query string `?amount=` (dòng 20), user sửa URL tuỳ ý; BE chỉ check `< 100`. |
| Xem ví của tôi | `GET /wallet/me` — fe/src/app/wallet/page.tsx:93 | → `getMe` → wallet.service.ts:23 | Có | Ví được tạo lười (lazy) tại đây. |
| Topup PayOS | Không có FE nào gọi `/wallet/topup` | `POST /wallet/topup` → `createTopup` (wallet.controller.ts:15) → `walletService.createTopupLink` | **Không** | Hàm `createTopupLink` không tồn tại trong wallet.service.ts → luôn lỗi. |
| DepositModal (MoMo) | `POST /momo/create` — fe/src/components/wallet/DepositModal.tsx:11 | Không có route `/momo` trong BE | **Không** | Component chết, không được import ở đâu (code thừa). |

## Kết quả test case
| TC | Mô tả | Kết quả | Bằng chứng (lệnh curl + response rút gọn) |
|---|---|---|---|
| TC5.1 | Danh sách ví hiển thị user, balance, pending_balance khớp DB | PASS (có ghi chú) | `curl -s $B/wallet -H "Authorization: Bearer $ADMIN"` → mảng `[{"wallet_id":..,"balance":0,"pending_balance":0,..,"user":{"full_name":"林美玲","email":"seller2@..","role":"seller"}}]`. Giá trị khớp với `/wallet/me` của từng user qa_wallet_*. Ghi chú: chỉ user đã có ví mới hiện (xem TC5.9). |
| TC5.2 | Điều chỉnh số dư: cộng, trừ, trừ quá số dư, 0, chuỗi, số lẻ, rất lớn, log | **FAIL** | Cộng 1000 → `balance:1000` ✔; trừ 300 → `700` ✔; **trừ 5000 → `"balance":-4300` [200]** ✘; `0`/`"abc"`/thiếu → `{"error":"amountDelta phải khác 0"}` [400] ✔; `"100"` (chuỗi) → chấp nhận; `10.7` → cộng 10 (bị cắt, FE toast vẫn báo 10.7); `99999999999` → 400 kèm toàn bộ stack Prisma `Unable to fit integer value '99999999999' into an INT4` + đường dẫn file `D:\dự án đài loan\...wallet.service.ts:67`; balance 2147479557 + 10000 → lỗi tràn INT4 tương tự; thiếu `user_id` / user_id không tồn tại → 400 kèm thông báo Prisma thô (`Foreign key constraint violated...`). Log: có tạo WalletTransaction `ADJUST/COMPLETED` với `reason` hoặc text mặc định, **nhưng không lưu admin nào thực hiện**. |
| TC5.3 | User gửi `POST /deposit/request` → hiện ở tab duyệt | PASS | `curl -X POST $B/deposit/request -H "Authorization: Bearer $U2" -d '{"amount":500}'` → `{"type":"DEPOSIT","status":"PENDING","amount":500}`; `GET /deposit/admin/pending` → có `e1af4ebc… 500 {'full_name':'QA Wallet 2',...}`. |
| TC5.4 | Duyệt → balance tăng đúng 1 lần; duyệt lần 2 (tuần tự) | PASS | approve `e1af4ebc` → `status:"COMPLETED"`, BAL 0→500; approve lần 2 → `{"error":"Giao dịch này đã được xử lý từ trước"}` [400], BAL vẫn 500. |
| TC5.5 | Từ chối → balance không đổi; từ chối rồi duyệt lại; **từ chối sau khi đã duyệt** | **FAIL** | reject `bdc62c33` → FAILED, approve lại → 400 "đã được xử lý" ✔. Nhưng **reject `e1af4ebc` (đã COMPLETED) → 200, `"status":"FAILED"`**, BAL vẫn 500 → lịch sử ví ghi "bị từ chối" trong khi tiền đã cộng. |
| TC5.6 | Nạp số âm / 0 / không phải số | **FAIL** | `0`, `-100`, `99`, `true` → 400 "tối thiểu NT$ 100" ✔. `"abc"`, `{}`, `"500"`, `[1000]` → 400 nhưng message là stack Prisma thô (`Invalid prisma.walletTransaction.create() invocation in D:\...\deposit.service.ts:17:35`). `150.5` → tạo yêu cầu 150 (cắt lẻ). `2147483647` → chấp nhận (không có hạn mức trên); `99999999999` → lỗi tràn INT4 thô. |
| TC5.7 | Duyệt đồng thời nhiều request song song cùng 1 deposit (race) | **FAIL (CRITICAL)** | 3 vòng, mỗi vòng tạo deposit 1000 cho qa_wallet_3 rồi bắn 10 `POST /deposit/admin/approve/<id>` song song (`for i in 1..10; do curl ... & done; wait`). Vòng 1, 2: 1×200 + 9×400. **Vòng 3 (`ae67a82c…`): mã trả về `200 400 400 200 400 …` — 2 request thành công**; `/wallet/me` qa_wallet_3: 3 deposit × 1000 COMPLETED nhưng **`BAL 4000`** (đúng phải là 3000) → cộng tiền 2 lần. |
| TC5.8 | Phân quyền | PASS | Không token: `GET /wallet` → 401; `POST /deposit/admin/approve/abc` → 401 `Thiếu token`; `POST /deposit/request` → 401. Token buyer: `GET /wallet`, `POST /wallet/admin/adjust`, `GET /deposit/admin/pending`, `approve`, `reject` → đều 403 `Forbidden: insufficient role`. |
| TC5.9 | Ví có được tạo tự động khi đăng ký? | **FAIL** | Đăng ký 3 user qa_wallet_* rồi `GET /wallet` (admin) → không có ví nào của họ (tổng 4 ví). Ví chỉ được tạo lười khi user gọi `/wallet/me`, `/deposit/request` hoặc admin adjust. Hệ quả: user chưa từng mở trang ví **không xuất hiện trong menu "Ví người dùng"** → admin không thể cộng/trừ cho họ qua UI. register.service.ts không tạo Wallet. |
| TC5.10 | `/wallet/topup` & PayOS khi env PAYOS_* rỗng | **FAIL** | `curl -X POST $B/wallet/topup -H "Authorization: Bearer $U2" -d '{"amount":500}'` → `{"error":"walletService.createTopupLink is not a function"}` [400]. Endpoint hỏng hoàn toàn (không phải do thiếu PAYOS key mà do hàm không tồn tại). Không có code nào đọc `PAYOS_*` trong be/src (grep rỗng) → server không crash; FE không gọi endpoint này (FE dùng luồng nạp thủ công `/deposit/request`) nên người dùng cuối không bị ảnh hưởng. |
| TC5.11 | UI tab "Duyệt nạp tiền" với user không có `full_name` | **FAIL** | Đăng ký `qa_wallet_4_*` không có `full_name`, gửi nạp → pending trả `'full_name': None`. Code deposit.admin.tsx:82-85 gọi `r.wallet.user.full_name.toLowerCase()` → TypeError khi render → cả tab trắng/crash, admin không duyệt được yêu cầu nào (suy ra từ code; ngoài ra dòng 129 `req.amount.toLocaleString` OK). Đăng ký bằng ví/SĐT cũng có thể có `email` null → dòng 84 crash tương tự. |
| TC5.12 | Endpoint reject/approve có giới hạn loại giao dịch DEPOSIT không | **FAIL** | `POST /deposit/admin/reject/785d072f…` (là giao dịch **ADJUST** COMPLETED của qa_wallet_1) → 200, `"type":"ADJUST","status":"FAILED","description":"Yêu cầu nạp tiền đã bị Admin từ chối"`. Bất kỳ giao dịch nào (PURCHASE, ESCROW_RELEASE, WITHDRAW…) đều có thể bị đổi thành FAILED và ghi đè description, không hoàn tác số dư. `approve` cũng không kiểm tra `type === DEPOSIT` (hiện chỉ DEPOSIT có trạng thái PENDING nên chưa khai thác được). |
| TC5.13 | Gọi `/wallet/me` song song 5 lần cho user chưa có ví (race tạo ví) | PASS | 5 request đồng thời → cả 5 trả 200 cùng `wallet_id 19731898…` (lần này không lỗi; về lý thuyết `ensureWallet` find→create không atomic có thể văng lỗi unique, nhưng `user_id @unique` ngăn tạo 2 ví). |
| TC5.14 | Duyệt/từ chối id không tồn tại | **FAIL (LOW)** | approve `00000000-…` → `{"error":"Không tìm thấy giao dịch"}` [400] ✔ (nên là 404). reject `00000000-…` → 400 kèm stack Prisma thô `Invalid prisma.walletTransaction.update() invocation in D:\...\deposit.service.ts:83:35`. |

## Lỗi phát hiện

### [CRITICAL] Duyệt nạp song song cộng tiền 2 lần (race condition)
- Vị trí: be/src/services/deposit.service.ts:51-79
- Tái hiện: tạo 1 deposit PENDING, bắn ~10 `POST /deposit/admin/approve/<id>` song song bằng token admin. Lần thử thứ 3 có 2 request trả 200; ví qa_wallet_3 có 3 deposit × 1000 nhưng balance = 4000. Ở FE, nút "Duyệt nạp tiền" không bị disable khi đang gửi (deposit.admin.tsx:148-153) nên double-click / 2 admin cùng bấm cũng gây ra lỗi này.
- Mong đợi / Thực tế: mỗi deposit chỉ được cộng đúng 1 lần / bị cộng 2 lần. `findUnique` → kiểm tra status → `update` nằm trong `$transaction` interactive nhưng ở mức READ COMMITTED, không khoá dòng nên 2 transaction cùng đọc thấy PENDING.
- Gợi ý sửa: chuyển trạng thái có điều kiện trước rồi mới cộng tiền: `const r = await tx.walletTransaction.updateMany({ where: { wallet_tx_id: id, status: 'PENDING', type: 'DEPOSIT' }, data: { status: 'COMPLETED', ... } }); if (r.count !== 1) throw ...;` rồi mới `wallet.update increment`. Hoặc `SELECT ... FOR UPDATE` / isolationLevel Serializable. FE: disable nút trong lúc request.

### [HIGH] Từ chối được giao dịch đã duyệt và mọi loại giao dịch khác
- Vị trí: be/src/services/deposit.service.ts:82-89
- Tái hiện: (1) approve `e1af4ebc` (BAL 500) rồi `POST /deposit/admin/reject/e1af4ebc` → 200 `status:"FAILED"`, BAL vẫn 500. (2) `POST /deposit/admin/reject/<id giao dịch ADJUST>` → 200, ADJUST bị đổi thành FAILED với description "Yêu cầu nạp tiền đã bị Admin từ chối".
- Mong đợi / Thực tế: chỉ từ chối được DEPOSIT đang PENDING / từ chối được bất kỳ giao dịch nào ở bất kỳ trạng thái nào, làm sai lệch lịch sử ví và đối soát (lịch sử ghi FAILED nhưng tiền vẫn nằm trong ví). Approve và reject chạy song song cũng có thể ra kết quả "COMPLETED + cộng tiền" rồi bị ghi đè thành FAILED.
- Gợi ý sửa: `updateMany({ where: { wallet_tx_id, type: 'DEPOSIT', status: 'PENDING' } })`, nếu `count === 0` thì trả 404/409. Làm tương tự cho approve (thêm `type: DEPOSIT`).

### [HIGH] Tab "Duyệt nạp tiền" crash khi user có `full_name` hoặc `email` null
- Vị trí: fe/src/features/admin/deposit.admin.tsx:82-85 (và dòng 125-126 khi hiển thị)
- Tái hiện: đăng ký user không gửi `full_name` (`POST /register {"email":"qa_wallet_4_…","password":"…"}`), user gửi nạp tiền → `/deposit/admin/pending` trả `full_name: null` → `null.toLowerCase()` gây TypeError ngay khi render.
- Mong đợi / Thực tế: hiển thị "Không rõ tên" / cả tab lỗi, admin không duyệt được yêu cầu nào. (Suy ra từ code; `User.full_name` là `String?` ở schema.prisma:79.)
- Gợi ý sửa: `(r.wallet.user.full_name ?? "").toLowerCase()` và tương tự cho email; fallback khi hiển thị.

### [HIGH] Admin trừ được số dư xuống âm
- Vị trí: be/src/services/wallet.service.ts:54-72; fe/src/features/admin/wallet.admin.tsx:110-119
- Tái hiện: `curl -X POST $B/wallet/admin/adjust -H "Authorization: Bearer $ADMIN" -d '{"user_id":"<qa_wallet_1>","amountDelta":-5000}'` khi balance = 700 → `"balance":-4300` [200]. FE preview cũng hiện số âm mà không cảnh báo.
- Mong đợi / Thực tế: chặn khi `balance + amountDelta < 0` / cho ví âm, user âm tiền có thể gây lỗi ở luồng mua/rút.
- Gợi ý sửa: trong transaction kiểm tra `wallet.balance + amountDelta >= 0` (hoặc `updateMany where balance >= -amountDelta`); FE disable nút xác nhận khi preview < 0.

### [MEDIUM] Ví không được tạo khi đăng ký → user không hiện trong menu "Ví người dùng"
- Vị trí: be/src/services/register.service.ts (không tạo Wallet); wallet.service.ts:11-21 (ensureWallet lười)
- Tái hiện: đăng ký qa_wallet_1..3 → `GET /wallet` không có ví nào của họ cho đến khi họ gọi `/wallet/me` hoặc `/deposit/request`.
- Mong đợi / Thực tế: mọi user có ví (hoặc admin list hiển thị cả user chưa có ví) / admin không thể cộng tiền cho user chưa mở trang ví qua UI (BE thì vẫn tự tạo ví nếu gọi adjust trực tiếp bằng user_id).
- Gợi ý sửa: tạo Wallet trong `registerService` (nested create) và chạy script backfill cho user cũ.

### [MEDIUM] `POST /wallet/topup` hỏng: `createTopupLink is not a function`
- Vị trí: be/src/controllers/wallet.controller.ts:15-26; be/src/routes/wallet.route.ts (route `/topup`)
- Tái hiện: `curl -X POST $B/wallet/topup -H "Authorization: Bearer $U2" -d '{"amount":500}'` → `{"error":"walletService.createTopupLink is not a function"}` [400].
- Mong đợi / Thực tế: trả 501/503 "PayOS chưa cấu hình" hoặc gỡ route / lỗi runtime (TS thật ra sẽ báo lỗi compile; ts-node-dev transpile-only nên vẫn chạy). Không làm sập server, FE không dùng endpoint này.
- Gợi ý sửa: xoá route + controller nếu bỏ PayOS, hoặc cài đặt `createTopupLink` và kiểm tra env PAYOS_* rỗng thì trả 503.

### [MEDIUM] Thiếu validate kiểu / hạn mức số tiền (adjust & deposit), lộ lỗi Prisma thô
- Vị trí: wallet.controller.ts:39-44, wallet.service.ts:59; deposit.controller.ts:6-9, deposit.service.ts:5-8
- Tái hiện: deposit `{"amount":"500"}` → 400 kèm stack Prisma (trong khi FE số thì OK); `{"amount":150.5}` → tạo 150; `{"amount":2147483647}` → được tạo (không có hạn mức trên; nếu duyệt sẽ tràn INT4); adjust `99999999999` → 400 kèm thông báo `ConnectorError ... INT4` và đường dẫn file tuyệt đối trên server; `10.7` → cộng 10 nhưng FE toast báo "Đã cộng NT$ 10.7".
- Mong đợi / Thực tế: kiểm tra `Number.isInteger(amount)`, `100 ≤ amount ≤ hạn mức`, trả message thân thiện / nhận bất kỳ thứ gì, lộ chi tiết nội bộ (đường dẫn, tên bảng) ra client.
- Gợi ý sửa: validate bằng zod/joi ở controller; middleware lỗi chung chỉ trả message chung cho lỗi Prisma.

### [LOW] Log điều chỉnh số dư không ghi admin thực hiện
- Vị trí: be/src/services/wallet.service.ts:74-84; controller không truyền `req.user`
- Thực tế: transaction ADJUST chỉ có `reason`, không biết admin nào cộng/trừ (trong khi approve deposit có ghi AdminID). `reason` cũng không bắt buộc.
- Gợi ý sửa: truyền `req.user.user_id` và lưu vào description / cột riêng; bắt buộc nhập lý do khi trừ tiền.

### [LOW] Mã lỗi / UX nhỏ
- approve/reject id không tồn tại trả 400 (nên 404); reject id không tồn tại lộ stack Prisma (deposit.service.ts:83).
- Danh sách ví và danh sách nạp không phân trang, ví admin không có ô tìm kiếm (wallet.admin.tsx).
- wallet.admin.tsx:103,113 regex `[^0-9.-]` khi nhập `1e3` biến thành `13`.
- fe/src/components/wallet/DepositModal.tsx gọi `/momo/create` không tồn tại, không được import ở đâu → code chết, nên xoá.
- Số tiền nạp ở trang thanh toán lấy từ query string `?amount=` (fe/src/app/wallet/payment/page.tsx:20) — không phải lỗ hổng vì admin duyệt tay, nhưng user có thể spam không giới hạn yêu cầu PENDING (BE không giới hạn số yêu cầu đang chờ).

## Dữ liệu test đã tạo
Tất cả đều là user tự tạo, không động vào buyer1/2, seller1/2.

| Email | user_id | wallet_id | Trạng thái cuối |
|---|---|---|---|
| qa_wallet_1_1797439100@test.local | 1bbbf9ce-9fa6-4613-aa85-b9e2cc0d54b7 | 4a0d4c1d-c02d-4ab2-a981-c4503ee8616e | balance 0 (đã reset); ~9 giao dịch ADJUST (1 cái bị đổi thành FAILED qua endpoint reject, id 785d072f-7ffd-4eab-ae6e-320f01a66b81) |
| qa_wallet_2_1797439100@test.local | f2a1468d-4b0a-4c43-97dc-49ccfee65885 | 0272a2de-1e30-4540-9bed-0b0831b2179f | balance 500; deposit e1af4ebc-82a6-4c4d-93ec-4fe50a9da7d1 (đã duyệt rồi bị đổi thành FAILED), bdc62c33-4e24-4dc2-8d7f-37847d685ab7 (FAILED) |
| qa_wallet_3_1797439100@test.local | 7bc3891f-448f-44a5-9e8d-9542c9f96e41 | 19731898-3669-4d42-b9dd-ca0c090d63e7 | **balance 4000 (sai, đúng phải là 3000 do lỗi race)**; deposit f9010621-…, 7fb35c2d-…, ae67a82c-803e-436f-954a-152d9fd7eb6d (cái cuối bị cộng 2 lần) |
| qa_wallet_4_1797439120@test.local (không có full_name) | ac3ea846-fe3a-4a08-8674-f122e1bd59bf | f2e80f66-2d48-4cff-9ce3-16abbe694753 | balance 0; deposit 23b0c32e-1ca8-4e9c-91ce-5ffe849adb6a (2147483647, đã reject) |

Mật khẩu chung: `Qa@12345`. Dọn dẹp: xoá các user trên (Wallet/WalletTransaction có `onDelete: Cascade`).
