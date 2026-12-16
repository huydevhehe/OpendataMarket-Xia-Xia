# Báo cáo test — M3. Dataset
Ngày: 2026-12-16 · Tester: subagent A3

## Tóm tắt
- Tổng TC: 16 (6 TC kịch bản + 10 TC bổ sung) · Pass: 6 · Fail: 10 · Không test được: 0 (UI chỉ kiểm bằng đọc code)
- Kết luận: **menu Dataset chưa dùng được đúng nghĩa**. Admin xem được danh sách và xoá được dataset chưa có đơn. Nhưng nút bật/tắt Active/Hidden **không đổi gì cả mà vẫn báo thành công**, ô tìm theo người bán **luôn ra bảng rỗng**, và dataset đã có đơn **không xoá được** (lỗi FK trả về thô). Phía BE có lỗ hổng nặng: `GET /dataset/:id/preview?limit=N` không cần đăng nhập mà **lấy được toàn bộ file dataset trả phí**. Ngoài ra seller tự gán được `seller_id` (mass assignment), API public lộ số tài khoản ngân hàng của seller, và dataset đã ẩn vẫn mua được.

## Bảng đối chiếu API FE ↔ BE
| Chức năng | FE gọi (file:dòng) | BE route → controller | Khớp? | Ghi chú |
|---|---|---|---|---|
| Danh sách tất cả | `useDatasets(token)` → `GET /dataset` + Bearer (dataset.admin.tsx:52, datasetService.tsx:5-11) | `GET /dataset` verifyToken + requireRole(seller,admin) → `getAll` → `service.getAll` (dataset.route.ts:17, Dataset.service.ts:18-27) | Một phần | BE trả mảng thẳng, FE đọc mảng → OK. FE hiện `d.seller?.email` (dataset.admin.tsx:154) nhưng BE chỉ select `user_id, full_name` → email không bao giờ hiện. Seller cũng gọi được route này và thấy dataset của **mọi** seller (kể cả đang ẩn). |
| Tìm theo tên người bán | `useDatasetBySellerName(name)` → `GET /dataset/seller/name/:name` (dataset.admin.tsx:51, datasetService.tsx:31-34) | `getBySellerName` (Dataset.controller.ts:105-121) | **KHÔNG** | BE trả `{message, data:[...]}`, còn FE `Array.isArray(rawData) ? rawData : []` (dataset.admin.tsx:54) → luôn ra `[]`. Không có kết quả thì BE trả 404 → react-query báo lỗi. Hook được gọi có điều kiện (dòng 50-52), vi phạm Rules of Hooks. |
| Bật/tắt Active | `updateDataset.mutateAsync({ id, data: { is_active } })` (dataset.admin.tsx:64-67) | Hook nhận `{ id, formData }` (useDataset.tsx:71-72) → `PUT /dataset/:id` với body `undefined` → `update` (Dataset.controller.ts:125-170) | **KHÔNG** | Lệch tên field `data` với `formData` → PUT gửi đi không có body → BE update rỗng, trả 200 → FE toast "thành công" nhưng trạng thái không đổi. |
| Xem chi tiết | `useDatasetById(id)` → `GET /dataset/:id` (dataset.admin.tsx:60) | `getById` public (route:10, service:43-53) | Một phần | FE đọc title, description, price_vnd, seller.full_name, seller.email, category.name, is_active. Không có `seller.email`. BE lại trả kèm `bank_name/bank_account/bank_user_name` của seller cho bất kỳ ai. |
| Xoá | `deleteDataset.mutateAsync(id)` → `DELETE /dataset/:id` (dataset.admin.tsx:77) | `remove` (controller:174-182, service:104-113) | Có | Gọi đúng. Lỗi FK trả 400 kèm stack Prisma; FE chỉ toast "Xóa thất bại!" chung chung. |
| Preview / sample / download | Admin page không có | `/:id/preview`, `/:id/sample`, `/:id/download` | — | Admin UI không có nút xem preview hay tải file (TC3.3 chỉ test được qua API). |
| Duyệt / từ chối | Không có | Không có | — | Không có quy trình duyệt. Schema chỉ có `is_active: Boolean`, không có status pending/approved/rejected. |

