# Kế hoạch test tay lần cuối: OpenDataMarket

Ngày soạn: 2026-12-24. Trạng thái: **chờ duyệt, chưa chạy**.

**Mục tiêu:** đóng vai khách, người bán, nhân viên và admin, chỉ bấm trên giao diện, để biết web có dùng được trên máy người khác hay không.

Đợt test trước ([BAO_CAO_SUA_LOI.md](../admin-test/BAO_CAO_SUA_LOI.md)) ghi rõ "Chưa bấm thử giao diện bằng trình duyệt". Kế hoạch này lấp đúng chỗ đó.

## 1. Luật chơi

1. Người test chỉ bấm, gõ, chọn file, cuộn trang. Không gọi API bằng lệnh, không chạy script test, không chèn JavaScript vào trang, không sửa DB để "giúp" một bước đi qua.
2. Chỉ gõ địa chỉ trang chủ. Các trang khác phải đi tới bằng nút hoặc menu, vì khách không thuộc đường dẫn. Ngoại lệ: các bước ghi rõ "dán link".
3. Mỗi bước ghi: đã bấm gì, màn hình hiện gì, ảnh chụp, ĐẠT hoặc LỖI. Không có ảnh thì không được ghi ĐẠT.
4. Gặp lỗi thì ghi lại rồi đi tiếp, **không sửa code giữa chừng**. Bước không đi tiếp được ghi "BỊ CHẶN".
5. Không dùng giấy tờ, email, số điện thoại thật. Ảnh CCCD là ảnh trơn có chữ "TEST".

## 2. Ai làm gì

| Vai | Tài khoản | Cửa sổ |
|---|---|---|
| Khách mới K | tự đăng ký `khach.test@example.com` | Trình duyệt 1 |
| Khách cũ | `buyer1`, `buyer2` | Trình duyệt 1 |
| Người bán | `seller1`, `seller2` | Trình duyệt 2 |
| Admin | `admin` | Trình duyệt 3 |
| Nhân viên NV | tự đăng ký `nhanvien.test@example.com`, admin nâng quyền | Trình duyệt 3, phiên riêng |
| **Người soi log** | 1 subagent, chỉ đọc | không mở web |

**Hệ thống chỉ có 3 quyền: buyer, seller, admin. Không có quyền "nhân viên".** Muốn nhân viên duyệt nạp hay rút tiền thì phải cấp quyền admin đầy đủ, tức là nhân viên xoá được user và cộng tiền tuỳ ý. Kế hoạch test đúng thực tế đó.

### Việc của subagent soi log

Sau mỗi chặng, subagent đọc log BE, log FE, nhật ký API và chạy `SELECT` trên DB test, rồi trả lời:

- Có API nào trả 4xx/5xx mà màn hình vẫn báo thành công, hoặc ngược lại?
- Mã trả về đúng chưa: thiếu đăng nhập 401, sai quyền 403, không có 404, xử lý trùng 409?
- Có lộ mật khẩu, hash, số tài khoản của người khác, đường dẫn server hay stack trace?
- Số trên màn hình, số API trả và số trong DB có khớp nhau?
- Có request nào bị gửi 2 lần, hoặc đáng lẽ phải có mà không thấy?

Subagent không tự gọi API, không ghi DB, không sửa file dự án.

## 3. Chuẩn bị môi trường

Không đụng DB demo `opendatamarket_demo`.

| # | Việc | Kiểm tra |
|---|---|---|
| 0.1 | Tạo DB riêng `opendatamarket_uat`, chạy migrate rồi seed vào đó | Có 5 user, 4 dataset; DB demo không đổi số dòng |
| 0.2 | Build lại BE và FE (`be/dist` đang cũ hơn `be/src/index.ts`) | Cả hai build xong, không lỗi |
| 0.3 | Chạy BE cổng 3001, trỏ vào DB UAT bằng biến môi trường, không sửa `.env` | Log báo server chạy |
| 0.4 | Chạy FE bản production ở cổng **3100**, BE nhận thêm `CORS_ORIGINS=http://localhost:3100` | Mở được trang chủ |
| 0.5 | Bật ghi nhật ký API: file nạp kèm lúc chạy BE, nằm ngoài dự án, che mật khẩu và token | Tải trang chủ thì có dòng nhật ký |
| 0.6 | Tạo ảnh "TEST" và CSV mẫu có chữ Trung, chữ Việt | Mở file xem được |

Dùng cổng 3100 vì 3000 đang bị một chương trình khác giữ (`@googlemaps/code-assist-mcp`). Không tắt chương trình đó.

## 4. Lỗi nghi ngờ khi đọc code, phải bấm để xác nhận

