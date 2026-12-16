# Báo cáo test — M6. Tiền giam (Escrow)
Ngày: 2026-12-16 · Tester: subagent A6

## Tóm tắt
- Tổng TC: 14 · Pass: 8 · Fail: 6 · Không test được: 0 (UI chỉ kiểm bằng đọc code)
- Kết luận: Danh sách / giải ngân / hoàn tiền / gia hạn / auto-release **chạy được ở happy path**, FE ↔ BE khớp. Nhưng có **lỗi CRITICAL mất tiền**: gọi refund song song làm buyer được hoàn **2 lần** (đã tái hiện thật, sinh ra 299 NT$ từ hư không). Ngoài ra còn: buyer vẫn tải được dataset sau khi được hoàn tiền, gia hạn không kiểm trạng thái/không chặn số âm, và trạng thái `DISPUTED` không bao giờ được set nên auto-release vẫn giải ngân cả đơn đang khiếu nại. **Chưa nên dùng thật** khi chưa sửa các lỗi CRITICAL/HIGH.

Ký hiệu escrow dùng trong báo cáo (tất cả do A6 tạo, buyer = buyer1):

| Ký hiệu | escrow_id | order_id | Dataset / seller | Số tiền | Dùng cho |
|---|---|---|---|---|---|
| E_A | 9a5b3915-b599-4313-a810-04020778f15a | 02069731-4450-4afd-9c21-710015b51fdd | 台灣熱門觀光景點 / seller1 | 299 | release (race 3 request), release lần 2, refund sau release, extend sau release |
| E_B | c8ac9774-edae-4d69-991e-4fbe46c35578 | 7d0693db-7974-4a3f-914f-952687a1664c | 台灣熱門觀光景點 / seller1 | 299 | refund (race 8 request), refund lần 2, release sau refund |
| E_C | 0178c58f-de39-4da7-bce6-47aa6b3d8774 | d9cd4ed3-9b66-407f-951a-339ee763a15d | 台灣超商門市分布 / seller1 | 599 | extend (nhiều giá trị), lùi hạn về quá khứ → auto-release |
| E_D | 72cd0473-1551-4845-95c5-a2db11be674a | cef9b81a-375b-43b8-b26d-99f673314cab | 台灣氣象觀測 / seller2 | 199 | phân quyền, refund thường, tải file sau refund |
| E_5 | bbdbd49a-bcd6-4fad-84c4-123dd8f7387c | 8a6ebd2c-bf89-4bd0-9c65-d9a8d9fa7e02 | 台灣熱門觀光景點 / seller1 | 299 | release race 10 request |
| E_6 | 1d841eaa-5de3-4db2-9c6b-76639aa6550c | 5c91a434-5182-475b-a9fb-ca7aced1c5e9 | 台灣熱門觀光景點 / seller1 | 299 | release race 20 request |

Cách tạo escrow: `POST /order` body `{"dataset_id":"<id>"}` bằng token buyer1 (FE: `useCreateOrder` → `services/orderService` → `POST /order`). BE `Order.service.create` (be/src/services/Order.service.ts:69-159) trừ `balance` buyer, cộng `pending_balance` seller, tạo Escrow `HOLDING`, `release_at = now + 3 ngày`.

