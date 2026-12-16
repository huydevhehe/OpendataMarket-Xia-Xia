# Báo cáo test — M4. Seller (duyệt xác minh seller)
Ngày: 2026-12-16 · Tester: subagent A4

## Tóm tắt
- Tổng TC: 15 · Pass: 6 · Fail: 9 · Không test được: 0 (riêng nhánh AI có OPENROUTER key chỉ kiểm bằng đọc code)
- Kết luận: phần cơ bản chạy được. FE gọi đúng 3 API, phân quyền admin chặt, duyệt thì đổi role thành seller, từ chối có lý do và user gửi lại được. Nhưng nghiệp vụ còn hở nặng: **ai cũng tự đăng ký thẳng role seller qua `/register`**, nên cả quy trình xác minh bị vô hiệu. Duyệt/từ chối không kiểm tra trạng thái (duyệt/từ chối lặp, đảo trạng thái, role không thu hồi). Upload ảnh CCCD không cần đăng nhập và không giới hạn dung lượng. Ảnh CCCD được phục vụ public.

## Bảng đối chiếu API FE ↔ BE
| Chức năng | FE gọi (file:dòng) | BE route → controller | Khớp? | Ghi chú |
|---|---|---|---|---|
| Danh sách hồ sơ | `GET /seller/verification/admin/all`: fe/src/services/sellerVerificationApi.ts:41 (hook useAdminSellerVerification.ts:28) | seller.routes.ts:24 → `getAll` → `getAllRequests()` (include `user{user_id,email,full_name}`) | Có | BE trả mảng thẳng, FE đọc mảng thẳng. Các field `full_name, phone_number, id_number, bank_*, shop_description, front/back_image_url, status, ai_score, ai_analysis, admin_note, created_at, user.email` đều có trong response. Enum `PENDING/APPROVED/REJECTED` khớp schema.prisma:18 |
| Duyệt | `PATCH /seller/verification/:id/approve`: sellerVerificationApi.ts:60 | seller.routes.ts:32 → `approve` → `updateStatus(APPROVED)` | Có | Không body. FE tự cập nhật state local, không refetch (hook:46) |
| Từ chối | `PATCH /seller/verification/:id/reject` body `{admin_note}`: sellerVerificationApi.ts:82 | seller.routes.ts:40 → `reject` (bắt buộc `admin_note`) | Có | FE cũng bắt buộc lý do (seller.admin.tsx:77) |
| Profile admin (guard) | `useUserProfile` (`/user/me`): seller.admin.tsx:28 | user.route.ts:8 | Có | Guard theo role lấy từ DB, ổn |
| Upload ảnh (phía buyer) | `POST /seller-upload/images` multipart `front_image, back_image`, **không gửi token**: SellerRegisterScreen.tsx:151 | sellerUpload.route.ts:7 (không có verifyToken) | Có | Xem lỗi TC4.5 |
| Gửi hồ sơ (phía buyer) | `POST /seller/verification`: SellerRegisterScreen.tsx:165 | seller.routes.ts:8 `requireRole(["buyer"])` → `create` | Có | bank_* lấy từ profile user |
| Trạng thái của tôi (profile) | `GET /seller/verification/me`: fe/src/app/profile/page.tsx:45 | seller.routes.ts:16 → `getMyLatest` | Có | Hiện lý do từ chối cho user |

## Kết quả test case
Biến dùng chung: `B=http://localhost:3001`, `$A` = token admin, `$Tn` = token của buyer `qa_seller_n_1797439129@test.local`.

