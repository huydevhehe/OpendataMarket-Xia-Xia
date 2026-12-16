# Báo cáo test — M8. Khiếu nại (complaints)
Ngày: 2026-12-16 · Tester: subagent A8

## Tóm tắt
- Tổng TC: 23 · Pass: 8 · Fail: 14 · Không test được: 1
- Kết luận: FE gọi đúng API và luồng cơ bản (tạo → seller phản hồi → admin hoàn/đóng) chạy được. Nhưng **chưa dùng được trên môi trường thật**: hoàn tiền không có kiểm tra trạng thái nên có thể hoàn nhiều lần (sinh tiền), hoàn bằng escrow của đơn khác, hoàn sau khi đã đóng. Seller không bị trừ `pending_balance` khi hoàn tiền. Buyer khiếu nại được đơn của người khác, seller phản hồi được khiếu nại của seller khác. Tạo khiếu nại cũng không đóng băng escrow.

Tổng hợp tiền của buyer2 trong lúc test: 1000 → 303 (mua 3 đơn: 299 + 199 + 199) → 602 (hoàn C1, đúng) → 901 (hoàn C1 lần 2) → 1100 (hoàn C2 sau khi đã đóng) → **1399** (hoàn C3 bằng escrow của O1). Nếu chỉ hoàn hợp lệ C1 thì buyer2 phải còn **602**, tức hệ thống đã sinh ra **797** không có nguồn gốc. `pending_balance` của seller1 vẫn giữ 299 (O1, escrow đã REFUNDED), của seller2 vẫn giữ 199 (O2, escrow đã REFUNDED).

## Bảng đối chiếu API FE ↔ BE
| Chức năng | FE gọi (file:dòng) | BE route → controller | Khớp? | Ghi chú |
|---|---|---|---|---|
| Admin xem danh sách | `GET /api/complaints/admin` — fe/src/features/admin/complaints.admin.tsx:38 | complaint.route.ts:24 → `getAdminComplaints` → service `getAdminComplaints` (include buyer, seller, order.escrow) | Có | Response là mảng thẳng, FE `setComplaints(res.data)` đúng. FE đọc `reason, buyer.full_name, seller.full_name, phone, status, order.escrow.escrow_id`, tất cả đều có. FE không hiển thị số tiền, dataset, trạng thái escrow, email. |
| Admin hoàn tiền | `PATCH /api/complaints/:id/admin/refund` body `{escrow_id}` — complaints.admin.tsx:71-75 | route:16 → `adminRefundController` → `complaintService.adminRefund(id, escrow_id)` | Có | Tham số service tên `orderId` nhưng thực chất là escrow_id (complaint.service.ts:48,57). BE không đối chiếu escrow với đơn của khiếu nại. |
| Admin đóng | `PATCH /api/complaints/:id/admin/close` body `{}` — complaints.admin.tsx:91-95 | route:18 → `adminClose` → `adminCloseComplaint` | Có | Không kiểm tra trạng thái. |
| Buyer tạo | `POST /api/complaints` `{order_id, seller_id, reason, phone}` — fe/src/app/history/page.tsx:113-122 | route:12 → `create` | Có | `seller_id` lấy từ client (`dataset.seller_id`), BE tin luôn. |
| Seller xem | `GET /api/complaints/seller` — fe/src/features/seller/complaints.seller.tsx:38 | route:21 → `getSellerComplaints` | Có | |
| Seller phản hồi | `PATCH /api/complaints/:id/seller` `{action}` — complaints.seller.tsx:56-60 | route:14 → `sellerRespond` | Có | Không kiểm tra seller có sở hữu khiếu nại không. |
| Buyer xem trạng thái | `GET /order` (include complaint, escrow) — history/page.tsx:80 | Order.service.ts:17-25 | Có | |

## Kết quả test case
Biến dùng: `U=http://localhost:3001/api/complaints`, token lấy qua `POST /login`. Seller1 = `205410a5…`, seller2 = `861398c3…`, buyer2 = `868bfbce…`, qa buyer = `67d7d499…`.