## Bảng đối chiếu API FE ↔ BE
| Chức năng | FE gọi (file:dòng) | BE route → controller | Khớp? | Ghi chú |
|---|---|---|---|---|
| Danh sách | `GET ${API_URL}/escrow/admin` — fe/src/features/admin/escrow.admin.tsx:71 | escrow.route.ts:8 → `adminGetAll` → `getAllEscrowForAdmin` (escrow.service.ts:76) | Có | BE trả mảng thẳng; FE đọc mảng (dòng 89-90). Các field FE dùng (`escrow_id, order_id, amount, status, release_at, created_at, released_at, buyer{full_name,email}, seller{…}, dataset.title`) đều có. `amount` là Int → `toLocaleString` OK. BE **không trả `release_note`/`extend_note`** → FE không hiển thị được ghi chú. |
| Giải ngân | `POST /escrow/:id/release` body `{note}` — escrow.admin.tsx:190,202-209 | escrow.route.ts:16 → `adminRelease` (escrow.controller.ts:15) → `adminReleaseEscrow` (escrow.service.ts:131) | Có | |
| Hoàn tiền | `POST /escrow/:id/refund` body `{note}` — escrow.admin.tsx:194 | escrow.route.ts:24 → `adminRefund` → `adminRefundEscrow` (escrow.service.ts:206) | Có | |
| Gia hạn | `POST /escrow/:id/extend` body `{note, extraDays}` — escrow.admin.tsx:198-199 | escrow.route.ts:32 → `adminExtend` (controller:41) → `adminExtendEscrow` (service:300) | Một phần | BE nhận `note` nhưng **không lưu** (`extend_note` không bao giờ được ghi) dù FE ghi "Ghi chú… sẽ lưu vào log" (escrow.admin.tsx:420). |
| Thông báo lỗi | FE đọc `data.message` (escrow.admin.tsx:80-82, 214-215) | Controller trả `{message}`; middleware auth trả `{error}` (VerifyToken.ts:34,42,56) | Một phần | Lỗi 401/403 FE chỉ hiện câu chung "Không thể tải danh sách escrow". |
| Auto-release | — | be/src/index.ts:199-206 gọi `autoReleaseExpiredEscrows` (service:330) khi khởi động + mỗi 10 phút | — | |

UI (suy ra từ code): có loading / empty state ("Chưa có escrow nào."), badge 5 trạng thái, 3 nút chỉ bật khi `status === "HOLDING"` (dòng 159, 337-354), nút Xác nhận disable khi `submitting` (chống double-click trong 1 tab), sau thao tác gọi lại `fetchData()`. Không có lọc/tìm kiếm/phân trang.

## Kết quả test case
Số dư theo dõi bằng `GET /wallet` (admin). Lưu ý: seller1/seller2 cũng bị agent khác (A3/A7/A8) mua bán đồng thời, nên với seller chỉ so delta tương ứng escrow; buyer1 chỉ có A6 dùng nên số dư buyer1 là chính xác tuyệt đối.

Ban đầu: buyer1 bal=2000 · seller1 bal=500 pend=0 · seller2 bal=0 pend=0. Sau 4 đơn đầu: buyer1 bal=604 (−1396 ✓), seller1 pend=1197 (+299+299+599 ✓), seller2 pend +199 ✓.