| TC | Mô tả | Kết quả | Bằng chứng (lệnh curl + response rút gọn) |
|---|---|---|---|
| TC4.1 | Danh sách hồ sơ hiển thị đúng, ảnh load được qua `/upload/seller/...` | PASS | `curl $B/seller/verification/admin/all -H "Authorization: Bearer $A"` → mảng 4 phần tử, mỗi phần tử có `user:{email:"qa_seller_1_...@test.local",...}`, `status:"PENDING"`, `ai_score:null`. `curl -o /dev/null -w "%{http_code} %{content_type}" http://localhost:3001/upload/seller/1797439137166-811161812.png` → `200 image/png`. FE render đủ field (seller.admin.tsx:146-224) |
| TC4.1b | AI score khi thiếu OPENROUTER_API_KEY: hệ thống vẫn chạy bình thường khi không có AI | PASS | `POST /seller/verification` → 201, `"ai_score":null,"ai_analysis":"AI 智慧審核模組尚未配置 (缺少 OPENROUTER_API_KEY)..."`, không chậm, không lỗi. FE `getAiScoreMeta(null)` → "N/A – Chưa có đánh giá" (seller.admin.tsx:344-350), khung phân tích hiển thị chuỗi trên. Ghi chú LOW: chuỗi phân tích là tiếng Trung trong khi UI admin là tiếng Việt |
| TC4.2a | Duyệt thì user đổi role thành seller | PASS | `curl -X PATCH $B/seller/verification/0cd828f8-.../approve -H "Authorization: Bearer $A"` → 200 `"status":"APPROVED","reviewed_at":"2026-12-16T16:40:06.775Z"`. `GET /user/d8c7eadb-...` → `"role":"seller"`. Đăng nhập lại thì JWT có `"role":"seller"` |
| TC4.2b | Token cũ (role buyer) sau khi được duyệt | FAIL (MEDIUM) | Token cũ T1 vẫn mang `role:buyer` tới khi hết hạn (24h). `GET /api/complaints/seller` bằng T1 → `403 Forbidden: insufficient role`, token mới → `200 []`. Tệ hơn, token cũ vẫn **gửi được hồ sơ seller mới dù user đã là seller**: `POST /seller/verification` (T1) → 201 `id:"4f4dc775-..."` PENDING. Trang /profile hiển thị hồ sơ mới nhất nên seller đã được duyệt lại thấy "đang chờ duyệt". FE không bảo user đăng nhập lại (profile/page.tsx:191-206) |
| TC4.3 | Từ chối có lý do, user gửi lại được | PASS | Không có note → `400 "Vui lòng nhập lý do từ chối."`; note toàn khoảng trắng → 400. Note hợp lệ → `200 "status":"REJECTED","admin_note":"qa_seller: anh CCCD khong ro"`; role vẫn `buyer`. `GET /seller/verification/me` (T2) trả `admin_note`. Gửi lại → `201 id:"9c22122d-..." PENDING` |
| TC4.3b | Body từ chối sai kiểu / không có body | FAIL (LOW) | `-d '{"admin_note":123}'` → `400 "admin_note.trim is not a function"`; PATCH không có body → `400 "Cannot destructure property 'admin_note' of 'req.body' as it is undefined."` (lộ lỗi nội bộ, không có validate kiểu) |
| TC4.4a | Duyệt 2 lần / từ chối 2 lần | FAIL (MEDIUM) | Duyệt lại hồ sơ đã APPROVED → `200`, `reviewed_at` bị ghi đè (`16:40:07.235Z`). Từ chối lại hồ sơ đã REJECTED → `200 "admin_note":"second reason"` (ghi đè lý do cũ). Không kiểm tra `status === PENDING` |
| TC4.4b | Duyệt hồ sơ đã bị từ chối / từ chối hồ sơ đã duyệt | FAIL (HIGH) | (1) Từ chối hồ sơ đã APPROVED `0cd828f8` → `200 "status":"REJECTED"` nhưng `GET /user/d8c7eadb...` → `"role":"seller"`: hồ sơ ghi bị từ chối mà user vẫn là seller. (2) Duyệt hồ sơ CŨ đã REJECTED `6c54a2b5` trong khi user đang có hồ sơ mới PENDING `9c22122d` → `200 APPROVED`, user thành seller, hồ sơ mới vẫn PENDING và vẫn hiện nút Duyệt/Từ chối |
| TC4.4c | id không tồn tại / id sai định dạng | FAIL (LOW) | `PATCH /seller/verification/00000000-0000-0000-0000-000000000000/approve` → `400 {"message":"\nInvalid \`prisma.sellerVerification.update()\` invocation in\nD:\\dự án đài loan\\...\\sellerVerification.service.ts:135:58 ... No record was found for an update."}`. Mong đợi 404 với message gọn. Lộ đường dẫn tuyệt đối và stack Prisma. Id `abc` cũng y hệt |
| TC4.4d | Duyệt và từ chối song song (race) | FAIL (MEDIUM) | Gửi approve và reject đồng thời cho `37528b06` → cả 2 đều 200 (`APPROVED` và `REJECTED`). Trạng thái cuối `REJECTED` nhưng role user `689bba03` = `seller`. Có 2 lệnh update riêng, không transaction, không điều kiện trạng thái (service:135-152) |
| TC4.5 | `/seller-upload/images` không token, loại file, kích thước | FAIL (HIGH) | Không token: `curl -X POST $B/seller-upload/images -F front_image=@front.png -F back_image=@back.png` → `200 {"front_image_url":"http://localhost:3001/upload/seller/1797439137166-811161812.png",...}`. **File 30MB** (`head -c 31457280 /dev/zero > big.png`) → `200`, đã ghi xuống đĩa (người test đã xoá sau đó). Chỉ lọc theo **đuôi file**: nội dung HTML đặt tên `x.png` → 200 (được phục vụ với `Content-Type: image/png`, nên không thành XSS). `.html`/`.svg` → `500` kèm trang lỗi HTML có stack trace và đường dẫn tuyệt đối. Không gửi file nào → `500 TypeError: Cannot read properties of undefined (reading 'front_image')`. Chỉ gửi front → 400 nhưng file front vẫn nằm lại trên đĩa (số file trong thư mục 6→7) |
| TC4.6 | Ảnh CCCD public tĩnh ở `/upload/seller` | FAIL (MEDIUM) | `curl http://localhost:3001/upload/seller/1797439137166-811161812.png` không token → `200 image/png`. Không liệt kê được thư mục (`GET /upload/seller/` → 404), tên file có ngẫu nhiên (`Date.now()-random(1e9)`), nhưng ai có link là xem được ảnh giấy tờ tùy thân, không cần đăng nhập, link không bao giờ hết hạn (index.ts:72) |
| TC4.P | Phân quyền các endpoint admin | PASS | `GET admin/all`: không token → `401 Thiếu token`, token buyer → `403`, seller1 → `403`, token rác → `403`. `PATCH approve/reject`: không token 401, buyer/seller 403, buyer tự duyệt hồ sơ của mình → 403. Admin `POST /seller/verification` → 403 |
| TC4.X1 | Validate khi tạo hồ sơ | PASS (ghi chú LOW) | Đang có PENDING thì gửi tiếp → `400 "Bạn đang có một yêu cầu Seller đang chờ xét duyệt."`; thiếu field → 400; `id_number:"123"` → 400 sai định dạng. LOW: `id_number` kiểu số → `400 "id_number.trim is not a function"`; `" a123456789 "` qua được validate (vì có trim/upper) nhưng **lưu nguyên** `" a123456789 "` (controller:44 so với :53) |
| TC4.X2 | Bỏ qua quy trình xác minh bằng `/register` | FAIL (HIGH) | `curl -X POST $B/register -d '{"email":"qa_seller_direct_1797439129@test.local","password":"Qa@12345","role":"seller","bank_account":"qa_seller_direct_acc_1797439129"}'` → JWT `{"user_id":"84f42bf6-...","role":"seller"}`; `GET /api/complaints/seller` → `200 []`. Không cần CCCD, không cần admin duyệt (register.service.ts:29) |
| TC4.X3 | Validate URL ảnh trong hồ sơ | FAIL (MEDIUM) | `POST /seller/verification` (T4) với `"front_image_url":"javascript:alert(document.cookie)","back_image_url":"https://evil.example/x.png","full_name":"<img src=x onerror=alert(1)>"` → `201`, lưu nguyên. FE đưa thẳng vào `<a href>` (seller.admin.tsx:210,218). React 19.1 chặn URL `javascript:` và escape text nên hiện tại không ra XSS, nhưng admin bị dẫn tới domain bên ngoài tùy ý. Khi bật AI, URL bắt đầu bằng `/upload` hoặc chứa `localhost` sẽ bị đọc từ đĩa qua `path.join` mà không chặn `..` (sellerVerificationAi.service.ts:88-97). Ví dụ `/upload/../../.env` sẽ đọc `be/.env`, mã hoá base64 rồi gửi cho OpenRouter (suy ra từ code, chưa chạy vì không có key) |

