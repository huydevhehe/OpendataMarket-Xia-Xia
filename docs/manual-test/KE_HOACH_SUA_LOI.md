# Kế hoạch sửa nốt 29 lỗi

Người làm: một subagent chưa đọc gì trước đó. Đọc hết file này rồi làm lần lượt Việc 0 đến Việc 8.

**Mục tiêu:** 2 lỗi Chặn, 6 lỗi Nặng, 21 lỗi Vừa trong `LOI_CAN_SUA.md` (đã xóa sau khi đủ 29 lỗi, kết quả ở [KET_QUA_TEST_TAY.md](KET_QUA_TEST_TAY.md)) đều được bấm lại trên trình duyệt thật và chạy đúng. Khi đủ 29 dấu `[x]` thì xóa file đó.

**Tình hình đêm 24/12/2026:** code cho cả 29 lỗi đã viết gần xong, nhưng **chưa bấm lại lỗi nào trên trình duyệt**. Việc còn lại chủ yếu là sửa nốt phần dịch, build, bấm kiểm tra, sửa cái gì còn sai.

Tài liệu liên quan:
- [KET_QUA_TEST_TAY.md](KET_QUA_TEST_TAY.md): mô tả chi tiết và ảnh của từng lỗi
- [KE_HOACH_TEST_TAY.md](KE_HOACH_TEST_TAY.md): kịch bản bấm (A1 đến E9, M1 đến M6), bảng tiền ở mục 6

---

## 1. Tình trạng hiện tại

| Phần | Kết quả đo được |
|---|---|
| Backend `npm run build` | Qua, `be/dist` là bản mới |
| Backend test (DB UAT) | **14/14 pass** |
| Frontend `npx tsc --noEmit -p .` | 0 lỗi |
| Frontend `npx vitest run` | **11/12 pass, 1 fail** (sửa ở Việc 1) |
| Frontend build | **Chưa build lại.** `fe/.next` vẫn là bản cũ, trước khi sửa |
| Bấm lại trên trình duyệt | **Chưa bấm bước nào** |

**Chưa chạy được bản demo ở trạng thái này**, vì hai lý do:
1. FE cũ tải file bằng `?token=` trên địa chỉ, còn BE mới đã bỏ cách đó, nên tải file sẽ hỏng. Phải build lại FE.
2. DB demo `opendatamarket_demo` chưa có bảng `ContactMessage` (migration `20261225000000_contact_message`). Form liên hệ và bảng điều khiển admin sẽ lỗi 500. Chỉ DB UAT đã có bảng này.

### Đã làm ở backend

| Lỗi | Thay đổi | File trong `be/src` |
|---|---|---|
| Nặng 1, 21 | API `/contact`, `/contact/subscribe` lưu vào DB, giới hạn số lần gửi | `routes/contact.route.ts`, `controllers/contact.controller.ts`, `services/contact.service.ts`, `utils/rateLimit.ts` |
| Nặng 5 | Mỗi người một mã chuyển khoản: `ODM` + 8 ký tự | `services/wallet.service.ts`, `services/deposit.service.ts` |
| Nặng 6 | Bỏ `?token=`, chỉ nhận token ở header; tên file tải về là tên dataset | `middleware/VerifyToken.ts`, `controllers/Dataset.controller.ts` |
| 10 | API dataset trả số đơn đã bán thật | `services/Dataset.service.ts` |
| 14 | API đơn hàng trả tên người mua | `services/Order.service.ts` |
| 15 | Sổ ví ghi đúng, hoàn tiền không trừ khoản chưa vào số dư | `services/escrow.service.ts`, `services/withdraw.service.ts` |
| 20 | Xóa dataset thì xóa cả file; từ chối hồ sơ thì xóa ảnh giấy tờ | `services/Dataset.service.ts`, `services/sellerVerification.service.ts` |
| 22 | Tài khoản bị khóa nhận mã `ACCOUNT_LOCKED` | `middleware/VerifyToken.ts` |
| 23 | API `/admin/overview`, chỉ admin xem được | `routes/admin.route.ts`, `services/overview.service.ts` |
| 24 | Tìm kiếm theo chủ đề khi thiếu khóa AI | `services/searchKeywords.ts`, `services/aiSearch.service.ts` |

Test hồi quy: `be/tests/fixes.test.ts`.

### Đã làm ở frontend