| TC | Mô tả | Kết quả | Bằng chứng (lệnh curl + response rút gọn) |
|---|---|---|---|
| TC6.1 | Danh sách escrow: field, trạng thái, hạn giải ngân | PASS | `curl -s localhost:3001/escrow/admin -H "Authorization: Bearer $ADMIN"` → `[{"escrow_id":"72cd0473…","order_id":"cef9b81a…","amount":199,"status":"HOLDING","release_at":"2026-12-19T16:39:06.084Z","created_at":"2026-12-16T16:39:06.085Z","released_at":null,"buyer":{"full_name":"王小明","email":"buyer1@…"},"seller":{"full_name":"林美玲","email":"seller2@…"},"dataset":{"dataset_id":"0ad14d73…","title":"台灣氣象觀測資料集 (2025)"}}, …]` — release_at = created_at + 3 ngày ✓, sort created_at desc ✓. (Ghi chú: không trả release_note — xem lỗi LOW.) |
| TC6.1b | Phân quyền: không token / buyer / seller / token rác cho `GET /escrow/admin`, `POST /:id/release|refund|extend` | PASS (có lưu ý) | Không token → `{"error":"Thiếu token"} [401]`; buyer1, seller1 → `{"error":"Forbidden: insufficient role"} [403]` cho cả 4 endpoint; escrow E_D không đổi. Token rác `abc.def.ghi` → `[403] "Token không hợp lệ hoặc hết hạn"` (nên là 401 — LOW). `GET /escrow/seller` bằng buyer → 403 ✓. |
| TC6.2 | Release → seller nhận tiền, pending giảm, status đổi | PASS | E_A: `curl -X POST …/escrow/9a5b3915…/release -d '{"note":"qa_escrow race 1"}'` → `200 {"message":"Giải ngân thành công","result":{"status":"RELEASED","released_at":"2026-12-16T16:39:43.633Z","release_note":"qa_escrow race 1"}}`. seller1: bal 500→799 (+299), pend 1496→1197 (−299). **Không có phí sàn**: seller nhận 100% số tiền (không có code tính phí ở Order.service/escrow.service) — ghi nhận, không tính fail vì spec không định nghĩa phí. Có log `ESCROW_RELEASE`. |
| TC6.3 | Refund → buyer nhận lại đúng tiền, seller không nhận | PASS (khi gọi 1 lần) | E_D: `curl -X POST …/escrow/72cd0473…/refund -d '{"note":"qa_escrow normal refund"}'` → `200 "Hoàn tiền thành công"`. buyer1 bal 1202→1401 (+199 ✓); seller2 pend giảm 199, bal không đổi ✓. |
| TC6.3b | Refund gọi song song (2 admin / 2 tab / retry mạng) | **FAIL – CRITICAL** | E_B (299): 8 request `POST …/escrow/c8ac9774…/refund` song song → HTTP `200 400 200 400 400 400 400 400` (**2 lần thành công**). buyer1 bal 604→**1202 (+598 = 2×299)**; seller1 pend 1197→599 (−598). `GET /wallet/me` (buyer1) có **2 dòng** `ESCROW_REFUND 299 … order 7d0693db…` lúc 16:39:56.699Z và 16:39:56.713Z. |
| TC6.4 | Extend: hạn được cộng bao nhiêu, gọi nhiều lần | PASS | E_C hạn gốc `2026-12-19T16:39:06.012Z`; `{"extraDays":1}` → `2026-12-20T16:39…` ; `{"extraDays":2}` → `2026-12-22T16:39…` (cộng dồn đúng từ release_at hiện tại). `{"extraDays":"2"}` → +2 ngày OK. |
| TC6.4b | Extend input sai: 0, thiếu, chuỗi, số thực, âm, rất lớn | **FAIL – MEDIUM** | `0` / `{}` → `400 "Thiếu extraDays"` ✓. `"abc"` → `400` kèm **nguyên stack Prisma** (`Invalid prisma.escrow.update() invocation in D:\dự án đài loan\…\escrow.service.ts:318:24 …`). `100000000` → 400 cùng stack Prisma (lộ đường dẫn server). `1.5` → nhận (+36h). **`-1` → 200, hạn bị lùi** `2026-12-26T04:39` → `2026-12-25T04:39`; `-9` → `release_at 2026-12-16T04:39` (quá khứ) → bị auto-release (xem TC6.6). |
| TC6.4c | Extend escrow đã RELEASED | **FAIL – LOW** | `curl -X POST …/escrow/9a5b3915…/extend -d '{"extraDays":5}'` (E_A đã RELEASED) → `200 "Gia hạn thành công" … "status":"RELEASED","release_at":"2026-12-24…"`. Không kiểm status (escrow.service.ts:300-324). |
| TC6.4d | Ghi chú gia hạn được lưu | **FAIL – LOW** | Gửi `{"extraDays":1,"note":"qa_escrow extend 1"}` → response `"extend_note":null`. |
| TC6.5a | Release 2 lần (tuần tự) | PASS | E_A lần 2 → `400 "Chỉ escrow đang giam mới được giải ngân"`; seller1 bal không đổi. |
| TC6.5b | Release song song (3, 10, 20 request) | PASS (không tái hiện được) – xem rủi ro | E_A 3 request → `200, 400, 400`; E_5 10 request → 1×200; E_6 20 request → 1×200. seller1 bal tăng đúng 299 mỗi lần (1398→1697→1996). Tuy nhiên code release dùng cùng mẫu "đọc status rồi update" không khoá như refund (đã double ở TC6.3b) → rủi ro vẫn còn. |
| TC6.5c | Refund sau release / release sau refund / refund 2 lần (tuần tự) | PASS | E_A (RELEASED) refund → `400 "Chỉ escrow đang giam mới được hoàn tiền"`; E_B (REFUNDED) release → `400 "Chỉ escrow đang giam mới được giải ngân"`; E_B refund lần 2 → 400. Số dư không đổi. |
| TC6.5d | Sau khi refund, buyer có còn quyền tải dataset không | **FAIL – HIGH** | Sau refund E_D: `GET /order/cef9b81a…` (buyer1) → `order status: completed, escrow: REFUNDED`. `curl -o dl.bin -w "%{http_code} %{size_download}" localhost:3001/dataset/0ad14d73…/download -H "Authorization: Bearer $BUYER1"` → `200 326` bytes, nội dung `日期,縣市,平均氣溫_C,…` → buyer được hoàn tiền mà vẫn giữ dữ liệu. |
| TC6.6 | Auto-release khi hết hạn | PASS (có lưu ý) | Lùi hạn E_C về `2026-12-16T04:39:06Z` lúc 16:40:32Z. Cron chạy lúc 16:45:26Z → E_C `RELEASED`, `released_at 2026-12-16T16:45:26.153Z`; seller1 bal 799→1398 (+599), pend 599→0 ✓. Code: index.ts:201-205 (lần đầu khi start + `setInterval` 10 phút), service:330-361 chỉ quét `HOLDING` và `release_at <= now`, mỗi escrow gọi `adminReleaseEscrow` trong transaction riêng. Lưu ý: độ trễ tới 10 phút; note cứng "(3 ngày)" kể cả khi đã gia hạn; không có khoá chống 2 instance chạy song song; không loại trừ đơn đang khiếu nại (xem lỗi HIGH DISPUTED). |
| TC6.7 | Escrow / id không tồn tại, body thiếu | **FAIL – LOW** | `POST /escrow/00000000-…/release|refund|extend` → `400 "Escrow không tồn tại"` (nên 404). `POST …/release` không có body/Content-Type → `400 "Cannot read properties of undefined (reading 'note')"`; extend không body → `400 "Cannot destructure property 'extraDays' of 'req.body' as it is undefined."` (lộ lỗi nội bộ; release thật sự không chạy nếu client không gửi JSON). |