## Lỗi phát hiện

### [HIGH] Ai cũng tự đăng ký role seller, bỏ qua toàn bộ xác minh
- Vị trí: be/src/services/register.service.ts:29 (`const safeRole = role === 'seller' ? 'seller' : 'buyer'`)
- Tái hiện: `POST /register` với `"role":"seller"` và một `bank_account` bất kỳ (xem TC4.X2)
- Mong đợi / Thực tế: chỉ được tạo buyer, muốn thành seller phải qua `/seller/verification` và admin duyệt / Thực tế nhận ngay JWT seller
- Gợi ý sửa: luôn ép `role = 'buyer'` ở register; chỉ `updateStatus(APPROVED)` mới được nâng role

### [HIGH] Duyệt/từ chối không kiểm tra trạng thái, role không đồng bộ với hồ sơ
- Vị trí: be/src/services/sellerVerification.service.ts:127-155; controller approve/reject :118-167
- Tái hiện: approve rồi reject cùng 1 id → hồ sơ REJECTED nhưng role vẫn seller; approve hồ sơ cũ đã REJECTED trong khi có hồ sơ PENDING mới; approve lặp ghi đè `reviewed_at`; approve và reject song song → role seller + status REJECTED (TC4.4a/b/d)
- Mong đợi / Thực tế: chỉ chuyển được PENDING → APPROVED/REJECTED, thao tác lặp trả 409 / Thực tế: mọi chuyển trạng thái đều được, trả 200
- Gợi ý sửa: `updateMany({ where:{ id, status:'PENDING' }, ... })`, `count===0` thì trả 409; gói update hồ sơ và update role trong `prisma.$transaction`; khi approve thì đóng (REJECTED/CANCELLED) các hồ sơ PENDING khác của cùng user; chỉ đổi role nếu user hiện đang là `buyer` (tránh hạ cấp admin)