| TC | Mô tả | Kết quả | Bằng chứng (lệnh curl + response rút gọn) |
|---|---|---|---|
| 8.1 | Admin xem danh sách: đơn, buyer, seller, nội dung, phản hồi seller, trạng thái | PASS | `curl $U/admin -H "Authorization: Bearer $ADMIN"` → mảng 3 phần tử, mỗi phần tử có `reason, phone, status, seller_action, buyer{full_name,email}, seller{…}, order{…, escrow{escrow_id,status,amount}}`. Không có `password_hash`. (UI chỉ hiển thị một phần, xem lỗi LOW.) |
| 8.1b | Phân quyền endpoint admin | PASS | `GET $U/admin` không token → 401 `{"error":"Thiếu token"}`. Token buyer/seller → 403 `Forbidden: insufficient role`. `PATCH $U/x/admin/refund` buyer → 403. `PATCH $U/x/admin/close` seller → 403. `POST $U` bằng admin → 403. |
| 8.2 | Admin hoàn tiền C1 (seller1 đã chọn REQUEST_REFUND) | **FAIL** | `curl -X PATCH $U/55d9097c…/admin/refund -d '{"escrow_id":"9b785750…"}'` → 200 `status:"ADMIN_REFUNDED"`. Trước: buyer2 balance=303, seller1 pending=599. Sau: buyer2=602 (+299 ✔), escrow 9b785750 = REFUNDED ✔, **seller1 pending=599 (không giảm 299)** ✘. Giao dịch ví ghi `type:"ADJUST"` thay vì `ESCROW_REFUND`. |
| 8.2b | Sau khi hoàn qua khiếu nại thì không release được escrow nữa | PASS | `POST /escrow/9b785750…/release` → 400 `Chỉ escrow đang giam mới được giải ngân`. |
| 8.3 | Admin đóng khiếu nại C2 (seller2 chọn COMPENSATED) | PASS | `PATCH $U/6aa5c8ca…/admin/close` → 200 `status:"ADMIN_CLOSED"`. Ví không đổi (buyer2=901, seller2 pending không đổi), escrow d5206f8d vẫn HOLDING. |
| 8.4a | Hoàn tiền 2 lần (C1) | **FAIL – CRITICAL** | Gọi lại đúng lệnh ở 8.2 → 200 `success:true`. buyer2 602 → **901** (+299 lần 2) dù escrow đã REFUNDED. Lịch sử ví buyer2 có 2 dòng `ADJUST 299 …4e6d196e`. |
| 8.4b | Hoàn tiền khi escrow đã release (C3/O3) | PASS (sai mã HTTP) | `POST /escrow/d830bf0b…/release` → 200 RELEASED. Sau đó `PATCH $U/603a6108…/admin/refund -d '{"escrow_id":"d830bf0b…"}'` → **500** `{"message":"Escrow already released, cannot refund"}`. Ví không đổi. Bị chặn đúng nhưng trả 500 thay vì 400/409. |
| 8.4c | Đóng rồi hoàn (C2) | **FAIL – CRITICAL** | C2 đang `ADMIN_CLOSED`. `PATCH $U/6aa5c8ca…/admin/refund -d '{"escrow_id":"d5206f8d…"}'` → 200, status đổi thành `ADMIN_REFUNDED`. buyer2 901 → 1100. seller2 pending không bị trừ 199. Seller đã đền bù mà buyer vẫn được hoàn tiền. |
| 8.4d | Hoàn rồi đóng (C1) | **FAIL** | C1 `ADMIN_REFUNDED` → `PATCH $U/55d9097c…/admin/close` → 200 `status:"ADMIN_CLOSED"`. Trạng thái cuối bị ghi đè, mất dấu là đã hoàn tiền. |
| 8.4e | Hoàn tiền khiếu nại A bằng escrow_id của đơn khác | **FAIL – CRITICAL** | C3 thuộc đơn O3 (afe71853). `PATCH $U/603a6108…/admin/refund -d '{"escrow_id":"9b785750…"}'` (escrow của O1, đã REFUNDED 2 lần) → 200. buyer2 1100 → **1399**. |
| 8.4f | Đóng 2 lần | PASS | `PATCH …/admin/close` lần 2 → 200, không ảnh hưởng tiền. |
| 8.5a | Buyer khiếu nại đơn không phải của mình | **FAIL – CRITICAL** | qa_complaint_buyer (không có đơn nào) gửi `POST $U -d '{"order_id":"afe71853…"(đơn của buyer2),"seller_id":"205410a5…","reason":"…","phone":""}'` → 200, tạo khiếu nại C3 với `buyer_id=67d7d499…`. Đơn O3 bị chiếm khiếu nại (`order_id @unique`), nên chủ đơn thật là buyer2 không khiếu nại được nữa. |
| 8.5b | Khiếu nại đơn miễn phí | SKIP | Không tạo được đơn miễn phí qua API: `POST /order {"dataset_id":"b5faacd5…"}` (giá 0) → 500 `Giá dataset không hợp lệ`. Đơn 0đ có sẵn (894cf43f) là của buyer1 nên không đụng vào. Theo code (complaint.controller.ts:43-67) BE không kiểm tra số tiền đơn, nên nhiều khả năng khiếu nại đơn 0đ sẽ được chấp nhận. Kết luận này chỉ suy ra từ code. |
| 8.5c | Khiếu nại 2 lần cùng đơn | PASS | `POST $U` lại cho O1 → 400 `Order already has complaint`. |
| 8.5d | Giả mạo seller_id | **FAIL – HIGH** | C3 gửi `seller_id`=seller1 trong khi O3 là đơn của seller2 → chấp nhận. `GET $U/seller` bằng seller1 hiện C3, bằng seller2 không thấy. Seller thật không biết có khiếu nại. |
| 8.6 | Seller phản hồi khiếu nại của seller khác | **FAIL – HIGH** | seller2 gửi `PATCH $U/55d9097c…/seller -d '{"action":"COMPENSATED"}'` (C1 của seller1) → 200 `status:"SELLER_COMPENSATED"`. seller1 cũng chọn REQUEST_REFUND được cho C3 dù escrow O3 là của seller2. |
| 8.7 | Seller đổi phản hồi / phản hồi sau khi admin xử lý | **FAIL** | seller1 `PATCH $U/55d9097c…/seller -d '{"action":"REQUEST_REFUND"}'` sau khi đã có COMPENSATED → 200 `SELLER_REFUND`. Service không kiểm tra trạng thái nên vẫn ghi đè được cả khi khiếu nại đã ở ADMIN_*. |
| 8.8 | Input sai / id không tồn tại | **FAIL** | `POST $U -d '{}'` → 500. `POST $U` với order_id="nope" → 500. `PATCH …/seller -d '{"action":"HACK"}'` → 500. Body rỗng → 500. `PATCH /<uuid-không-tồn-tại>/admin/close` → 500. `…/admin/refund` không body → 500 `Cannot destructure property 'escrow_id' of 'req.body' as it is undefined.` (lộ lỗi nội bộ). escrow sai → 500 `Escrow not found`. `phone:""` vẫn được chấp nhận. |
| 8.9 | Khiếu nại có đóng băng escrow không | **FAIL – HIGH** | Sau khi tạo C1, C2, C3 cả 3 escrow vẫn `HOLDING` (snapshot "after-complaints-created"). Admin release được escrow O3 khi C3 còn mở (200). Cron `autoReleaseExpiredEscrows` (index.ts:202-204, escrow.service.ts:333-337) release mọi escrow HOLDING đến hạn, kể cả khi đang có khiếu nại. Enum `DISPUTED` không được dùng ở đâu. |
| 8.10 | FE admin: nút gọi đúng API | PASS | complaints.admin.tsx:71-75 / 91-95 khớp route, method, body. Nút hoàn chỉ hiện khi `SELLER_REFUND` (:142), nút đóng chỉ hiện khi `SELLER_COMPENSATED` (:152). Kết luận từ đọc code. |
| 8.11 | FE admin: xử lý lỗi / empty / loading | **FAIL – LOW/MEDIUM** | Lỗi load bị nuốt (:43-44), nên UI báo "Không có khiếu nại nào" (:112). Không có token thì `loading` kẹt ở true mãi (:28-34). Lỗi hoàn/đóng chỉ báo câu chung, không hiển thị `err.response.data.message` (:84, :107). Khiếu nại `PENDING` không có nút nào cho admin, nên seller im lặng thì treo vô hạn. Không hiển thị số tiền / trạng thái escrow. |
| 8.12 | FE buyer/seller: text & luồng | **FAIL – MEDIUM** | Nút "Khiếu nại" hiện cho mọi đơn kể cả đơn đã có khiếu nại (history/page.tsx:324-337). Mọi lỗi đều báo "bạn đã khiếu nại đơn này rồi" (:140-147). UI seller ghi "Nếu bạn không xử lý trong 24H, admin sẽ tự động duyệt hoàn tiền" (complaints.seller.tsx:120-123), UI buyer ghi "nếu bạn không có ý kiến trong 24H tiền sẽ tự động duyệt cho seller" (history:262-263). BE không có logic này (grep không thấy cron/complaint nào ngoài route). |
| 8.13 | Toàn vẹn giao dịch khi hoàn tiền | **FAIL – MEDIUM** | complaint.service.ts:79-118 thực hiện 4 lệnh ghi (wallet, walletTransaction, escrow, complaint) **không dùng `$transaction`**. Lỗi giữa chừng sẽ để lại trạng thái lệch (buyer đã cộng tiền mà escrow vẫn HOLDING). Tx type `ADJUST` lẫn với điều chỉnh thủ công của admin. |