| Lỗi | Thay đổi | File trong `fe/src` |
|---|---|---|
| Chặn 1 | Một nơi giữ địa chỉ API: `API_BASE`, `assetUrl()`; mọi file dùng chung | `lib/apiBase.ts`, `lib/axios.ts` |
| Chặn 2, 22 | Đăng xuất xóa cả localStorage và cookie; bị khóa thì về `/login?reason=locked` | `lib/session.ts`, `components/navBar.tsx`, `app/login/page.tsx` |
| Nặng 1 | Form liên hệ gọi API thật; admin có tab đọc tin | `features/buyer/contact/contact.tsx`, `features/admin/messages.admin.tsx` |
| Nặng 2, 10 | Cả thẻ dataset là link; sao và lượt mua thật | `components/datasetCard.tsx`, `lib/datasetStats.ts` |
| Nặng 3, 6 | Tải bằng token ở header, dataset miễn phí tải được | `lib/downloadDataset.ts`, `lib/startDownload.ts`, `app/dataset/components/DatasetOverview.tsx` |
| Nặng 4, 5, 27 | Ẩn QR khi chưa có ảnh, hiện mã riêng, copy chạy được trên http | `app/wallet/payment/page.tsx`, `lib/copyText.ts`, `features/admin/deposit.admin.tsx` |
| 7 | Lấy vai trò từ `/user/me`, không lấy từ token cũ | `hooks/auth/useAuthGuard.tsx` |
| 8 | Khóa nút khi đang gửi | `hooks/useSubmitLock.ts` |
| 9, 11 | Nút trang chủ và trang chợ tới đúng chỗ, số liệu trang chủ là số thật | `features/buyer/home/heroSection.tsx`, `app/marketplace/page.tsx` |
| 12 | Gộp tin chat trùng | `lib/chatMessages.ts`, các file trong `app/chat` |
| 13, 16 | Tên trạng thái và cách thanh toán dùng chung | `lib/labels.ts` |
| 14 | Kênh bán hiện dữ liệu thật | `features/seller/*.tsx` |
| 15 | Mô tả sổ ví dễ đọc | `lib/ledgerDescription.ts` |
| 17 | Hàm `tr()`, từ điển, bọc hơn 780 chỗ | `lib/i18n.ts`, `locales/viToZh.ts`, 71 file |
| 18 | Mô tả kỹ thuật lấy từ file thật của dataset | `app/dataset/components/DatasetContentSection.tsx` |
| 19 | Form đăng ký bán có ô ngân hàng và tên chủ tài khoản | `features/seller/SellerRegisterScreen.tsx` |
| 21 | Chatbot trả lời theo câu hỏi thường gặp khi thiếu khóa | `app/api/chat/route.ts`, `components/footer.tsx` |
| 23 | Bảng điều khiển có số liệu; mục "Cài đặt" đã bỏ | `features/admin/dashboard.admin.tsx` |
| 25 | Báo lỗi kết nối kèm nút thử lại | `components/LoadError.tsx`, `lib/apiError.ts` |
| 26 | Thanh bên thu gọn, dùng chung cho admin và seller | `components/PanelSidebar.tsx` |

---

## 2. Quy tắc bắt buộc

- Chỉ ghi DB `opendatamarket_uat`. **Không ghi vào `opendatamarket_demo`**, kể cả chạy migration.
- Không đụng cổng 3000, 3002, 3003: đó là chương trình khác của chủ máy. Chỉ tắt server do chính mình bật.
- Không sửa file `.env`. Truyền cấu hình bằng biến môi trường. Không in mật khẩu, khóa, token ra màn hình.
- Không xóa 4 dataset có sẵn (file `seed-*.csv`): DB demo và UAT dùng chung `be/public/upload`. Chỉ xóa dataset tạo trong lúc test.
- Dự án không có git. Trước khi sửa phải có bản sao lưu (Việc 0). Không tự commit.
- Lỗi logic: viết test thấy đỏ trước, rồi mới sửa. Lỗi giao diện: bấm thật, chụp ảnh.
- Chỉ đánh `[x]` khi đã tận mắt thấy đúng. Không kiểm tra được thì ghi "chưa kiểm tra được vì ...".
- Gặp lỗi mới ngoài danh sách thì ghi vào `KET_QUA_TEST_TAY.md`, không tự mở rộng phạm vi. Ngoại lệ: lỗi do chính các sửa đổi này gây ra thì sửa luôn.
- Không dùng email, số điện thoại, giấy tờ thật.