Đây là dự đoán từ code, **chưa phải kết quả test**.

| Mã | Nghi ngờ | Ở đâu | Bước |
|---|---|---|---|
| N1 | **Máy khác không đăng nhập được.** 18 file FE viết cứng `http://localhost:3001`, gồm file gọi API chính | `fe/src/lib/axios.ts:5` | M2 |
| N2 | Trang nạp tiền không có mã QR | `fe/src/app/wallet/payment/page.tsx:80` | A5 |
| N3 | Dataset miễn phí không tải được: nút hiện "暫無報價" vì `price_eth` để trống mà code đòi bằng 0 | `DatasetOverview.tsx` | A3 |
| N4 | Bấm thẻ dataset ở chợ không mở được: lớp phủ che nút thật, nút trên lớp phủ không gắn hành động | `marketplace/page.tsx:204` | A2 |
| N5 | Nút "Đăng dataset của bạn ngay" ra trang 404 (`/upload` không tồn tại) | `marketplace/page.tsx:228` | A2 |
| N6 | Đăng xuất ở menu trên không xoá cookie, người dùng chung máy vẫn mở được khung trang admin | `navBar.tsx`, `useAuthGuard.tsx` | E6 |
| N7 | Vừa được duyệt seller mà chưa đăng nhập lại thì bị đá ra | `useAuthGuard.tsx` | D5 |
| N8 | Seller xem tiền giam không thấy tên dataset, mã đơn hiện nhầm mã escrow | `escrow.seller.tsx` | B4 |
| N9 | Seller xem đơn thấy người mua là "Ẩn danh" | `Order.service.ts` | B4 |
| N10 | Số liệu giả: doanh thu luôn NT$ 0, đánh giá tốt 100%, sao 4.7, lượt tải ngẫu nhiên, "12.5K+ datasets" | `statistics.seller.tsx`, `datasetCard.tsx` | A2, B4 |
| N11 | Lịch sử mua ghi "VND" thay vì NT$ | `history/page.tsx` | B3 |
| N12 | Form liên hệ báo đã nhận nhưng không gửi đi đâu | `contact.tsx` | A1 |
| N13 | Chọn tiếng Trung vẫn còn nhiều chữ Việt; tab trình duyệt ghi "Create Next App" | nhiều file | A1 |
| N14 | Nút copy số tài khoản không chạy khi mở web qua `http://<IP>` | `wallet/payment/page.tsx` | M4 |
| N15 | Rút tiền của seller chỉ dựa vào cookie, hỏng khi FE và BE khác tên miền | `withdraw.seller.tsx` | M5 |

## 5. Kịch bản bấm

### Chặng A: khách mới vào web

| Bước | Thao tác | Phải thấy |
|---|---|---|
| A1 | Mở trang chủ, đổi ngôn ngữ 2 chiều, bấm từng mục menu và link chân trang, gửi form liên hệ | Mọi link tới trang có thật; mỗi ngôn ngữ chỉ hiện đúng tiếng đó |
| A2 | Vào chợ, tìm "觀光", lọc danh mục, đổi sắp xếp và kiểu xem, bấm thẻ dataset, bấm "Đăng dataset" | Lọc đúng; bấm thẻ mở trang chi tiết; không có 404 |
| A3 | Mở dataset miễn phí, chưa đăng nhập, bấm tải | Tải được file CSV, mở lên đọc được chữ Trung |
| A4 | Mở dataset NT$ 299, bấm mua khi chưa đăng nhập. Đăng ký K: thử SĐT sai, mật khẩu 3 ký tự, rồi nhập đúng và bấm đúp nút. Đăng nhập sai rồi đăng nhập đúng | Lỗi báo dễ hiểu; chỉ tạo 1 tài khoản; bấm đúp không hiện lỗi "Email đã tồn tại" |
| A5 | Vào ví, nhập 50 rồi 1000, bấm nạp, xem trang chuyển khoản, bấm copy, bấm xác nhận | 50 bị chặn; **có mã QR**; copy được; ví có dòng +1000 chờ duyệt, số dư vẫn 0 |

### Chặng B: tiền vào, mua hàng