### Snapshot ví / escrow (GET /wallet, GET /escrow/admin bằng admin)
Lưu ý: seller1/seller2 cũng đang được tester A6/A7 thao tác song song, nên số dư seller thay đổi cả ngoài các bước của A8. Chỉ so chênh lệch ngay trước/sau từng thao tác.

| Thời điểm | buyer2 bal | seller1 pending | seller2 pending | Escrow O1 (9b78, 299) | O2 (d520, 199) | O3 (d830, 199) |
|---|---|---|---|---|---|---|
| Ban đầu | 1000 | 0 | 0 | – | – | – |
| Sau mua 3 đơn | 303 | 1496* | 1194* | HOLDING | HOLDING | HOLDING |
| Trước hoàn C1 | 303 | 599 | 505 | HOLDING | HOLDING | HOLDING |
| Sau hoàn C1 | 602 | **599** (không -299) | 505 | REFUNDED | HOLDING | HOLDING |
| Sau hoàn C1 lần 2 | **901** | 599 | 505 | REFUNDED | HOLDING | HOLDING |
| Sau đóng C2 | 901 | 599 | 405* | REFUNDED | HOLDING | HOLDING |
| Sau hoàn C2 (đã đóng) | **1100** | 599 | 405 (không -199) | REFUNDED | REFUNDED | HOLDING |
| Sau release O3 | 1100 | 599 | 201 (-199 ✔, balance +199) | REFUNDED | REFUNDED | RELEASED |
| Sau hoàn C3 sau release | 1100 (bị chặn) | 599 | 201 | REFUNDED | REFUNDED | RELEASED |
| Sau hoàn C3 bằng escrow O1 | **1399** | 599 | 801* | REFUNDED | REFUNDED | RELEASED |

