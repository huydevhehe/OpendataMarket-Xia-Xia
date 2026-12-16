# Báo cáo test — M0 Khung Admin + M1 Danh mục
Ngày: 2026-12-16 · Tester: subagent A1

## Tóm tắt
- Tổng TC: 17 (12 TC theo kịch bản + 5 TC bổ sung) · Pass: 8 · Fail: 9 · Không test được: 0
- Kết luận: Khung Admin và menu Danh mục **dùng được cho thao tác cơ bản** (liệt kê, thêm, sửa, xoá; phân quyền BE ở `/category` chặt: 401/403 đúng). Nhưng BE **không validate input**: body được đẩy thẳng vào Prisma nên có mass-assignment / nested write (qua API danh mục có thể tạo/xoá dataset và đổi khoá chính), tên rỗng vẫn tạo được, lỗi Prisma (có đường dẫn file server) bị trả về client. Login trả 500 khi body rỗng/thiếu field và **không kiểm tra `is_active`**.

> Ghi chú: không có trình duyệt, nên mọi kết luận về UI (redirect, sidebar, tab, toast) đều **suy ra từ đọc code**. Mọi kết luận về BE đều đã gọi curl thật lên http://localhost:3001.

## Bảng đối chiếu API FE ↔ BE

Client HTTP: `fe/src/lib/axios.ts:4-7`, axios instance `baseURL: http://localhost:3001`, `withCredentials: true`. Hook category truyền token qua header `Authorization: Bearer <token>` (`fe/src/services/categoryService.tsx:18-36`). Token lấy từ `Cookies.get("accessToken") || localStorage` (`category.admin.tsx:27`). Cookie `accessToken` cũng được gửi kèm, và BE chấp nhận cả cookie (`VerifyToken.ts:28-30`).

| Chức năng | FE gọi (file:dòng) | BE route → controller | Khớp? | Ghi chú |
|---|---|---|---|---|
| Đăng nhập | `services/authService.tsx:13` `POST /login {email,password}` → đọc `res.data.token` | `login.route.ts:7` → `login.controller.ts:4` → `login.service.ts` | Có | BE trả `{token}`. Payload JWT chỉ có `user_id, role, (wallet_address), iat, exp`, **không có `name/email`** |
| Đăng xuất | `sideBar.admin.tsx:46-50` (xoá cookie + localStorage, chuyển trang tới `/login`) | Không có endpoint BE | N/A | Logout chỉ ở client, token cũ vẫn hợp lệ ở BE tới khi hết 24h |
| Danh sách danh mục | `categoryService.tsx:6` `GET /category` → `res.data` (mảng) → `category.admin.tsx:170-172` đọc `cat.category_id, cat.name, cat.description` | `category.route.ts:8` → `getAll` → `prisma.category.findMany()` | Có | BE trả mảng thẳng `[{category_id,name,description,created_at}]`, khớp type `fe/src/types/index.ts:51-55`. Không có `orderBy`, nên thứ tự không cố định |
| Chi tiết | `categoryService.tsx:12` `GET /category/:id` | `category.route.ts:9` → `getById` | Có | Admin UI không dùng |
| Tạo | `categoryService.tsx:18` `POST /category {name, description}` | `category.route.ts:12` verifyToken+requireRole(admin) → `create` → `prisma.category.create({data: req.body})` | Có | BE không whitelist field, không validate |
| Sửa | `categoryService.tsx:26` `PUT /category/:id {name, description}` | `category.route.ts:13` → `update` → `prisma.category.update({data: req.body})` | Có | Như trên |
| Xoá | `categoryService.tsx:34` `DELETE /category/:id` | `category.route.ts:14` → `remove` → `prisma.category.delete` | Có | Lỗi FK trả 400 kèm message Prisma thô |

## Kết quả test case