## Kết quả test case
| TC | Mô tả | Kết quả | Bằng chứng |
|---|---|---|---|
| TC3.1 | Admin xem toàn bộ dataset (mọi seller, mọi trạng thái) | **PASS** (API) / FAIL nhẹ (UI thiếu email) | `curl -H "Authorization: Bearer $A" /dataset` → mảng có cả dataset `is_active:false` (qa_ds_s1_paid) của cả 2 seller. Keys seller: `{user_id, full_name}`, không có email. |
| TC3.2 | Ẩn/hiện, đổi trạng thái | **FAIL** | Giả lập đúng request FE gửi: `curl -X PUT /dataset/$D2 -H "Authorization: Bearer $A"` (không body) → `200`, `"is_active":true` (không đổi). Gửi đúng body thì BE chạy: `-H 'Content-Type: application/json' -d '{"is_active":false}'` → `"is_active":false`. Lỗi nằm ở FE (dataset.admin.tsx:64-67 và useDataset.tsx:71). Không có endpoint duyệt/từ chối. |
| TC3.3 | Chi tiết, preview, tải file/sample | **FAIL** | Chi tiết: 200, có lộ thông tin bank (xem lỗi). Preview: `curl "/dataset/$D1/preview?limit=100000"` (không token, D1 trả phí + đang ẩn) → trả cả 80/80 dòng. Sample: chạy 3 lần trên cùng dataset → `200 537B`, `200 537B`, `200 0B`; lần chạy đầu trên D1 cũng ra file rỗng → race condition. |
| TC3.4 | Xoá dataset đã có đơn hàng | **FAIL** | qa_ds_buyer mua `qa_ds_admin_withorder` → `curl -X DELETE /dataset/43a1a822-... -H "Bearer $A"` → `400 {"error":"\nInvalid \`prisma.dataset.delete()\` invocation in\nD:\\dự án ...\\dataset.service.ts:112:37 ... Foreign key constraint violated on the constraint: \`Escrow_order_id_fkey\`"}`. Không xoá được, lộ đường dẫn/stack. Cách duy nhất còn lại là ẩn, mà nút ẩn trên UI đang hỏng (TC3.2). |
| TC3.5 | Seller sửa/xoá dataset của seller khác | **PASS** (chặn được) / sai mã lỗi | `curl -X PUT /dataset/$D2 -H "Bearer $S2" -F title=hacked` → `400 {"error":"Forbidden: bạn không phải owner dataset này"}`. DELETE cũng vậy. Chặn đúng, nhưng nên trả 403. **Có cách vòng qua: xem TC-B1 (chủ dataset tự chuyển `seller_id`).** |
| TC3.6 | `GET /dataset/:id/download` không token | **PASS** | Dataset trả phí D1: không token → `401`; buyer1 → `403`; seller2 → `403`; token giả → `401`; chủ sở hữu → `200 1000B`; admin `?token=` → `200`. Dataset seed miễn phí không token → `200` (đúng thiết kế). `/upload/datasets/...` static → `404` (không lộ). Buyer đã mua → `200`. |
| TC-B1 | Mass assignment `seller_id` khi tạo/sửa | **FAIL** | `curl -X POST /dataset -H "Bearer $S1" -F seller_id=861398c3-...(seller2) ...` → `201 "seller_id":"861398c3-..."`. `curl -X PUT /dataset/ba6f08ee... -H "Bearer $S1" -F seller_id=<seller2>` → `200 "seller_id":"861398c3..."`. Trường không có trong schema (`-F foo=bar`) → 400 kèm stack Prisma. |
| TC-B2 | Validate giá | **FAIL** | `-F price_vnd=-500` → `201 "price_vnd":-500`. PUT `price_vnd=-1` → `200`. PUT `price_vnd=abc` → `200 "price_vnd":null`. Sau đó downloadFile coi dataset là **miễn phí** (`!dataset.price_vnd`) → ai cũng tải được (Dataset.controller.ts:243). |
| TC-B3 | Validate title / field bắt buộc | **FAIL** | PUT `-F title=` → `200 "title":""`. POST thiếu title/category → `400` kèm toàn bộ thông báo Prisma (đường dẫn file D:\\..., code). |
| TC-B4 | Upload file sai định dạng | **FAIL** | `-F file_url=@qa_ds.exe` → `500` HTML `Error: File dataset không hợp lệ at fileFilter (D:\dự án ...\uploadBoth.ts:33:19)`, lộ stack. Không có giới hạn kích thước (uploadBoth.ts:39 không có `limits`). |
| TC-B5 | Mặc định `is_active` khi tạo | **FAIL** | Tạo mà không gửi `is_active` (qa_ds_priceabc) → `is_active:false`, vì controller dùng `req.body.is_active === "true"` (Dataset.controller.ts:42), đè mất default `true` của schema. |
| TC-B6 | Dataset đã ẩn vẫn mua được | **FAIL** | `qa_ds_admin_hidden` (`is_active:false`, giá 1): `curl -X POST /order -H "Bearer $QB" -d '{"dataset_id":"87da9395-..."}'` → `200 "status":"completed"`, ví 15 → 14. Order.service.ts:68-77 không kiểm `is_active`. |
| TC-B7 | API public lộ dataset ẩn và bank info | **FAIL** | `curl /dataset/$D1` (không token, D1 ẩn) → 200, `"seller":{"bank_name":"台灣銀行","bank_account":"000111222333","bank_user_name":"陳大文"}`. `/dataset/seller/name/陳` và `/dataset/seller/:id` cũng trả cả dataset ẩn. |
| TC-B8 | Phân quyền GET/PUT/DELETE /dataset | **PASS** | Không token → 401 `Thiếu token`; buyer → 403 `Forbidden: insufficient role`. |
| TC-B9 | id không tồn tại / xoá 2 lần | **PASS** (sai mã) | GET → 404. PUT/DELETE id không tồn tại → `400 Dataset not found` (nên là 404). Xoá lần 2 → `400 Dataset not found`. |
| TC-B10 | Xoá dataset chưa có đơn (admin/owner) | **PASS** | Admin xoá 772c21a8 → `200 Deleted successfully`; seller1 xoá dataset của chính mình → 200. File vật lý không bị xoá (rác, xem lỗi LOW). |