\* thay đổi do tester khác (đơn của buyer1 / rút tiền), không phải do thao tác của A8.

## Lỗi phát hiện

### [CRITICAL] Hoàn tiền khiếu nại không kiểm tra trạng thái escrow/khiếu nại, hoàn được nhiều lần
- Vị trí: be/src/services/complaint.service.ts:56-73 (chỉ chặn `RELEASED`), :79-82
- Tái hiện: `PATCH /api/complaints/55d9097c…/admin/refund {"escrow_id":"9b785750…"}` gọi 2 lần. Cả 2 lần đều 200, buyer2 +299 mỗi lần.
- Mong đợi / Thực tế: Lần 2 bị từ chối vì escrow đã REFUNDED / Thực tế buyer được cộng tiền lần nữa, sinh tiền từ hư không. Không có chặn race (gọi song song cũng cộng nhiều lần).
- Gợi ý sửa: bọc trong `prisma.$transaction`, kiểm tra `escrow.status === "HOLDING"` và `complaint.status === "SELLER_REFUND"` (hoặc trạng thái cho phép), cập nhật có điều kiện (`updateMany where status=HOLDING`, kiểm tra count = 1). Tốt nhất là tái sử dụng `escrowService.adminRefundEscrow`.

### [CRITICAL] Hoàn tiền bằng escrow_id bất kỳ, không gắn với đơn của khiếu nại
- Vị trí: complaint.controller.ts:135-149, complaint.service.ts:56-58
- Tái hiện: C3 (đơn afe71853) + `{"escrow_id":"9b785750…"}` (escrow của đơn 4e6d196e) → 200, buyer2 +299.
- Mong đợi / Thực tế: escrow phải là `order.escrow` của khiếu nại / Thực tế BE dùng escrow do client gửi.
- Gợi ý sửa: bỏ `escrow_id` khỏi body, tìm escrow theo `complaint.order_id` (`escrow.order_id` là unique).