| TC | Mô tả | Kết quả | Bằng chứng |
|---|---|---|---|
| TC0.1 | Chưa đăng nhập vào `/admin` thì redirect `/login` | PASS (theo code) | `useAuthGuard.tsx:19-29`: không có token thì `router.replace("/login")` + alert. Lưu ý: guard chạy trong `useEffect` phía client, không có `middleware.ts` của Next (đã kiểm tra `fe/src/middleware.ts` và `fe/middleware.ts`: không tồn tại), nên khung sidebar/dashboard vẫn render chớp nhoáng trước khi redirect |
| TC0.2 | buyer/seller vào `/admin` bị chặn | PASS (theo code) | `page.tsx:23` gọi `useAuthGuard()` với mặc định `["admin"]`; `useAuthGuard.tsx:43-47` kiểm tra role rồi redirect. Guard chỉ `jwtDecode` (không verify chữ ký), nên user có thể sửa localStorage để xem được khung UI. Tuy vậy API BE vẫn chặn (xem TC1.5) |
| TC0.3 | Sidebar hiển thị tên/email admin | FAIL | Login admin, decode payload: `{"user_id":"8e8173b2-…","role":"admin","iat":…,"exp":…}`, không có `name`/`email`. `sideBar.admin.tsx:31,37` nên luôn hiển thị fallback **"Admin User / admin@example.com"** |
| TC0.4 | Click menu đổi tab; reload giữ tab | FAIL (một phần) | Đổi tab đúng: `sideBar.admin.tsx:92` → `onSelectTab(key)` → `page.tsx:40-60` render đúng component cho cả 11 key. Reload **không giữ tab**: `page.tsx:24` `useState("dashboard")`, không đồng bộ URL hay localStorage |
| TC0.5 | Đăng xuất xoá token, về `/login`, vào lại bị chặn | PASS (theo code) | `sideBar.admin.tsx:47-49`: `Cookies.remove("accessToken")` (path mặc định `/`, khớp cookie set ở `authService.tsx:8` `path=/`), `localStorage.removeItem`, `window.location.href="/login"`. Vào lại `/admin` thì không còn token, rơi vào TC0.1. Hạn chế: token không bị thu hồi ở BE |
| TC0.6 | "Bảng điều khiển" và "Cài đặt" là placeholder | PASS (xác nhận placeholder) | `page.tsx:40` `<div>📊 Trang tổng quan</div>`, `page.tsx:60` `<div>⚙️ Cài đặt hệ thống</div>`, chưa có chức năng nào |
| TC0.7 | Login sai mật khẩu / email không tồn tại / body rỗng | FAIL | Sai mật khẩu: `{"error":"Sai mật khẩu"} [401]`. Email không tồn tại: `{"error":"Email không tồn tại"} [401]` (lộ email nào có tồn tại). `{}`: `{"error":"Lỗi server"} [500]`. Body rỗng: `[500]`. Thiếu password: `[500]`. `{"email":123,…}`: `[500]`. JSON hỏng `{bad`: `[400]` trả **HTML stack trace có đường dẫn `D:\dự án đài loan\…\node_modules\body-parser…`** |
| TC1.1 | Danh sách hiển thị đủ, field khớp | PASS | `curl -s http://localhost:3001/category` → `[200]`, 4 bản ghi `{"category_id":"2d4c2d2c-…","name":"旅遊景點","description":"台灣旅遊與觀光相關資料","created_at":"…"}`. FE đọc `category_id/name/description`, khớp. Có xử lý loading (Skeleton) và empty state (`category.admin.tsx:168-259`) |
| TC1.2 | Tạo hợp lệ / tên rỗng / trùng tên | FAIL | Hợp lệ `{"name":"qa_cat_01","description":"QA test"}` → `[200]` có `category_id`. **Tên rỗng `{"name":""}` → `[200]` tạo được** (id `9cc39155-…`). **Tên toàn khoảng trắng `"   "` → `[200]`**. `"QA_CAT_01 "` (chỉ khác hoa/thường và dấu cách) → `[200]`. Trùng tên → `[400]` nhưng body là lỗi Prisma thô `"Invalid prisma.category.create() invocation in D:\\dự án đài loan\\…\\category.service.ts:16:32 … Unique constraint failed on the fields: (name)"`. Thiếu `name` → `[400]` lỗi Prisma thô. FE có chặn tên rỗng (`category.admin.tsx:46,151`) nhưng gửi tên chưa trim, và toast lỗi chung chung, không phân biệt trường hợp "trùng tên" |
| TC1.3 | Sửa tên/mô tả; sửa id không tồn tại | FAIL (một phần) | Sửa `{"name":"qa_cat_01_edited","description":"edited"}` → `[200]` đúng. Id không tồn tại `PUT /category/00000000-…` → **`[400]`** (mong đợi 404) kèm lỗi Prisma `No record was found for an update.` Đổi sang tên trùng → `[400]` lỗi Prisma thô. `{"name":null}` → `[400]` lỗi Prisma thô |
| TC1.4 | Xoá danh mục trống / danh mục có dataset | PASS (có lưu ý) | Xoá danh mục trống → `{"message":"Deleted successfully"} [200]`. Xoá danh mục có dataset (`qa_cat_withds`) → `[400]` `"…Foreign key constraint violated on the constraint: Dataset_category_id_fkey"`, không crash 500. FE hiện toast "Không thể xóa danh mục này! Vui lòng kiểm tra ràng buộc." (`category.admin.tsx:79`). Lưu ý: xoá id không tồn tại hoặc xoá 2 lần → `[400]` (mong đợi 404) |
| TC1.5 | Phân quyền POST/PUT/DELETE | PASS | Không token: `{"error":"Thiếu token"} [401]` ×3. Buyer1: `{"error":"Forbidden: insufficient role"} [403]` ×3. Seller1: `[403]` ×3. Buyer token qua Cookie: `[403]` ×3. Token rác `abc.def.ghi`: `[403]` "Token không hợp lệ…" (đúng chuẩn nên là 401). GET public không token → `[200]` (đúng thiết kế) |
| TC-X1 | (Bổ sung) Mass assignment / nested write qua `/category` | FAIL | `POST /category {"name":"qa_cat_massassign","category_id":"qa_cat_custom_id","created_at":"2000-01-01T00:00:00Z"}` → `[200]` `{"category_id":"qa_cat_custom_id",…,"created_at":"2000-01-01…"}`. `PUT /category/qa_cat_custom_id {"category_id":"qa_cat_custom_id2"}` → `[200]` **đổi được khoá chính**. `POST /category {"name":"qa_cat_withds","datasets":{"create":[{"seller_id":"<admin_id>","title":"qa_cat_dataset","file_url":"qa_cat_none","is_active":false}]}}` → `[200]` và **dataset `f9564991-…` được tạo thật** (thấy trong `GET /dataset`). `PUT /category/<id> {"datasets":{"deleteMany":{}}}` → `[200]` và **dataset bị xoá** (`GET /dataset/f9564991-…` → 404) |
| TC-X2 | (Bổ sung) Lộ thông tin nội bộ trong response lỗi | FAIL | Mọi lỗi của create/update/delete trả nguyên `err.message` của Prisma, gồm đường dẫn tuyệt đối `D:\\dự án đài loan\\OpendataMarket-Xia-Xia\\be\\src\\services\\category.service.ts:16:32`, đoạn code và tên constraint. Login với JSON hỏng trả HTML stack trace (TC0.7) |
| TC-X3 | (Bổ sung) Login có kiểm tra tài khoản bị khoá (`is_active`) | FAIL (theo code) | `schema.prisma:85` có `is_active Boolean @default(true)`, nhưng `login.service.ts:10-25` chỉ tìm user và so bcrypt rồi cấp token, **không kiểm tra `is_active`**. `VerifyToken.ts:37-40` cũng chỉ verify chữ ký, không tra DB. Hệ quả: user bị khoá vẫn đăng nhập được; user bị đổi role vẫn giữ role cũ trong token 24h. Chưa tạo user để tái hiện vì thuộc phạm vi M2/A2 |
| TC-X4 | (Bổ sung) Giả mạo token (secret mặc định `mysecretkey`, `alg:none`) | PASS | Token ký bằng `mysecretkey` với `role:admin` → `[403]` "Token không hợp lệ hoặc hết hạn". Token `alg:none` → `[403]`. `.env` có đặt `JWT_SECRET` riêng |
| TC-X5 | (Bổ sung) Validate độ dài / ký tự đặc biệt | FAIL (LOW) | Tên dài khoảng 21.000 ký tự → `[200]` tạo được (không giới hạn độ dài). Tên `qa_cat_<img src=x onerror=alert(1)>` → `[200]` lưu nguyên. React escape khi render (`category.admin.tsx:222`) nên không XSS ở admin UI, nhưng các nơi khác dùng chuỗi này vẫn có rủi ro |