| Bước | Thao tác | Phải thấy |
|---|---|---|
| B1 | Đăng ký NV. Admin vào "Người dùng", sửa NV thành Admin. NV đăng nhập | NV vào được trang admin |
| B2 | Admin và NV cùng mở "Duyệt nạp tiền". Admin duyệt 1000, NV bấm duyệt cùng yêu cầu đó khi chưa tải lại trang | NV nhận báo lỗi đã xử lý; K có **1000**, không phải 2000. K nạp thêm 500, NV từ chối: K vẫn 1000 |
| B3 | K mua 觀光 (299), bấm đúp nút xác nhận. Mua 超商 (599). Thử mua 氣象 (199). Mua lại 觀光. Mở lịch sử, tải file | K còn 701, rồi 102; món 199 báo thiếu tiền; mua lại bị chặn; tải đủ số dòng |
| B4 | seller1 xem Orders, Tiền đang giam, Statistics, Reviews | Thấy 2 đơn, đúng tên người mua, tên dataset; tiền giam 898; thống kê khớp thực tế |
| B5 | K đánh giá 4 sao cho 觀光, thử đánh giá lần 2 | Hiện ở trang dataset và ở Reviews của seller1; lần 2 bị chặn |
| B6 | K bấm chat với seller1, hai bên nhắn qua lại, admin mở chat | Tin hiện ngay, không cần tải lại; không bị nhân đôi |

### Chặng C: khiếu nại, giải ngân, rút tiền

| Bước | Thao tác | Phải thấy |
|---|---|---|
| C1 | K khiếu nại đơn 599. seller1 bấm "Hoàn tiền". Admin bấm Huỷ ở hộp xác nhận, rồi mới duyệt hoàn | Bấm Huỷ thì không đổi gì; sau duyệt K có **701**, đơn "refunded", hết nút tải |
| C2 | Admin giải ngân đơn 299 | seller1: 799, tiền treo 0 |
| C3 | seller1 rút 50, 99999, rồi 300. Admin xem thông tin ngân hàng, duyệt | 50 và 99999 bị chặn; admin thấy đủ ngân hàng, STK, chủ TK; seller1 còn 499 |
| C4 | seller1 rút 200. NV bấm từ chối rồi Cancel, sau đó từ chối kèm lý do | Cancel thì không đổi gì; seller1 về 499 và đọc được lý do |
| C5 | buyer1 mua 氣象 199, khiếu nại. seller2 bấm "Đã Xử Lý". Admin đóng khiếu nại, gia hạn giam 3 ngày | buyer1 1801; tiền trở lại "Đang giam", hạn lùi đúng 3 ngày |

### Chặng D: khách trở thành người bán

| Bước | Thao tác | Phải thấy |
|---|---|---|
| D1 | K vào hồ sơ, bấm đăng ký seller khi chưa có tên chủ tài khoản | Được chỉ rõ cần bổ sung gì, ở đâu |
| D2 | Bổ sung hồ sơ, nộp với số giấy tờ sai, với file không phải ảnh, rồi nộp đúng | Hai lần đầu bị chặn; lần cuối báo chờ duyệt |
| D3 | Admin xem 2 ảnh, từ chối không nhập lý do, rồi từ chối có lý do | Ảnh mở được; bắt buộc có lý do; K đọc được lý do |
| D4 | K nộp lại, admin duyệt | Hồ sơ K báo đã duyệt |
| D5 | K vào trang Seller **khi chưa đăng nhập lại**, sau đó đăng nhập lại và vào lần nữa | Vào được, hoặc có hướng dẫn rõ ràng, không bị đá ra kèm "Truy cập bị từ chối" |
| D6 | K đăng dataset NT$ 150 kèm ảnh và CSV; thử thiếu file, thiếu danh mục; sửa giá thành 160 rồi về 150; ẩn rồi hiện | Lỗi báo rõ; ảnh hiện; ẩn thì mất khỏi chợ, hiện thì có lại |
| D7 | buyer2 mua dataset của K. K thử xoá dataset đó | buyer2 còn 850; không xoá được, có giải thích |

### Chặng E: admin quản lý và tình huống xấu

| Bước | Thao tác | Phải thấy |
|---|---|---|
| E1 | Thêm danh mục, thêm trùng tên, sửa, xoá; thử xoá danh mục đang có dataset | Danh mục đang dùng không xoá được, có giải thích |
| E2 | Tìm dataset theo tên người bán, tắt rồi bật 1 dataset | Tìm đúng; chợ đổi theo |
| E3 | Ví buyer2: cộng 50, trừ 50, trừ 999999 | 900, rồi 850, rồi bị chặn |
| E4 | Khoá buyer2 trong lúc buyer2 đang mở web; buyer2 bấm tiếp, đăng xuất, đăng nhập lại; mở khoá | Bị chặn ngay, báo "đã bị khoá"; mở khoá thì vào được |
| E5 | Bấm "Bảng điều khiển" và "Cài đặt" | Ghi nhận: hiện chỉ có 1 dòng chữ, khách nhận bàn giao sẽ hỏi |
| E6 | Admin đăng xuất ở menu trên trang chủ, dán link `/admin`. buyer1 dán link `/admin` và `/seller` | Không xem được gì |
| E7 | Tắt BE, bấm vài nút ở trang khách, bật lại | Báo lỗi dễ hiểu, không trắng trang; bật lại dùng tiếp được |
| E8 | Bấm F5, Back, mở 2 tab ở trang thanh toán và ví | Không mua trùng, không mất đăng nhập |
| E9 | Màn hình điện thoại 390px: đăng ký, mua, nạp tiền, trang seller, trang admin | Không vỡ khung, nút bấm được |