Tài khoản test:

| Vai | Email | Mật khẩu |
|---|---|---|
| Admin | admin@opendatamarket.tw | Admin@123 |
| Người bán | seller1@, seller2@opendatamarket.tw | Seller@123 |
| Người mua | buyer1@, buyer2@opendatamarket.tw | Buyer@123 |

---

## 3. Các việc cần làm

Lệnh dưới đây chạy trong Git Bash. Đầu mỗi phiên khai báo:

```bash
ROOT="/d/dự án đài loan/OpendataMarket-Xia-Xia"
UAT_URL=$(grep -E '^DATABASE_URL=' "$ROOT/be/.env" | sed -E 's/^DATABASE_URL=//; s/["\r]//g' | sed 's#/opendatamarket_demo#/opendatamarket_uat#')
case "$UAT_URL" in */opendatamarket_uat*) echo OK ;; *) echo "SAI DB, DỪNG LẠI" ;; esac
```

Không thấy `OK` thì dừng, không chạy tiếp.

### Việc 0. Sao lưu và kiểm tra điểm xuất phát

- [ ] Bản gốc trước khi sửa 29 lỗi nằm ở `C:\Users\Huy\AppData\Local\Temp\claude\s\735614582746\scratchpad\backup-truoc-sua` (1,5 MB, thư mục tạm nên có thể bị dọn). Còn thì chép ra `d:\dự án đài loan\backup-truoc-sua`.
- [ ] Chép `fe/src`, `be/src`, `be/prisma`, `be/tests` hiện tại ra `d:\dự án đài loan\backup-dang-sua`.
- [ ] Ổ C còn rất ít chỗ (khoảng 600 MB lần đo gần nhất). Xem dung lượng trước khi build.
- [ ] Ghi số dòng các bảng User, Dataset, Order, Wallet của DB demo (chỉ `SELECT`) để so cuối buổi. Lần đo trước: 5, 4, 1, 3.
- [ ] Chạy lại 4 lệnh kiểm tra, kết quả phải khớp bảng ở mục 1:

```bash
cd "$ROOT/be" && npm run build && TEST_DATABASE_URL="$UAT_URL" npm test
cd "$ROOT/fe" && npx tsc --noEmit -p . ; npx vitest run
```

### Việc 1. Sửa test đang đỏ và thêm test cho phần dịch

Test `phân biệt mất kết nối với lỗi máy chủ trả về` trong `fe/src/lib/helpers.test.ts` đỏ vì `apiError()` giờ trả câu theo ngôn ngữ, mặc định là tiếng Trung, còn test đang so với câu tiếng Việt. Code đúng, test cũ.

- [ ] Sửa test: so với `tr(CONNECTION_ERROR)`, và kiểm tra cả hai ngôn ngữ bằng `setActiveLocale("vi")`, `setActiveLocale("zh-TW")`. Trả về `"zh-TW"` sau mỗi test.
- [ ] Tạo `fe/src/lib/i18n.test.ts` với các test:
  - `tr("Mua dataset {0}")` kiểu có tham số thay đúng giá trị ở cả hai ngôn ngữ; dùng khóa có thật, ví dụ `"Đã sao chép: {0}"`
  - `tr("Tiêu đề không được để trống")` ở tiếng Trung ra `標題不可空白`
  - `tr("Giải ngân escrow cho order abc12345")` ở tiếng Trung ra `訂單 abc12345 代管款項撥款`
  - câu lạ được giữ nguyên
  - **quét toàn bộ `src`** bằng TypeScript AST: mọi `tr("...")` có dấu tiếng Việt phải có trong `viToZh`; và mọi chuỗi hoặc chữ JSX có dấu tiếng Việt phải nằm trong `tr()`, hoặc trong nhánh so sánh với `"zh-TW"`. Bỏ qua: `locales/`, `app/api/`, file test, `console.*`, `features/buyer/detail/datasetInfor.tsx` (file không ai dùng), và các hằng số ở Việc 2
- [ ] Kiểm tra: `npx vitest run` xanh hết. Thử thêm tạm một câu tiếng Việt không bọc `tr()`, test quét phải đỏ, rồi bỏ câu đó.

### Việc 2. Dịch nốt chỗ còn sót (lỗi 17)