## Lỗi phát hiện

### [HIGH] Mass assignment / nested write ở API danh mục: tạo, xoá dataset và đổi khoá chính được
- Vị trí: `be/src/services/Category.service.ts:16` (`create({ data })`), `:20-23` (`update({ data })`). Controller truyền thẳng `req.body`: `Category.controller.ts:7,30`
- Tái hiện:
  ```
  curl -X PUT http://localhost:3001/category/<id> -H "Authorization: Bearer <admin>" -H "Content-Type: application/json" -d '{"datasets":{"deleteMany":{}}}'
  → 200, toàn bộ dataset thuộc danh mục bị xoá (đã kiểm chứng trên dataset qa_cat_dataset tự tạo)
  ```
  Tương tự: `{"datasets":{"connect":[{"dataset_id":"…"}]}}` chuyển dataset của seller khác sang danh mục này; `{"category_id":"…"}` đổi PK; `{"created_at":"2000-…"}` sửa ngày tạo.
- Mong đợi / Thực tế: chỉ nhận `name`, `description` / nhận mọi field Prisma, kể cả nested relation.
- Gợi ý sửa: whitelist `const { name, description } = req.body` và validate (zod/joi).

### [HIGH] Login không kiểm tra `is_active`; token không bị kiểm tra lại với DB
- Vị trí: `be/src/services/login.service.ts:10-25`, `be/src/middleware/VerifyToken.ts:37-40`
- Tái hiện: đặt `is_active=false` cho một user rồi `POST /login` → vẫn nhận token (suy ra từ code, chưa tái hiện vì user thuộc phạm vi M2).
- Mong đợi / Thực tế: tài khoản bị khoá phải trả 403 / vẫn cấp token. Đổi role hay khoá tài khoản không có hiệu lực tới khi token hết hạn (24h, `utils/jwt.ts:22`).
- Gợi ý sửa: kiểm tra `user.is_active` trong login. Trong `verifyToken` (hoặc với route nhạy cảm), tra DB để lấy role/is_active hiện tại.