## Lỗi phát hiện

### [CRITICAL] Preview public với `limit` không giới hạn → lấy được toàn bộ file dataset trả phí/đang ẩn
- Vị trí: be/src/controllers/Dataset.controller.ts:184-206 (`const limit = Number(req.query.limit) || 5`), be/src/routes/dataset.route.ts:12 (không có auth)
- Tái hiện: `curl "http://localhost:3001/dataset/<id_trả_phí>/preview?limit=100000"` (không token) → JSON có toàn bộ dòng (80/80 dòng với D1 giá 100, is_active=false).
- Mong đợi / Thực tế: preview chỉ được vài dòng mẫu / lấy được cả file, không cần mua → mất doanh thu.
- Gợi ý sửa: `limit = Math.min(Number(limit)||5, 10)`; với dataset ẩn chỉ cho admin hoặc owner xem preview.

### [HIGH] Nút bật/tắt Active/Hidden không làm gì nhưng vẫn báo thành công
- Vị trí: fe/src/features/admin/dataset.admin.tsx:64-67 gửi `{ id, data: {...} }`; fe/src/hooks/dataset/useDataset.tsx:71-72 lại destructure `{ id, formData }`
- Tái hiện: bấm Switch → hook gọi `PUT /dataset/:id` với body `undefined`. Bằng curl: `curl -X PUT /dataset/$D2 -H "Bearer $A"` → 200, `is_active` không đổi.
- Mong đợi / Thực tế: đổi trạng thái / không đổi, toast "Cập nhật trạng thái thành công!". (TS cũng phải báo lỗi type ở đây, nhưng `tsc` FE đang dừng sớm vì lỗi cú pháp ở wallet/page.tsx:354 và footer.tsx:239, ngoài phạm vi M3.)
- Gợi ý sửa: tạo `FormData` với `is_active` rồi gọi `mutateAsync({ id, formData })`, hoặc thêm một hook/endpoint `PATCH /dataset/:id/status` riêng.