### [HIGH] Upload ảnh CCCD không cần đăng nhập, không giới hạn dung lượng
- Vị trí: be/src/routes/sellerUpload.route.ts:7 (không có `verifyToken`); be/src/utils/uploadSeller.ts:32-38 (không có `limits`)
- Tái hiện: `curl -X POST http://localhost:3001/seller-upload/images -F front_image=@big.png -F back_image=@back.png` với file 30MB, không token → 200, file được ghi vào `be/public/upload/seller`
- Mong đợi / Thực tế: bắt buộc token buyer, giới hạn ~5MB, kiểm tra magic bytes / Thực tế: ẩn danh cũng ghi được file tùy ý dung lượng (có thể làm đầy đĩa). Chỉ lọc theo đuôi file
- Gợi ý sửa: thêm `verifyToken, requireRole(["buyer"])` (FE SellerRegisterScreen.tsx:151 phải gửi header Authorization); `multer({ limits:{ fileSize: 5*1024*1024, files:2 } })`; kiểm tra mimetype hoặc magic bytes; xoá file khi request trả 400; dọn file không gắn với hồ sơ nào

### [MEDIUM] Ảnh giấy tờ tùy thân phục vụ public không cần xác thực
- Vị trí: be/src/index.ts:72 `app.use("/upload/seller", express.static(...))`
- Tái hiện: `curl http://localhost:3001/upload/seller/<file>.png` không token → 200
- Mong đợi / Thực tế: chỉ admin (và chủ hồ sơ) xem được / Thực tế: ai có URL là xem được, không hết hạn
- Gợi ý sửa: lưu ngoài thư mục static; dùng endpoint `GET /seller/verification/:id/image/:side` có verifyToken + check admin/owner, hoặc URL ký có hạn

### [MEDIUM] Token cũ sau khi được duyệt vẫn là buyer, và vẫn gửi được hồ sơ mới
- Vị trí: be/src/middleware/VerifyToken.ts:38-40 (tin role trong JWT); seller.routes.ts:11
- Tái hiện: TC4.2b. Token cũ gọi endpoint seller → 403; cùng token đó `POST /seller/verification` → 201 dù user đã là seller
- Mong đợi / Thực tế: user dùng được quyền seller ngay hoặc được báo đăng nhập lại; user đã là seller không thể gửi hồ sơ / Thực tế ngược lại
- Gợi ý sửa: trong `createRequest` kiểm tra role hiện tại trong DB (`seller` thì từ chối); requireRole đọc role từ DB, hoặc cấp lại token; FE báo "vui lòng đăng nhập lại" khi status APPROVED mà token role vẫn là buyer

### [MEDIUM] Không validate URL ảnh; nguy cơ đọc file nội bộ khi bật AI
- Vị trí: be/src/controllers/sellerVerification.controller.ts:26-37; be/src/services/sellerVerificationAi.service.ts:86-106; fe/src/features/admin/seller.admin.tsx:210,218
- Tái hiện: TC4.X3
- Mong đợi / Thực tế: chỉ chấp nhận URL do `/seller-upload/images` cấp (`/upload/seller/<tên file>`) / Thực tế: nhận mọi chuỗi (javascript:, domain ngoài, đường dẫn có `..`)
- Gợi ý sửa: validate bằng regex `^http://localhost:3001/upload/seller/[\w.-]+$` (hoặc chỉ lưu tên file); trong `urlToBase64` dùng `path.basename` và kiểm tra đường dẫn sau resolve vẫn nằm trong thư mục seller