Kiểm tra tổng sau cùng (buyer1 chỉ A6 dùng): kỳ vọng = 2000 − (299+299+599+199+299+299) + 299 (refund E_B) + 199 (refund E_D) = **504**. Thực tế `GET /wallet` → buyer1 **bal=803** → dư **299** do refund kép. seller1 bal 500 → 1996 (= +299+599+299+299 release, đúng).

## Lỗi phát hiện

### [CRITICAL] Refund escrow bị race condition → hoàn tiền 2 lần cho buyer
- Vị trí: be/src/services/escrow.service.ts:206-293 (kiểm `status !== "HOLDING"` ở dòng 220 bằng `findUnique` thường, rồi mới update ở cuối transaction); tương tự adminReleaseEscrow:131-197.
- Tái hiện:
  ```bash
  for i in $(seq 1 8); do curl -s -o /dev/null -w "%{http_code} " -X POST \
    -H "Authorization: Bearer $ADMIN" -H "Content-Type: application/json" \
    -d '{"note":"race"}' http://localhost:3001/escrow/<escrow_id HOLDING>/refund & done; wait
  ```
  → `200 400 200 400 400 400 400 400`.
- Mong đợi / Thực tế: chỉ 1 request thành công, buyer +299. Thực tế 2 request thành công: buyer1 +598, seller1 `pending_balance` −598 (bị trừ cả phần tiền của escrow khác đang giam), 2 bản ghi `ESCROW_REFUND` trùng order 7d0693db…. Hậu quả dây chuyền: pending_balance seller thấp hơn tổng escrow HOLDING → escrow khác của seller sẽ bị từ chối release/refund với lỗi "pending_balance của seller không đủ…" (hoặc nếu không có ví seller thì vẫn cộng tiền cho buyer). Interactive transaction của Prisma mặc định READ COMMITTED nên 2 transaction cùng đọc HOLDING.
- Gợi ý sửa: chuyển trạng thái có điều kiện ngay đầu transaction: `const r = await tx.escrow.updateMany({ where: { escrow_id, status: "HOLDING" }, data: { status: "REFUNDED", … } }); if (r.count !== 1) throw …` rồi mới đụng ví; áp dụng tương tự cho release và complaint refund. Thêm `CHECK (pending_balance >= 0 AND balance >= 0)` ở DB. Hoặc `SELECT … FOR UPDATE` / isolation `Serializable`.