### [HIGH] Tìm theo tên người bán luôn ra rỗng
- Vị trí: fe/src/features/admin/dataset.admin.tsx:50-54; be/src/controllers/Dataset.controller.ts:113-116
- Tái hiện: `curl /dataset/seller/name/%E9%99%B3` → `{"message":"...","data":[...]}`. FE kiểm `Array.isArray(rawData)` → false → `[]` → "Không có dataset nào". Không khớp thì BE trả 404 → query lỗi.
- Gợi ý sửa: FE đọc `res.data.data` (hoặc BE trả mảng), không khớp thì trả 200 + `[]`. Gọi cả 2 hook không điều kiện, dùng `enabled` (đang vi phạm Rules of Hooks: đổi qua lại giữa 2 hook làm thứ tự hook thay đổi). Nên debounce và lọc phía client trên danh sách admin.

### [HIGH] Không xoá được dataset đã có đơn, lỗi Prisma trả thô
- Vị trí: be/src/services/Dataset.service.ts:112; be/prisma/schema.prisma:156 (Order onDelete Cascade), :307 (Escrow → Order **không** cascade), :190 (Review → Dataset không cascade)
- Tái hiện: mua 1 dataset → `DELETE /dataset/43a1a822-...` (admin) → `400 ... Foreign key constraint violated: Escrow_order_id_fkey`, kèm đường dẫn file server.
- Mong đợi / Thực tế: chặn có thông báo rõ ("Dataset đã có đơn, chỉ có thể ẩn") hoặc soft-delete / FK error lộ stack. Nếu sau này Escrow được cascade thì Order + Transaction sẽ bị xoá theo → mất lịch sử mua hàng.
- Gợi ý sửa: kiểm `orders.count > 0` trước khi xoá, trả 409; dùng soft delete (`is_active=false`/`deleted_at`). Không cascade xoá Order.

### [HIGH] Mass assignment: seller gán được `seller_id` (và mọi field) khi tạo/sửa
- Vị trí: be/src/services/Dataset.service.ts:9-14 (`{ seller_id: sellerId, ...data }`, data đè seller_id), :97-100 (`data` = req.body); controller:38-47, :142
- Tái hiện: `curl -X POST /dataset -H "Bearer $S1" -F seller_id=<seller2_id> -F title=... -F category_id=... -F file_url=@x.csv` → 201, dataset thuộc seller2. PUT `-F seller_id=<id>` → chuyển quyền sở hữu.
- Mong đợi / Thực tế: seller_id lấy từ token / lấy từ body → giả mạo người bán, đẩy dataset sang tài khoản khác (doanh thu escrow sẽ chảy về seller bị gán).
- Gợi ý sửa: whitelist field (title, description, category_id, price_vnd, price_eth, is_active) và validate bằng zod.

### [MEDIUM] API public lộ thông tin ngân hàng của seller
- Vị trí: be/src/services/Dataset.service.ts:47
- Tái hiện: `curl http://localhost:3001/dataset/b98dc423-ae05-43f2-86f1-41679092b2be` → `"bank_account":"000111222333","bank_name":"台灣銀行"`.
- Gợi ý sửa: chỉ select `user_id, full_name` cho route public.

### [MEDIUM] Dataset ẩn vẫn mua được và vẫn xem được qua API public
- Vị trí: be/src/services/Order.service.ts:68-77 (không kiểm `is_active`); Dataset.controller.ts:78-82, :105-121; route `/seller/:id`
- Tái hiện: `POST /order {"dataset_id":"87da9395-..."}` (dataset ẩn) → 200 completed. `GET /dataset/<id_ẩn>` không token → 200.
- Gợi ý sửa: Order.create chặn khi `!dataset.is_active`; route public chỉ trả dataset active (trừ owner/admin).

### [MEDIUM] Thiếu validate giá/tiêu đề; giá không hợp lệ biến dataset trả phí thành miễn phí
- Vị trí: Dataset.controller.ts:40, :144 (`Number(abc)` → NaN → Prisma lưu null), :243 (`isFree = !dataset.price_vnd ...`)
- Tái hiện: PUT `price_vnd=abc` → `price_vnd:null` → download không cần token. Giá âm (-500) được chấp nhận. Tiêu đề rỗng được chấp nhận.
- Gợi ý sửa: validate `price_vnd >= 0` và là số hữu hạn, title không rỗng; trả 400 rõ ràng.