### [CRITICAL] Buyer khiếu nại được đơn không phải của mình, chiếm luôn quyền khiếu nại của chủ đơn
- Vị trí: be/src/controllers/complaint.controller.ts:43-67
- Tái hiện: user qa_complaint_buyer `POST /api/complaints {"order_id":"afe71853…" (của buyer2), …}` → 200.
- Mong đợi / Thực tế: 403/404 / Thực tế tạo được. Do `order_id @unique`, buyer2 không thể tự khiếu nại đơn của mình nữa. Có thể spam chặn khiếu nại mọi đơn trong hệ thống (order_id lộ qua nhiều API).
- Gợi ý sửa: load order, kiểm tra `order.buyer_id === req.user.user_id`, `order.status === completed`, `total_amount > 0`, escrow còn HOLDING. Lấy `seller_id` từ `order.dataset.seller_id`, không nhận từ body.

### [CRITICAL] Hoàn tiền được sau khi admin đã đóng khiếu nại (seller đã đền bù)
- Vị trí: complaint.service.ts:48-131 (không đọc complaint trước khi xử lý)
- Tái hiện: C2 `ADMIN_CLOSED` → `PATCH …/6aa5c8ca…/admin/refund {"escrow_id":"d5206f8d…"}` → 200, buyer2 +199, status thành ADMIN_REFUNDED.
- Mong đợi / Thực tế: 400 vì khiếu nại đã đóng / Thực tế hoàn tiền (buyer vừa được đền bù vừa được hoàn tiền).
- Gợi ý sửa: chỉ cho refund khi `status === "SELLER_REFUND"` (hoặc PENDING quá hạn theo chính sách). Trạng thái ADMIN_* là trạng thái cuối.