- [ ] `features/admin/withdraw.admin.tsx:186`: đổi `{STATUS_TEXT[w.status]}` thành `{tr(STATUS_TEXT[w.status])}`.
- [ ] Thông báo backend đang hiện thẳng bằng tiếng Việt. Bọc phần lấy từ backend bằng `tr()`, hoặc dùng `apiError()`:
  - `components/payment/PaymentPopup.tsx:73`, `components/review/ReviewModal.tsx:68`
  - `features/admin/escrow.admin.tsx:90, 224`, `wallet.admin.tsx:82, 147`, `withdraw.admin.tsx:71, 100`
  - `features/seller/escrow.seller.tsx:51`, `withdraw.seller.tsx:99`, `SellerRegisterScreen.tsx:165, 193`
  - `lib/downloadDataset.ts:23`, `services/sellerVerificationApi.ts:51, 70, 94`
- [ ] Các chỗ bắt lỗi `err.message` cũng phải hiện câu lỗi kết nối thay vì `Failed to fetch`: `escrow.admin.tsx:243`, `seller.admin.tsx:88, 113`, `wallet.admin.tsx:166`, `withdraw.admin.tsx:113, 129`. Dùng `isConnectionError()` trong `lib/apiError.ts`.
- [ ] `features/admin/deposit.admin.tsx:158`: cho `req.description` đi qua `ledgerDescription()`.
- [ ] Câu chỉ viết cứng tiếng Trung, khách chọn tiếng Việt không đọc được, thì bản tiếng Việt nằm trong `zhToVi` của `locales/viToZh.ts`. Các file cần xem lại: `payConfirmation.tsx`, `payDataset.tsx`, `DatasetOverview.tsx`, `withdraw.seller.tsx`, `FeaturedDatasetCard.tsx`.
- [ ] Kiểm tra: `tsc` 0 lỗi, `vitest` xanh, rồi bấm thật ở Việc 5.

Cách dùng `tr()`: viết câu tiếng Việt tại chỗ, thêm bản tiếng Trung vào `viToZh`. Component dùng `tr()` phải gọi `useLanguage()`, nếu không sẽ không đổi chữ khi bấm nút ngôn ngữ.

### Việc 3. Chuẩn bị DB UAT và chạy theo kiểu "máy người khác"

- [ ] Kiểm tra IP máy bằng `ipconfig`. Lần trước là `192.168.1.7`; khác thì thay trong các lệnh dưới.
- [ ] Đọc `be/prisma/seed.ts` để biết nó xóa những gì, rồi nạp lại dữ liệu UAT:

```bash
cd "$ROOT/be" && DATABASE_URL="$UAT_URL" npx prisma migrate deploy && DATABASE_URL="$UAT_URL" npx ts-node prisma/seed.ts
```

- [ ] Build FE (khoảng 70 giây, chạy nền):

```bash
cd "$ROOT/fe" && NEXT_PUBLIC_API_URL=http://192.168.1.7:3102 NODE_OPTIONS=--max-old-space-size=2048 NEXT_TELEMETRY_DISABLED=1 node node_modules/next/dist/bin/next build
```

- [ ] Bật hai server, mỗi cái một lệnh chạy nền. **Cổng 3001 phải để trống**: nếu còn chỗ viết cứng `localhost:3001` thì sẽ hỏng ngay.

```bash
cd "$ROOT/be" && DATABASE_URL="$UAT_URL" PORT=3102 API_PUBLIC_URL=http://192.168.1.7:3102 CORS_ORIGINS="http://192.168.1.7:3100,http://localhost:3100" node dist/index.js
cd "$ROOT/fe" && node node_modules/next/dist/bin/next start -p 3100
```

- [ ] Kiểm tra: mở `http://192.168.1.7:3100` thấy dataset và ảnh. Tìm `localhost:3001` trong `fe/.next/static`: không được có.

Tài liệu test cũ ghi BE ở cổng 3002. Cổng đó giờ thuộc dự án khác, dùng 3102.

### Việc 4. Bấm lại chặng M (Chặn 1)

- [ ] Bấm đủ M1 đến M5 trong `KE_HOACH_TEST_TAY.md` trên trình duyệt. M5 mở bằng `http://localhost:3100` để khác tên miền với API.
- [ ] M6 cần điện thoại hoặc máy thật khác: ghi "chưa kiểm tra, cần chủ dự án làm".
- [ ] Bấm xong thì nạp lại dữ liệu UAT như Việc 3, để bảng tiền ở Việc 5 tính từ đầu.

### Việc 5. Bấm lại từng lỗi