### [MEDIUM] `/dataset/:id/sample` bị race condition, đôi khi trả file rỗng
- Vị trí: be/src/controllers/Dataset.controller.ts:311-334 (gửi file khi `readStream` close, chưa chờ `writeStream` finish; file tạm `sample_${id}.csv` dùng chung cho các request đồng thời)
- Tái hiện: gọi `curl /dataset/b98dc423-.../sample` 3 lần liên tiếp → `537B, 537B, 0B`; lần đầu trên D1 cũng rỗng.
- Gợi ý sửa: stream thẳng N dòng ra response, hoặc chờ `writeStream.on('finish')` và đặt tên file tạm duy nhất cho mỗi request.

### [MEDIUM] Seller xem được tất cả dataset của mọi seller (kể cả đang ẩn) qua `GET /dataset`
- Vị trí: be/src/routes/dataset.route.ts:17, controller:66-69 (không lọc theo role)
- Tái hiện: `curl -H "Bearer $S1" /dataset` → trả dataset của cả 陳大文 và seller2.
- Gợi ý sửa: role seller thì lọc `seller_id = user_id`.

### [MEDIUM] Mặc định `is_active=false` khi không gửi field
- Vị trí: be/src/controllers/Dataset.controller.ts:42
- Gợi ý sửa: `is_active: req.body.is_active === undefined ? true : req.body.is_active === "true"` (hoặc định rõ nghiệp vụ "chờ duyệt").

### [LOW] Mã lỗi và thông báo lỗi
- Forbidden và Not found đều trả 400 (Dataset.controller.ts:167-168, :180) → nên là 403/404.
- Lỗi Prisma trả nguyên văn kèm đường dẫn `D:\dự án đài loan\...` (controller:58, :168, :181).
- File sai định dạng → 500 HTML stack trace (uploadBoth.ts:33, không có error handler cho multer). Không có `limits.fileSize`.

### [LOW] UI admin
- Cột "Người bán" hiện email `d.seller?.email` nhưng BE không trả email (dataset.admin.tsx:154, :231).
- Header trộn tiếng Trung/Việt ("價格 (NT$)"). Không có phân trang, không có preview/tải file cho admin, không có lọc theo trạng thái.
- Token lấy trực tiếp từ `localStorage` lúc render (dataset.admin.tsx:44-47), nên lỗi khi SSR nếu component bị render phía server.
- Xoá dataset / tạo lỗi / thay file không xoá file vật lý → rác ở `be/public/upload/datasets` (9 file từ lần test này).
- FE truyền token qua query `?token=` khi tải file (fe/src/lib/datasetDownloadUrl.ts:5) → token lọt vào log/history.

## Dữ liệu test đã tạo
- User buyer: `qa_ds_buyer@test.local` / `Qa@12345` (user_id `7ef713a5-efaf-4104-b90c-11351826861d`). Wallet được admin adjust +20 (lý do "qa_ds test"), số dư còn 14.
- Dataset còn lại (owner = admin, không xoá được vì có đơn/escrow):
  - `43a1a822-3192-40df-8e6a-0325fe6fdce3` qa_ds_admin_withorder (giá 5, active) — order `6497ab3a-ad53-47fb-96ae-48d7a595400a` + escrow HOLDING 5
  - `87da9395-4ffc-40e4-bf9a-5b933b62ff04` qa_ds_admin_hidden (giá 1, hidden) — order `a485f7f0-b4ac-426e-ab9c-0bafa5c93fa2` + escrow HOLDING 1
  - → pending_balance của **ví admin** +6 (cố ý dùng admin làm owner để không ảnh hưởng ví seller1/seller2).
- Dataset đã tạo rồi xoá: ce248eba (qa_ds_s1_paid), 8ddd9734 (qa_ds_s1_second), d960a41d (qa_ds_spoof_owner), ba6f08ee (qa_ds_negprice), 772c21a8 (qa_ds_priceabc).
- File rác trong `be/public/upload/datasets/` có tiền tố `1797439…` (khoảng 9 file).
- Không thay đổi dataset seed nào.