### [HIGH] Buyer vẫn tải được dataset sau khi đã được hoàn tiền
- Vị trí: be/src/services/escrow.service.ts:281-290 (refund chỉ đổi escrow, không đổi `order.status`); be/src/controllers/Dataset.controller.ts:268-278 (chỉ kiểm `order.status === "completed"`).
- Tái hiện: refund E_D → `GET /order/cef9b81a…` vẫn `status: completed`; `GET /dataset/0ad14d73…/download` bằng token buyer1 → 200, tải đủ file CSV.
- Mong đợi / Thực tế: sau refund buyer mất quyền tải (order → `refunded/cancelled`) / Thực tế vẫn tải được → buyer lấy dữ liệu miễn phí.
- Gợi ý sửa: trong transaction refund cập nhật `order.status` sang trạng thái hoàn tiền (thêm enum nếu cần) và cho download kiểm thêm `escrow.status !== "REFUNDED"`.

### [HIGH] Trạng thái DISPUTED không bao giờ được set → auto-release giải ngân cả đơn đang khiếu nại
- Vị trí: toàn bộ be/src chỉ có `DISPUTED` trong enum/type (grep `DISPUTED` chỉ ra escrow.service.ts:13 và comment Order.service.ts:23). complaint.service.ts không đổi escrow khi buyer tạo khiếu nại; autoReleaseExpiredEscrows (escrow.service.ts:330-361) chỉ lọc `HOLDING` + hết hạn.
- Tái hiện (đọc code): buyer tạo khiếu nại → escrow vẫn `HOLDING` → sau 3 ngày cron tự release cho seller trước khi admin xử lý khiếu nại; sau đó complaint refund bị chặn "Escrow already released".
- Mong đợi / Thực tế: escrow có khiếu nại mở phải chuyển `DISPUTED` và không bị auto-release / Thực tế vẫn giải ngân tự động.
- Gợi ý sửa: khi tạo complaint set escrow `DISPUTED`; cron bỏ qua escrow có complaint mở; admin release/refund cho phép cả `DISPUTED`.

### [MEDIUM] Gia hạn chấp nhận số âm/số thực và lộ stack Prisma khi input sai
- Vị trí: be/src/controllers/escrow.controller.ts:44-51 (chỉ `if (!extraDays)`, rồi `Number(extraDays)`), escrow.service.ts:313-324; controller:57 trả nguyên `err.message`.
- Tái hiện: `-d '{"extraDays":-9}'` → 200, release_at lùi về quá khứ → cron giải ngân ngay (đã xác nhận với E_C). `-d '{"extraDays":"abc"}'` hoặc `100000000` → 400 kèm thông báo Prisma có đường dẫn `D:\dự án đài loan\…\escrow.service.ts:318:24`.
- Mong đợi / Thực tế: chỉ nhận số nguyên dương trong giới hạn (vd 1–30), lỗi trả message gọn / Thực tế: "gia hạn" có thể dùng để rút ngắn hạn giam hoặc ép giải ngân sớm; lộ thông tin nội bộ. (FE chặn ≥1 ở escrow.admin.tsx:407 nhưng BE không chặn.)
- Gợi ý sửa: `const d = Number(extraDays); if (!Number.isInteger(d) || d < 1 || d > 30) return 400`; không trả `err.message` của Prisma cho client.

### [MEDIUM] (liên quan M8) Complaint refund không trừ pending_balance của seller và không có transaction
- Vị trí: be/src/services/complaint.service.ts:48-121 (dòng 81 cộng balance buyer, dòng 108 đổi escrow REFUNDED; không đụng ví seller, không `$transaction`, chỉ chặn `RELEASED` nên REFUNDED vẫn hoàn lại được; dòng 57 tìm `escrow_id: orderId`).
- Thực tế quan sát: seller2 hiện `pending_balance=707` trong khi tổng escrow HOLDING của seller2 = 0 (một phần có thể do A7 giữ tiền rút, nhưng refund khiếu nại chắc chắn để lại pending "ma"). Pending ma này có thể "che" thiếu hụt và làm sai lệch số liệu ví. Chi tiết để A8 xác nhận.
- Gợi ý sửa: dùng chung `adminRefundEscrow` (sau khi sửa race) cho luồng khiếu nại.