### [MEDIUM] Login trả 500 khi body rỗng, thiếu field hoặc sai kiểu
- Vị trí: `be/src/controllers/login.controller.ts:5-15`, `login.service.ts:10,16`
- Tái hiện: `curl -X POST http://localhost:3001/login -H "Content-Type: application/json" -d '{}'` → `{"error":"Lỗi server"} [500]`. Tương tự với `{"email":"admin@…"}` (thiếu password) và `{"email":123,"password":"x"}`.
- Mong đợi / Thực tế: 400 "Thiếu email/mật khẩu" / 500. User có `password = null` (đăng nhập ví) cũng sẽ bị 500 vì `bcrypt.compare(password, user.password!)`.
- Gợi ý sửa: validate body trước khi gọi service; nếu `!user.password` thì trả 401.

### [MEDIUM] Tạo/sửa danh mục với tên rỗng, toàn khoảng trắng hoặc gần trùng
- Vị trí: `be/src/services/Category.service.ts:15-24` (không validate)
- Tái hiện: `POST /category {"name":""}` → 200; `{"name":"   "}` → 200; `"QA_CAT_01 "` cùng tồn tại với `qa_cat_01`.
- Mong đợi / Thực tế: 400 "Tên không được rỗng", trim và so trùng không phân biệt hoa/thường / BE chấp nhận hết. FE chỉ chặn tên rỗng ở UI (`category.admin.tsx:46`), không trim trước khi gửi (`:48`, `:63`).
- Gợi ý sửa: trim + kiểm tra rỗng + giới hạn độ dài (vd. 100) ở BE; cân nhắc unique không phân biệt hoa/thường (`citext` hoặc chuẩn hoá).

### [MEDIUM] Lộ lỗi Prisma, đường dẫn server và stack trace ra client
- Vị trí: `Category.controller.ts:10,33,43` (`res.status(400).json({ error: err.message })`); Express mặc định trả HTML stack trace khi JSON hỏng (`be/src/index.ts`, chưa có error handler, chưa đặt `NODE_ENV=production`)
- Tái hiện: `POST /category` trùng tên → `"Invalid prisma.category.create() invocation in D:\\dự án đài loan\\OpendataMarket-Xia-Xia\\be\\src\\services\\category.service.ts:16:32 …"`; `POST /login -d '{bad'` → HTML `SyntaxError … at D:\dự án đài loan\…\body-parser\lib\types\json.js:77:19`.
- Gợi ý sửa: map mã lỗi Prisma (P2002 → 409 "Tên đã tồn tại", P2025 → 404, P2003 → 409 "Danh mục đang có dataset") và trả message thân thiện; thêm error-handler middleware cuối app.

### [MEDIUM] Sửa/xoá id không tồn tại trả 400 thay vì 404
- Vị trí: `Category.controller.ts:28-45`
- Tái hiện: `PUT /category/00000000-0000-0000-0000-000000000000` → 400 "No record was found for an update."; `DELETE` cùng id, hoặc xoá 2 lần → 400.
- Gợi ý sửa: bắt Prisma `P2025` và trả 404.

### [LOW] Login lộ email nào có tồn tại (user enumeration)
- Vị trí: `login.service.ts:12,18`; `login.controller.ts:11`
- Tái hiện: email lạ → `"Email không tồn tại"`; email đúng, mật khẩu sai → `"Sai mật khẩu"`.
- Gợi ý sửa: trả chung "Email hoặc mật khẩu không đúng". Thêm rate limit cho `/login`.