Ảnh lưu vào `docs/manual-test/anh/`, tên `SUA_<số lỗi>.png`. Tick trong `LOI_CAN_SUA.md` ngay khi thấy đúng.

| Lỗi | Bấm gì | Phải thấy |
|---|---|---|
| Chặn 2 | Admin đăng xuất ở menu trên, dán link `/admin` | Về trang đăng nhập. Thử thêm: buyer1 dán `/admin` và `/seller` bị chặn |
| Nặng 1 | Khách gửi form liên hệ, admin mở tab "Tin nhắn liên hệ" | Đúng nội dung vừa gửi, đánh dấu đã xử lý được |
| Nặng 2 | Vào chợ, bấm giữa thẻ dataset và bấm "Xem chi tiết" | Cả hai mở trang chi tiết |
| Nặng 3 | Dataset miễn phí: bấm tải khi chưa đăng nhập, rồi đăng nhập và tải | Lần đầu được mời đăng nhập, lần sau có file CSV đọc được chữ Trung |
| Nặng 4 | Mở trang chuyển khoản | Không có ảnh vỡ |
| Nặng 5 | buyer1 và buyer2 cùng nạp 1000 | Hai mã `ODM...` khác nhau; admin thấy và tìm được theo mã |
| Nặng 6 | Tải dataset, xem địa chỉ ở tab Network | Không có `token` trên địa chỉ |
| 7 | Khách nộp hồ sơ bán, admin duyệt, khách bấm vào kênh bán, không đăng nhập lại | Vào được, tải được dữ liệu, đăng được dataset |
| 8 | Bấm đúp nút đăng ký, đăng dataset, mua, khiếu nại | Mỗi thứ tạo một bản, không báo lỗi giả |
| 9 | Bấm "立即探索市集" | Mở trang chợ |
| 10 | So sao và lượt mua trên thẻ với DB | Khớp |
| 11 | Bấm "Đăng dataset của bạn ngay" bằng khách chưa đăng nhập, buyer, seller | Tới trang phù hợp từng vai, không có 404 |
| 12 | Khách và seller nhắn qua lại, mở cả khung chat nổi và trang chat | Mỗi tin hiện một lần, hiện ngay |
| 13 | Mở lịch sử giao dịch | Ghi NT$, không có "VND" |
| 14 | seller1 mở Đơn hàng, Tiền giam, Đánh giá, Thống kê | Tên người mua, tên dataset, mã đơn, số liệu đều thật |
| 15 | seller rút 200, admin từ chối kèm lý do; buyer khiếu nại và được hoàn tiền | Đơn rút ghi "bị từ chối" kèm lý do; cộng các dòng đã hoàn thành trong sổ ví bằng số dư |
| 16 | seller bấm "Đã xử lý" cho khiếu nại | Seller, buyer, admin đều thấy "đã xử lý", không phải "đền bù" |
| 17 | Đi hết trang khách, seller, admin bằng tiếng Trung, rồi bằng tiếng Việt. Gây vài lỗi: rút quá số dư, bỏ trống tiêu đề | Mỗi ngôn ngữ chỉ hiện đúng tiếng đó. Tên riêng, thuật ngữ và nội dung người dùng tự nhập thì không tính |
| 18 | Mở 2 dataset khác nhau | Số dòng, cột, dung lượng khác nhau và khớp file |
| 19 | Khách thiếu tên chủ tài khoản đăng ký bán | Điền được ngay, lỗi xong không mất dữ liệu đã nhập |
| 20 | Đăng dataset thử rồi xóa, xem `be/public/upload` trước và sau | File và ảnh bìa vừa tạo biến mất, file `seed-*` còn nguyên |
| 21 | Hỏi chatbot bằng tiếng Việt và tiếng Trung; đăng ký nhận tin ở chân trang | Không lộ tên khóa cấu hình, không báo lỗi gửi email |
| 22 | Khóa buyer2 khi buyer2 đang mở web, buyer2 bấm tiếp | Về trang đăng nhập kèm lời báo bị khóa. Mở khóa thì vào lại được |
| 23 | Admin mở "Bảng điều khiển" | Số khớp DB; menu không còn "Cài đặt" |
| 24 | Tìm "觀光", "dân số" và một từ không liên quan | Đúng chủ đề; không có thì nói không có |
| 25 | Tắt BE, mở chợ, lịch sử, ví; bật lại rồi bấm "Thử lại" | Báo lỗi kết nối, bật lại thì chạy tiếp |
| 26 | Khung 390px: đi hết các mục admin và seller | Menu thu gọn được, bảng và thẻ không tràn ngang |
| 27 | Mở bằng `http://<IP>`, bấm copy ở trang chuyển khoản | Dán ra đúng nội dung |