### [LOW] Gia hạn escrow đã RELEASED/REFUNDED vẫn thành công
- Vị trí: be/src/services/escrow.service.ts:300-324 (không kiểm `status`).
- Tái hiện: `POST /escrow/9a5b3915…/extend {"extraDays":5}` trên escrow RELEASED → 200, release_at đổi.
- Gợi ý sửa: chỉ cho phép khi `HOLDING`/`DISPUTED`.

### [LOW] Ghi chú admin không lưu (extend) / không hiển thị (release, refund)
- Vị trí: escrow.service.ts:318-324 bỏ qua `note`, không ghi `extend_note`; getAllEscrowForAdmin (service:111-122) không trả `release_note`/`extend_note`; FE escrow.admin.tsx:420 ghi "sẽ lưu vào log".
- Gợi ý sửa: lưu `extend_note` (nên là lịch sử, không ghi đè), trả về và hiển thị trong danh sách.

### [LOW] Mã lỗi / thông báo lỗi chưa chuẩn
- Escrow không tồn tại → 400 (nên 404) — controller:23,36,57.
- Gọi release/refund không có body JSON → 400 "Cannot read properties of undefined (reading 'note')" (controller:18,31,44) — nên `req.body ?? {}`.
- Token sai → 403 thay vì 401 (be/src/middleware/VerifyToken.ts:42). Lỗi auth trả `{error}` nhưng FE chỉ đọc `message` (escrow.admin.tsx:82,215) → admin thấy câu chung chung.
- Note auto-release cứng "(3 ngày)" (service:347) dù escrow đã gia hạn.

### [LOW] Ghi nhận khác (ngoài phạm vi chính, liên quan dữ liệu escrow)
- Buyer mua lại cùng 1 dataset nhiều lần đều tạo order + escrow mới (đã mua dataset b98dc423 4 lần) — Order.service.ts:69-159 không kiểm trùng.
- Không có phí sàn: seller nhận 100% khi release.
- Không có lọc/tìm kiếm/phân trang trên trang admin escrow (tải toàn bộ bảng).

## Dữ liệu test đã tạo
- Tài khoản: chỉ dùng buyer1 (không tạo user mới, không dùng admin adjust).
- Order (buyer1): 02069731-4450-4afd-9c21-710015b51fdd, 7d0693db-7974-4a3f-914f-952687a1664c, d9cd4ed3-9b66-407f-951a-339ee763a15d, cef9b81a-375b-43b8-b26d-99f673314cab, 8a6ebd2c-bf89-4bd0-9c65-d9a8d9fa7e02, 5c91a434-5182-475b-a9fb-ca7aced1c5e9.
- Escrow: E_A 9a5b3915… (RELEASED), E_B c8ac9774… (REFUNDED — **refund kép**), E_C 0178c58f… (RELEASED bởi cron), E_D 72cd0473… (REFUNDED), E_5 bbdbd49a… (RELEASED), E_6 1d841eaa… (RELEASED).
- WalletTransaction: các bản ghi PURCHASE/ESCROW_RELEASE/ESCROW_REFUND gắn các order trên; note có tiền tố `qa_escrow`.
- **Số dư bị lệch cần dọn**: buyer1 hiện bal=803, đúng ra 504 (dư 299 do refund kép); seller1 pending_balance bị trừ thừa 299 tại thời điểm 16:39:56 (sau đó lẫn với giao dịch của agent khác). Số dư cuối khi kết thúc test: buyer1 bal=803 pend=0 · seller1 bal=1996 pend=0 · seller2 bal=0 pend=707. Khuyến nghị khôi phục từ `docs/admin-test/backup/before_admin_test.dump` sau đợt test.