### [LOW] FE login không hiển thị lỗi khi BE trả mã khác 401
- Vị trí: `fe/src/hooks/auth/useAuth.tsx:28-32` (chỉ toast khi 401); `fe/src/app/login/page.tsx:19,29,81` (state `error` không bao giờ được set)
- Thực tế: 500 hoặc mất mạng thì người dùng không thấy thông báo gì.
- Gợi ý sửa: thêm `else toast.error(...)` hoặc set `error`.

### [LOW] Sidebar luôn hiện "Admin User / admin@example.com"
- Vị trí: `fe/src/features/admin/sideBar.admin.tsx:31-43`; payload JWT `be/src/utils/jwt.ts:12-19` không có name/email
- Gợi ý sửa: thêm `email`/`full_name` vào payload, hoặc gọi `GET /user/:id` (API profile) để lấy thông tin.

### [LOW] Reload trang Admin mất tab hiện tại
- Vị trí: `fe/src/app/admin/page.tsx:24`
- Gợi ý sửa: lưu tab vào query string (`?tab=categories`) hoặc localStorage.

### [LOW] Auth guard chỉ chạy phía client, không verify chữ ký
- Vị trí: `fe/src/hooks/auth/useAuthGuard.tsx:18-56`; không có `fe/src/middleware.ts`
- Thực tế: UI admin render trước khi redirect (chớp nhoáng); có thể giả token trong localStorage để xem khung UI (API vẫn chặn, nên không lộ dữ liệu). `alert` gọi sau `router.replace` (dòng 26-27). Cookie FE sống 7 ngày (`authService.tsx:6`) trong khi JWT chỉ 24h.
- Gợi ý sửa: thêm Next middleware kiểm tra cookie; ẩn nội dung cho tới khi guard xác nhận xong.

### [LOW] Đăng xuất không thu hồi token ở BE
- Vị trí: `sideBar.admin.tsx:46-50`; BE không có endpoint logout hay blacklist
- Thực tế: token đã copy ra ngoài vẫn dùng được tới 24h.

### [LOW] Token sai hoặc hết hạn trả 403 thay vì 401
- Vị trí: `be/src/middleware/VerifyToken.ts:42`
- Thực tế: FE khó phân biệt "cần đăng nhập lại" với "không đủ quyền".

### [LOW] Import sai hoa/thường tên file (chỉ chạy được trên Windows)
- Vị trí: `be/src/routes/category.route.ts:2` import `../controllers/category.controller` nhưng file là `Category.controller.ts`; `be/src/controllers/Category.controller.ts:2` import `../services/category.service` nhưng file là `Category.service.ts`. `tsconfig.json:79` bật `forceConsistentCasingInFileNames`.
- Thực tế: deploy lên Linux (FS phân biệt hoa/thường) sẽ lỗi `Cannot find module`.

### [LOW] Không giới hạn độ dài tên; danh sách không sắp xếp; toast lỗi chung chung
- Vị trí: `Category.service.ts:5-6` (`findMany()` không `orderBy`); `category.admin.tsx:53,68` (không hiển thị message BE, vd. "trùng tên")
- Tái hiện: tạo tên khoảng 21.000 ký tự → 200.

## Dữ liệu test đã tạo
Đã dọn sạch: danh sách `/category` sau test chỉ còn 4 danh mục seed ban đầu.

| Loại | id | Tên | Trạng thái |
|---|---|---|---|
| Category | 3137318c-10cd-44e6-8d20-4079e223fe57 | qa_cat_01 → qa_cat_01_edited | Đã xoá |
| Category | 9cc39155-629e-4552-b5bb-00c44aa946e5 | "" (rỗng) | Đã xoá |
| Category | 7e858569-1e61-4ddf-8926-2e5e04c70568 | "   " | Đã xoá |
| Category | qa_cat_custom_id → qa_cat_custom_id2 | qa_cat_massassign | Đã xoá |
| Category | b8d7f3d6-2c59-4f21-ace3-e2503ad06d52 | "QA_CAT_01 " | Đã xoá |
| Category | 58a6e281-93e6-4bab-b0e2-8c09331dd832 | qa_cat_<img …> | Đã xoá |
| Category | c19831a1-ad3e-44a7-aa64-33da98c7e36a | qa_cat_A… (dài) | Đã xoá |
| Category | d5844d11-4f4d-4fa8-9e4e-db24b9b928c6 | qa_cat_withds | Đã xoá |
| Dataset | f9564991-b215-4fb7-bfb0-844be4ef14ea | qa_cat_dataset (seller = admin, is_active=false) | Đã xoá qua nested `deleteMany` |

Không tạo user. Không sửa source code. Không restart BE.