### [HIGH] Hoàn tiền qua khiếu nại không trừ `pending_balance` của seller
- Vị trí: complaint.service.ts:79-82 (chỉ tăng ví buyer). So sánh với escrow.service.ts:229-251 có trừ.
- Tái hiện: hoàn C1 → seller1 pending vẫn 599 (gồm 299 của escrow đã REFUNDED). Tương tự seller2 giữ 199 của O2.
- Mong đợi / Thực tế: pending seller -299 / Thực tế không đổi. pending_balance bị phình mãi (escrow đã REFUNDED nên không bao giờ release/refund được nữa), sai số liệu ví seller và tổng tiền hệ thống.
- Gợi ý sửa: dùng `escrowService.adminRefundEscrow` (đã trừ pending, log ESCROW_REFUND cho 2 bên, có transaction).

### [HIGH] Seller phản hồi được khiếu nại của seller khác; seller_id do client gửi nên giả mạo được
- Vị trí: complaint.controller.ts:78-89, complaint.service.ts:29-43; complaint.controller.ts:43 (`seller_id` từ body)
- Tái hiện: seller2 `PATCH /api/complaints/55d9097c…/seller {"action":"COMPENSATED"}` (khiếu nại của seller1) → 200. C3 tạo với seller_id=seller1 cho đơn của seller2 → seller1 thấy và chọn REQUEST_REFUND được, seller2 không thấy.
- Mong đợi / Thực tế: 403 / 200.
- Gợi ý sửa: `where: { id, seller_id: req.user.user_id }` và kiểm tra trạng thái `PENDING`. Suy seller_id từ đơn hàng.

### [HIGH] Khiếu nại không đóng băng escrow, tiền vẫn bị release (thủ công hoặc cron) khi khiếu nại đang mở
- Vị trí: complaint.service.ts:6-15 (không đổi escrow), escrow.service.ts:145, :333-337, index.ts:202-204
- Tái hiện: tạo C3 → escrow O3 vẫn HOLDING → `POST /escrow/d830bf0b…/release` → 200 RELEASED. Sau đó hoàn C3 bị chặn ("Escrow already released"), nên buyer mất quyền được hoàn tiền. Hạn release mặc định là 3 ngày, cron chạy định kỳ.
- Mong đợi / Thực tế: escrow chuyển `DISPUTED`, release bị chặn cho tới khi khiếu nại được giải quyết / Thực tế không có liên kết nào.
- Gợi ý sửa: khi tạo khiếu nại thì set escrow `DISPUTED`. Release/refund/cron chỉ xử lý theo luồng khiếu nại. Khi admin đóng thì đưa escrow về HOLDING hoặc release.

### [MEDIUM] Không có máy trạng thái: đóng sau hoàn, seller đổi phản hồi sau khi admin xử lý
- Vị trí: complaint.service.ts:33-42, :151-156
- Tái hiện: C1 ADMIN_REFUNDED → close → ADMIN_CLOSED. C1 COMPENSATED → seller đổi thành REQUEST_REFUND.
- Gợi ý sửa: kiểm tra trạng thái nguồn hợp lệ cho từng hành động, trả 400/409.

### [MEDIUM] Thiếu validate input, mọi lỗi đều trả 500 (có lộ message nội bộ)
- Vị trí: complaint.controller.ts:43-75, :78-103, :132-161
- Tái hiện: `POST /api/complaints {}` → 500. `action:"HACK"` → 500. id không tồn tại → 500. Refund không body → 500 `Cannot destructure property 'escrow_id' of 'req.body' as it is undefined.` Refund escrow đã release → 500 (nên là 400/409). `phone:""`, `reason` không giới hạn độ dài vẫn được chấp nhận.
- Gợi ý sửa: validate body (zod/joi), enum action, 404 cho id không tồn tại, 4xx cho lỗi nghiệp vụ.

### [MEDIUM] Refund không chạy trong transaction, loại giao dịch sai
- Vị trí: complaint.service.ts:79-118
- Mô tả: 4 lệnh ghi rời nhau. Giao dịch ví ghi `type: "ADJUST"` nên không phân biệt được với điều chỉnh tay của admin, seller không có dòng log nào.
- Gợi ý sửa: `$transaction` + `WalletTxType.ESCROW_REFUND` (như escrow.service).