### [MEDIUM] Không có ownership giữa ảnh và hồ sơ
- Vị trí: sellerUpload.route.ts (không gắn user); controller create
- Mô tả: một buyer có thể dùng URL ảnh CCCD do người khác upload (URL thấy được ở bất kỳ đâu) cho hồ sơ của mình. Hệ quả của việc upload ẩn danh và không lưu chủ sở hữu file
- Gợi ý sửa: lưu bảng upload kèm user_id, khi tạo hồ sơ kiểm tra ảnh thuộc user đó

### [LOW] Lộ stack trace / lỗi nội bộ, sai mã HTTP
- Vị trí: sellerUpload.route.ts:8-12 (không có file → 500 TypeError); multer fileFilter lỗi → trang lỗi HTML mặc định của Express có stack và đường dẫn `D:\dự án đài loan\...`; controller approve/reject :133,:163 trả `err.message` của Prisma với status 400 (đáng ra 404)
- Gợi ý sửa: error handler cho multer trả 400 JSON; bắt `P2025` thì trả 404 "Không tìm thấy yêu cầu"; không trả `err.message` thô ra client

### [LOW] Validate kiểu dữ liệu đầu vào yếu
- Vị trí: controller.ts:44 & :53 (`id_number` chỉ trim/upper lúc kiểm tra, lưu bản gốc; giá trị số thì crash `.trim`); :148 (`admin_note` là số thì crash `.trim`)
- Gợi ý sửa: ép `String()` / dùng zod; lưu `id_number.trim().toUpperCase()`

### [LOW] FE: lỗi tải danh sách bị nuốt, có console.log thừa, không refetch
- Vị trí: seller.admin.tsx:48-56 không lấy `error` từ hook, nên khi API lỗi (vd. token hết hạn → 403) UI hiện "Chưa có yêu cầu Seller nào." thay vì báo lỗi; :57 `console.log("Seller items:", items)` in toàn bộ CCCD và số tài khoản ngân hàng ra console; hook chỉ cập nhật state local sau approve/reject (useAdminSellerVerification.ts:46-63), không có nút làm mới, không lọc/phân trang/tìm kiếm
- Ghi chú khác: chuỗi `ai_analysis` khi thiếu key là tiếng Trung, UI admin tiếng Việt; `updateStatus` không đặt lại `admin_note` có chủ đích (approve đặt `admin_note=null`, xoá mất lý do từ chối cũ khi đảo trạng thái)

## Dữ liệu test đã tạo
Mật khẩu chung: `Qa@12345`. Hậu tố timestamp `1797439129`.

| Email | user_id | Role cuối | Hồ sơ (id → status cuối) |
|---|---|---|---|
| qa_seller_1_1797439129@test.local | d8c7eadb-365a-4764-8228-e3dc0dd29329 | seller | 0cd828f8-49c2-4720-9ebd-fc70c6a8020e → REJECTED (đã từng APPROVED); 4f4dc775-f5d6-4841-996c-c408763db972 → PENDING |
| qa_seller_2_1797439129@test.local | 1c3b46e2-dc5c-422d-929d-fb214b1705e7 | seller | 6c54a2b5-0149-450e-822a-1a1d2bdf15e0 → APPROVED (sau khi REJECTED); 9c22122d-190c-4891-9228-1e38ad593cfe → PENDING |
| qa_seller_3_1797439129@test.local | 46adc614-162e-4551-aaca-40899cb767fb | buyer | dea2585d-920b-4994-b41f-de5436a25d31 → PENDING (chưa xử lý) |
| qa_seller_4_1797439129@test.local | 689bba03-4049-4138-837d-705536184503 | seller | 37528b06-7464-4308-9ea7-22a3264e4f5c → REJECTED (race; URL ảnh `javascript:`/evil.example) |
| qa_seller_direct_1797439129@test.local | 84f42bf6-ce3d-41df-9d4b-8e44b6679bfd | seller | không có (đăng ký thẳng role seller) |

File ảnh test trong `be/public/upload/seller/` có tên bắt đầu bằng `179743913*`–`179743915*` (PNG 1x1, 67 byte, cùng 1 file nội dung HTML 53 byte đặt tên .png). File 30MB đã được xoá sau khi test. Dọn dẹp: xoá các bản ghi `SellerVerification` của 5 user trên, sau đó xoá user (và ví, nếu đăng ký tự tạo ví).