### Chặng M: giả lập máy người khác (quan trọng nhất)

Cách giả lập: BE chuyển sang cổng 3002, **để trống cổng 3001**, FE build lại với `NEXT_PUBLIC_API_URL=http://192.168.1.7:3002`, BE đặt `API_PUBLIC_URL` tương ứng. Chỗ nào còn viết cứng `localhost:3001` sẽ hỏng ngay, giống hệt trên máy khách. Nếu chỉ mở bằng IP mà vẫn để BE ở 3001 thì sẽ **không** phát hiện được, vì `localhost` vẫn là chính máy này.

| Bước | Thao tác | Phải thấy |
|---|---|---|
| M1 | Mở `http://192.168.1.7:3100`, xem trang chủ và chợ | Có danh sách dataset, có ảnh |
| M2 | Đăng ký, đăng nhập | Vào được. Nếu hỏng: ghi lỗi chặn, M3 tới M5 ghi "BỊ CHẶN" |
| M3 | Mua 1 món, tải file, đánh giá, khiếu nại, chat, nộp hồ sơ seller, admin xem ảnh | Chạy hết |
| M4 | Bấm copy số tài khoản ở trang nạp tiền | Copy được |
| M5 | Mở FE bằng `http://localhost:3100` (khác tên miền với API), seller vào Rút tiền | Tải được lịch sử, tạo được yêu cầu |
| M6 | Nhờ người có máy khác hoặc điện thoại cùng Wi-Fi mở địa chỉ M1 và làm M2 | Vào được. Đây là bằng chứng cuối cùng |

## 6. Bảng đối chiếu tiền

Dạng "số dư / tiền treo". Subagent so màn hình, API và DB với bảng này sau từng chặng.

| Sau chặng | K | seller1 | seller2 | buyer1 | buyer2 |
|---|---|---|---|---|---|
| Bắt đầu | 0 / 0 | 500 / 0 | chưa có ví | 2000 / 0 | 1000 / 0 |
| A | 0 / 0 | 500 / 0 | chưa có ví | 2000 / 0 | 1000 / 0 |
| B | 102 / 0 | 500 / 898 | chưa có ví | 2000 / 0 | 1000 / 0 |
| C | 701 / 0 | 499 / 0 | 0 / 199 | 1801 / 0 | 1000 / 0 |
| D, E | 701 / 150 | 499 / 0 | 0 / 199 | 1801 / 0 | 850 / 0 |

Tổng cuối phải là **4200**: 3500 ban đầu + 1000 nạp − 300 rút. Lệch 1 đồng cũng là lỗi chặn. Chặng M làm lại trên DB UAT mới seed, không tính vào bảng này.

## 7. Phân loại lỗi và điều kiện bàn giao

| Mức | Nghĩa |
|---|---|
| Chặn | Sai tiền, lộ dữ liệu, không đăng nhập, mua hoặc nạp được |
| Nặng | Chức năng không dùng được nhưng còn đường vòng |
| Vừa | Hiển thị sai, thông báo khó hiểu |
| Nhẹ | Chữ nghĩa, thẩm mỹ |

**Được bàn giao khi:** không còn lỗi Chặn và Nặng, bảng tiền khớp, chặng M đạt hết. Sau khi sửa lỗi phải bấm lại bước bị lỗi và **toàn bộ chặng M**.

## 8. Chưa test được

- AI tìm kiếm, chatbot, chấm hồ sơ: chưa có khoá OpenRouter. Chỉ kiểm tra web có báo lỗi tử tế khi thiếu khoá.
- Gửi email nhận tin: chưa cấu hình Gmail. Chỉ kiểm tra thông báo lỗi.
- PayOS: chưa có khoá.
- Tự giải ngân sau 3 ngày: không bấm tay được, ghi "chưa kiểm tra".

## 9. Kết quả để lại và dọn dẹp

- Báo cáo: `docs/manual-test/KET_QUA_TEST_TAY.md`, kèm bảng ĐẠT/LỖI từng bước và phần của subagent soi log.
- Ảnh chụp: `docs/manual-test/anh/`.
- Dọn: tắt đúng các server đã bật, xoá file upload sinh ra trong lúc test. Hỏi lại trước khi xoá DB `opendatamarket_uat`.