- [ ] Bấm lại cả các bước từng lỗi ở lần trước: A1 đến A5, B3, B4, B6, C4, C5, D1, D4, D5, E4 đến E7.
- [ ] Đối chiếu tiền theo mục 6 của `KE_HOACH_TEST_TAY.md`. Nếu thứ tự bấm khác kịch bản thì tính lại số phải có. Với mỗi ví: tổng các dòng đã hoàn thành phải bằng số dư. Lệch 1 đồng là lỗi chặn.
- [ ] Xem console trình duyệt và log BE: không có lỗi 500, không có lỗi hydration.

Chỗ dễ hỏng, xem kỹ:
- Đổi ngôn ngữ giữa chừng mà có chỗ không đổi chữ: component đó thiếu `useLanguage()`
- Tải lại trang khi đang chọn tiếng Việt: chữ nháy từ tiếng Trung sang tiếng Việt là bình thường, đứng luôn ở tiếng Trung là lỗi
- Màn admin xem ảnh giấy tờ: ảnh tải bằng token ở header
- Nút chat nổi có che nút khác ở trang admin và seller không

### Việc 6. Chạy lại toàn bộ kiểm tra tự động

- [ ] BE: `npm run build`, `npm test` trên UAT. FE: `tsc`, `vitest`. Tất cả phải xanh, ghi số pass và fail.
- [ ] Nạp lại dữ liệu UAT, chạy `BASE_URL=http://localhost:3102 node docs/admin-test/regression.mjs`. Đọc đầu file trước để chắc nó chỉ gọi server UAT. Mục nào đỏ vì cách xử lý đã cố ý đổi thì ghi rõ lý do.
- [ ] So số dòng DB demo với số ghi ở Việc 0: không đổi.

### Việc 7. Cập nhật tài liệu

- [ ] `KET_QUA_TEST_TAY.md`: thêm phần "Sau khi sửa", mỗi lỗi một dòng gồm kết quả và ảnh.
- [ ] `SETUP.md`, `be/.env.example`, `fe/.env.example`: cách cho máy khác truy cập (`NEXT_PUBLIC_API_URL` phải đặt **trước khi build FE**, `CORS_ORIGINS`, `API_PUBLIC_URL`), lệnh `npx prisma migrate deploy`, lệnh `npm test`, và ảnh QR đặt ở `be/public/upload/qr-code.png` thì trang nạp tiền tự hiện.
- [ ] Đủ 29 dấu `[x]` thì xóa `LOI_CAN_SUA.md` và sửa các link trỏ tới nó. Còn lỗi nào chưa đạt thì giữ file.

### Việc 8. Dọn dẹp và báo cáo

- [ ] Tắt đúng hai server đã bật. Xóa file upload do test tạo ra, không xóa `seed-*`.
- [ ] Build lại FE với cấu hình bình thường (không đặt `NEXT_PUBLIC_API_URL`, mặc định là `http://localhost:3001`).
- [ ] Báo cáo: từng lỗi đạt hay chưa, số test pass và fail, cái gì chưa kiểm tra được, vì sao.

---

## 4. Việc phải hỏi chủ dự án, không tự làm

1. Chạy migration `20261225000000_contact_message` trên DB demo. Cần làm trước buổi demo.
2. Xóa DB `opendatamarket_uat`.
3. Xóa hai thư mục sao lưu ở Việc 0.
4. Nhờ thử bằng điện thoại hoặc máy khác (M6).
5. Ảnh QR thật để đặt vào `be/public/upload/qr-code.png`.

## 5. Thấy nhưng nằm ngoài 29 lỗi, chưa sửa

- Seller mở `/history` thì thấy đơn bán của mình, không thấy đơn mình đã mua (`be/src/services/Order.service.ts`, hàm `getAll` lọc theo vai trò).
- Giấy phép ghi cứng CC BY 4.0 cho mọi dataset.
- Tự giải ngân sau 3 ngày, tìm kiếm bằng AI thật, PayOS, gửi email: chưa kiểm tra được vì thiếu khóa hoặc phải chờ thời gian.