### [MEDIUM] UI hứa "tự động sau 24H" nhưng BE không có logic
- Vị trí: fe/src/features/seller/complaints.seller.tsx:120-123; fe/src/app/history/page.tsx:262-263
- Mô tả: không có cron/logic nào xử lý khiếu nại quá hạn. Admin cũng không có nút xử lý khiếu nại `PENDING` (complaints.admin.tsx:142-159).
- Gợi ý sửa: cài cron đúng chính sách hoặc sửa text, và thêm hành động admin cho PENDING.

### [LOW] UI admin: nuốt lỗi, loading kẹt, thiếu thông tin
- Vị trí: complaints.admin.tsx:28-34 (không token thì loading mãi), :43-44 + :112 (lỗi API hiện "Không có khiếu nại nào"), :84/:107 (không hiển thị message BE), :81 (`window.location.reload()`). Không hiển thị số tiền, dataset, trạng thái escrow, email buyer/seller, ngày tạo. Nhiều `console.log` debug ở FE và BE (BE log toàn bộ danh sách khiếu nại kèm SĐT: complaint.controller.ts:121).
- Gợi ý sửa: hiển thị lỗi, thêm cột tiền/escrow, bỏ log nhạy cảm.

### [LOW] UI buyer: nút Khiếu nại luôn hiện, thông báo lỗi cố định
- Vị trí: fe/src/app/history/page.tsx:324-337, :140-147
- Mô tả: đơn đã có khiếu nại vẫn hiện nút. Mọi lỗi đều báo "bạn đã khiếu nại đơn này rồi". Sau khi gửi không reload, nên trạng thái khiếu nại không hiện ngay.

### [LOW] Giao dịch PURCHASE không có ref_order_id
- Vị trí: be/src/services/Order.service.ts:105-113
- Mô tả: lịch sử ví buyer2 có `PURCHASE -199 ref_order_id=null`, khó đối soát với các dòng hoàn tiền (có ref_order_id).

## Dữ liệu test đã tạo
- User: `qa_complaint_buyer@test.local` / `Qa@12345` (user_id `67d7d499-0365-4f65-947b-bdfcabf44d97`, ví `6c074190-7822-49fd-a06d-6e90a9b27dd1`, balance 0)
- Đơn của buyer2:
  - O1 `4e6d196e-9c47-46e4-9051-202e744acca7` (seller1, 299), escrow `9b785750-1268-45a5-9360-76651e6a9ca1`, REFUNDED
  - O2 `be509096-522a-4cbc-955a-9a527f19e1ca` (seller2, 199), escrow `d5206f8d-b59c-4e31-a4d4-929541a3a019`, REFUNDED
  - O3 `afe71853-a721-4aaa-b801-de9dc4c27de6` (seller2, 199), escrow `d830bf0b-904d-47a0-be6b-59a04e5ee750`, RELEASED
- Khiếu nại:
  - C1 `55d9097c-e50a-4c0d-9076-8f8b39361bd2` (O1, buyer2/seller1), ADMIN_CLOSED (đã hoàn 2 lần)
  - C2 `6aa5c8ca-82a3-489d-bb42-21ea69c44381` (O2, buyer2/seller2), ADMIN_REFUNDED (đóng rồi hoàn)
  - C3 `603a6108-a0f7-4ae0-9f51-216d70a58782` (O3, buyer = qa_complaint_buyer, seller_id giả = seller1), ADMIN_REFUNDED (hoàn bằng escrow O1)
- Ảnh hưởng tiền cần dọn: buyer2 balance hiện 1399 (đúng ra 602, dư 797: 299 + 199 + 299). seller1 `pending_balance` dư 299 (O1), seller2 `pending_balance` dư 199 (O2). wallet_transaction của buyer2: 4 dòng `ADJUST` ref 4e6d196e ×3 / be509096 ×1. Khôi phục: dùng backup `docs/admin-test/backup/before_admin_test.dump`.
