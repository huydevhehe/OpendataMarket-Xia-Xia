# Kết quả test tay trên giao diện

Ngày test: 24/12/2026. Kế hoạch: [KE_HOACH_TEST_TAY.md](KE_HOACH_TEST_TAY.md). Ảnh chụp: thư mục [anh](anh/), tên ảnh bắt đầu bằng mã bước.

**Trạng thái: đã chạy hết các chặng A, B, C, D, E, M.** Còn 3 mục chưa kiểm tra được: M3 và M5 (bị chặn vì không đăng nhập được từ địa chỉ khác), M6 (cần người có máy khác hoặc điện thoại).

**Kết luận: CHƯA NÊN BÀN GIAO.** Có 2 lỗi mức Chặn.

Cách test: bấm trên trình duyệt thật bằng 7 vai (khách mới, buyer1, buyer2, seller1, seller2, admin, nhân viên). Một subagent đọc log API và đối chiếu số tiền trong DB. DB test riêng `opendatamarket_uat`, không đụng DB demo. Chưa sửa dòng code nào.

## Tóm tắt

- **Mở web từ máy khác thì hỏng hoàn toàn.** Chợ trống, không đăng nhập, không đăng ký được. Lý do: 18 file FE viết cứng `localhost:3001`, đặt cấu hình đúng cũng không có tác dụng.
- Nếu máy kia **tự cài và tự chạy cả BE lẫn FE** theo `SETUP.md` thì lỗi này không xảy ra, vì `localhost` chính là máy đó. Riêng việc cài mới từ đầu trên máy khác thì chưa thử.
- **Admin bấm đăng xuất nhưng chưa thật sự thoát.** Người dùng sau trên cùng máy vẫn xem được thông tin mọi người và khóa được tài khoản.
- **Tiền đúng ở mọi bước đã test.** Nạp, mua, giữ hộ, hoàn tiền, giải ngân, rút, chỉnh ví đều khớp DB. Bấm đúp hoặc mua ở 2 tab không lần nào bị trừ hai lần.
- Không có lỗi 5xx. Ảnh giấy tờ của người bán chỉ admin và chính chủ xem được.

## Đối chiếu tiền (số dư / đang giữ hộ, NT$)

| Ví | Sau B | Sau C | Sau D | Sau E |
|---|---|---|---|---|
| Khách mới 陳小明 | 102 / 0 | 701 / 0 | 701 / 150 | 701 / 150 |
| seller1 | 500 / 898 | 499 / 0 | 499 / 0 | 499 / 299 |
| seller2 | 0 / 0 | 0 / 199 | 0 / 199 | 0 / 199 |
| buyer1 | 2000 / 0 | 1801 / 0 | 1801 / 0 | 1502 / 0 |
| buyer2 | 1000 / 0 | 1000 / 0 | 850 / 0 | 850 / 0 |
| **Tổng** | **4500** | **4200** | **4200** | **4200** |

Tổng giảm 300 ở chặng C vì seller1 rút 300 ra ngân hàng. Cả bốn cột đều khớp DB.

## Kết quả từng bước

| Bước | Nội dung | Kết quả |
|---|---|---|
| A1 | Trang chủ, đổi ngôn ngữ, liên hệ, giới thiệu | LỖI (1, 9, 10, 17, 18) |
| A2 | Chợ dữ liệu, tìm kiếm, lọc | Tìm và lọc ĐẠT; LỖI (2, 10, 11, 17) |
| A3 | Tải dataset miễn phí | LỖI (3) |
| A4 | Xem trước, đăng ký, đăng nhập | ĐẠT; bấm đúp đăng ký LỖI (8) |
| A5 | Nạp tiền | Ghi nhận tiền ĐẠT; LỖI (4, 5) |
| B1 | Admin cấp quyền cho nhân viên | ĐẠT |
| B2 | Hai người cùng duyệt một khoản nạp | ĐẠT, chỉ cộng một lần |
| B3 | Mua, tải file, thiếu tiền | ĐẠT; LỖI (6, 8, 13) |
| B4 | Seller xem đơn, tiền giữ hộ, thống kê | Số tiền ĐẠT; hiển thị LỖI (14) |
| B5 | Đánh giá | ĐẠT, lần hai bị chặn |
| B6 | Chat khách, seller, admin | Tin tới ngay ĐẠT; LỖI (12) |
| C1 | Khiếu nại, hoàn tiền 599 | ĐẠT |
| C2 | Giải ngân 299 | ĐẠT |
| C3 | Rút 50, 99999, 300 | ĐẠT, hai số đầu bị chặn đúng |
| C4 | Từ chối rút 200 | ĐẠT, tiền trả lại, seller thấy lý do; sổ ví LỖI (15) |
| C5 | Khiếu nại không hoàn tiền, gia hạn 3 ngày | ĐẠT; LỖI (8, 16) |
| D1 | Đăng ký người bán, giấy tờ sai | ĐẠT, chặn đúng; bất tiện (19) |
| D2 | Admin từ chối có lý do | ĐẠT |
| D3 | Nộp lại, nhân viên duyệt | ĐẠT |
| D4 | Vào kênh bán ngay sau khi được duyệt | LỖI (7) |
| D5 | Đăng, sửa, ẩn, hiện, xóa dataset | ĐẠT; bấm đúp LỖI (8) |
| D6 | buyer2 mua 150 và tải file | ĐẠT, file giống hệt bản gốc |
| D7 | Xóa dataset đã bán | ĐẠT, bị chặn và có gợi ý |
| E1 | Danh mục: thêm, trùng tên, sửa, xóa | ĐẠT, danh mục đang dùng không xóa được |
| E2 | Admin tìm, ẩn, hiện, xóa dataset | ĐẠT; dataset bị ẩn thì người đã mua vẫn tải được |
| E3 | Cộng 50, trừ 999999, trừ 50 | ĐẠT: 900, bị chặn, 850 |
| E4 | Khóa buyer2 khi đang mở web, mở khóa | Chặn ngay, ĐẠT; thông báo LỖI (22) |
| E4 | Admin tự khóa mình, xóa người còn tiền | ĐẠT, đều bị chặn |
| E5 | Bảng điều khiển, Cài đặt | LỖI (23), hai trang trống |
| E5 | Tìm kiếm AI ở trang chủ | LỖI (24) |
| E6 | Admin đăng xuất rồi mở lại /admin | **LỖI CHẶN (Chặn 2)** |
| E6 | buyer1 mở /admin và /seller | ĐẠT, bị chặn |
| E7 | Tắt máy chủ rồi bật lại | Bật lại dùng tiếp được; thông báo LỖI (25) |
| E8 | F5, Back, mua cùng lúc ở 2 tab | ĐẠT, chỉ mua một lần |
| E9 | Màn hình điện thoại 390px | Trang cho khách ĐẠT; trang seller và admin LỖI (26) |
| M1 | Mở trang chợ từ địa chỉ `http://192.168.1.7:3100` | **LỖI CHẶN (Chặn 1)**, chợ trống |
| M2 | Đăng nhập, đăng ký từ địa chỉ đó | **LỖI CHẶN (Chặn 1)**, "Network Error" |
| M3 | Mua, tải file, chat, nộp hồ sơ | **BỊ CHẶN** vì M2 |
| M4 | Copy số tài khoản ở trang nạp tiền | LỖI (27) |
| M5 | Rút tiền khi web và máy chủ khác địa chỉ | **BỊ CHẶN** vì M2. Đọc code thì có nguy cơ hỏng (xem lỗi Chặn 1) |
| M6 | Máy khác hoặc điện thoại thật | **CHƯA TEST**, cần người có thiết bị |

## Cách giả lập máy khác (chặng M)

FE build với `NEXT_PUBLIC_API_URL=http://192.168.1.7:3102`, BE chạy cổng 3102, cổng 3001 để trống, mở web bằng địa chỉ IP. Kế hoạch ghi cổng 3002 nhưng cổng đó đang có chương trình khác dùng nên đổi sang 3102. Dùng tiếp DB của các chặng trước, không nạp lại dữ liệu mẫu. BE không nhận được yêu cầu nào từ trình duyệt.

## Lỗi tìm được

### Chặn

| # | Lỗi | Vị trí |
|---|---|---|
| Chặn 1 | FE viết cứng `localhost:3001` nên chỉ chạy được khi trình duyệt và máy chủ nằm cùng một máy. Nặng nhất là `lib/axios.ts`: đăng nhập, đăng ký, chợ đều đi qua đây | 18 file, liệt kê ở cuối. Thêm `featureDataset.tsx:15` đọc sai tên biến (`NEXT_PUBLIC_API_BASE_URL`) |
| Chặn 2 | Nút đăng xuất ở menu trên chỉ xóa `localStorage`, không xóa cookie `accessToken`. Sau khi đăng xuất vẫn mở được /admin, xem được email, số điện thoại, số tài khoản của người dùng, và khóa rồi mở lại được buyer2 | `navBar.tsx:129-132`; trang admin đọc cookie trước ở `user.admin.tsx:89`, `useAuthGuard.tsx:19` |

Lưu ý khi sửa lỗi Chặn 1: màn rút tiền của seller chỉ gửi cookie, không gửi token. Khi web và máy chủ khác tên miền, cookie sẽ không được gửi, nên cần sửa cùng lúc. BE cũng phải thêm địa chỉ web vào `CORS_ORIGINS`; mặc định chỉ cho `localhost:3000` và `localhost:3001`.

### Nặng

| # | Lỗi | Vị trí |
|---|---|---|
| 1 | Form liên hệ báo "đã nhận" nhưng không gửi đi đâu | `contact.tsx:21-24` |
| 2 | Bấm "Xem chi tiết" trên thẻ dataset ở trang chợ không mở gì | trang marketplace |
| 3 | Dataset miễn phí không tải được, kể cả khi đã đăng nhập | `DatasetOverview.tsx:68` |
| 4 | Trang nạp tiền mất ảnh mã QR (404) | `/upload/qr-code.png` |
| 5 | Nội dung chuyển khoản chỉ có số tiền ("ODM1000"), admin không biết ai chuyển | trang nạp tiền |
| 6 | Link tải file viết cứng `localhost:3001` và chứa mã đăng nhập trong địa chỉ. Máy khác sẽ không tải được; gửi link cho người khác là lộ phiên đăng nhập | trang đơn hàng, lịch sử |

### Vừa

| # | Lỗi | Vị trí |
|---|---|---|
| 7 | Vừa được duyệt làm người bán, bấm vào kênh bán thì báo "không có quyền"; phải đăng nhập lại | `useAuthGuard.tsx:32-46` |
| 8 | Bấm đúp thật nhanh: đăng dataset ra 2 bản; đăng ký, mua hàng, khiếu nại hiện báo lỗi dù đã thành công (xem ghi chú dưới bảng) | `addDataset.tsx:217`, `useAuth.tsx:64`, `payConfirmation.tsx:116`, `complaint.service.ts:27-28` |
| 9 | Nút "立即探索市集" ở trang chủ không làm gì | `heroSection.tsx:31` |
| 10 | Số sao và lượt tải là giả: dataset vừa đăng đã có 4.7 sao, hơn 1.600 lượt, tải lại trang là số đổi | `datasetCard.tsx:38-39`, `FeaturedDatasetCard.tsx:73,77` |
| 11 | "Đăng dataset của bạn ngay" dẫn tới trang 404 | trang marketplace |
| 12 | Chat nhỏ của seller hiện đôi tin nhắn của chính mình (DB chỉ có 1) | `FloatingChatWidget.tsx:66-77` |
| 13 | Đơn hàng ghi "VND" thay vì NT$ | trang đơn hàng, lịch sử |
| 14 | Kênh bán: người mua hiện "Ẩn danh", tên dataset hiện chữ "Dataset", mã đơn không khớp, thống kê viết cứng "NT$ 0" và "100%" | `Order.service.ts:21`, `escrow.seller.tsx:153` |
| 15 | Sổ ví seller ghi trừ 599 cho khoản chưa từng vào số dư, cộng sổ ra −100 trong khi số dư thật là 499. Đơn rút bị từ chối vẫn ghi "đã hoàn thành" | `escrow.service.ts:142-151`, `withdraw.service.ts:46` |
| 16 | Seller bấm "Đã Xử Lý" nhưng người mua và admin thấy "Đã đền bù", dễ hiểu nhầm là đã trả tiền | `complaints.seller.tsx:140-142`, `complaints.admin.tsx:26` |
| 17 | Tiếng Việt lẫn trong giao diện tiếng Trung ở hầu hết các trang, kể cả thông báo lỗi | nhiều file |
| 18 | Mô tả kỹ thuật viết cứng "thương mại điện tử 2020–2024" cho mọi dataset, kể cả dataset quán cà phê | trang chi tiết |
| 19 | Đăng ký bán hàng cần tên chủ tài khoản ngân hàng, nhưng form đăng ký thành viên không hỏi, trang không có link sang hồ sơ, quay lại thì mất dữ liệu đã điền | `/seller/register` |
| 20 | Xóa dataset không xóa file và ảnh bìa trên máy chủ. Giấy tờ của đơn bị từ chối cũng không được dọn | `Dataset.service.ts:156-162` |
| 21 | Chatbot nói với khách là "chưa cấu hình OPENROUTER_API_KEY"; đăng ký nhận tin báo gửi email thất bại | thiếu khóa cấu hình |
| 22 | Người bị khóa khi đang mở web chỉ thấy "không lấy được thông tin ví, thử lại sau", không biết mình bị khóa. Đăng nhập lại mới thấy | trang ví |
| 23 | "Bảng điều khiển" và "Cài đặt" của admin chỉ có một dòng chữ. Bảng điều khiển lại là trang mở ra đầu tiên | trang admin |
| 24 | Tìm kiếm AI khi chưa có khóa: hỏi dữ liệu du lịch dưới 500 thì trả cả quán cà phê và dân số, nhưng vẫn nói "đã tìm thấy đúng nhu cầu". Chỉ lọc đúng giá | `aiSearch.service.ts:529-537` |
| 25 | Mất kết nối máy chủ mà trang chợ báo "Không tìm thấy dataset", màn duyệt nạp tiền báo "Không có yêu cầu nào", dễ bỏ sót tiền khách nạp. Đăng nhập báo "Network Error" bằng tiếng Anh | trang chợ, `deposit.admin.tsx` |
| 26 | Trên điện thoại, thanh bên của trang seller và admin chiếm 2/3 màn hình, nội dung bị cắt, không thu gọn được | `sideBar.seller.tsx`, `sideBar.admin.tsx` |
| 27 | Nút copy số tài khoản không hoạt động khi mở web bằng http và địa chỉ IP, không báo gì cho khách | `wallet/payment/page.tsx:48-51` |

Ghi chú lỗi 8: hai lần bấm của công cụ chỉ cách nhau vài mili giây, nhanh hơn tay người. Người thật có thể ít gặp hơn; chưa thử với tốc độ bấm của người.

### Nhẹ

- Tab trình duyệt ghi "Create Next App".
- Nhiều nút trắng không thấy chữ: "Tải lại" ở màn rút tiền, "Hủy" ở hộp từ chối người bán, biểu tượng sắp xếp ở trang chợ, nút đóng hộp xem trước. "Chọn tệp" ở form đăng ký bán gần như không thấy.
- Cửa sổ rộng khoảng 930px: menu bị dồn, chữ rớt dòng và đè logo.
- Trang admin và seller không có nút về trang chủ. Nút đăng xuất chỉ hiện khi rê chuột vào tên ở góc dưới, nên rất khó thấy và khó bấm trên điện thoại. Theo code thì nút này xóa đủ cookie, khác với nút ở lỗi Chặn 2; chưa bấm thử.
- Thẻ dataset ở kênh bán: nút Xóa tràn ra ngoài, đè thẻ bên cạnh.
- Màn rút tiền không cho biết số dư khả dụng. Khoản rút đã duyệt hiện "NT$ 0" trong sổ ví.
- Giờ hiển thị không đồng nhất: chỗ theo giờ Đài Bắc, chỗ theo giờ máy.
- Hoàn tiền (seller) và duyệt người bán thực hiện ngay, không hỏi lại.
- Khách thấy mã nội bộ "AdminID" trong lịch sử ví.
- File tải về có tên là dãy số.
- Seller thấy email người mua; API trả thừa đường dẫn file của dataset trả phí (không tải thẳng được).
- Số tiền ở trang ví của admin viết "NT$ 1.801", người Đài Loan dễ đọc thành 1,8.
- Trang chợ ghi "cộng đồng Việt Nam" và các con số cứng "12.5K+ dataset, 3.2K+ người dùng".
- Trên điện thoại menu không có mục tin nhắn.
- Admin trừ tiền ví không bắt buộc ghi lý do.
- Màn rút tiền của admin quay mãi khi hết phiên đăng nhập.

## 18 file viết cứng `localhost:3001` (trong `fe/src`)

`lib/axios.ts`, `lib/socket.ts`, `app/chat/[id]/page.tsx`, `app/chat/components/ChatDropdown.tsx`, `app/chat/components/FloatingChatWidget.tsx`, `app/dataset/components/DatasetPreviewSection.tsx`, `app/dataset/components/HeroSection.tsx`, `app/history/page.tsx`, `app/profile/page.tsx`, `components/ChatWithSellerButton.tsx`, `components/datasetCard.tsx`, `components/FeaturedDatasetCard.tsx`, `components/review/ReviewModal.tsx`, `features/buyer/detail/datasetInfor.tsx`, `features/buyer/payment/payDataset.tsx`, `features/seller/complaints.seller.tsx`, `features/seller/myDatasets.seller.tsx`, `features/seller/SellerRegisterScreen.tsx`

## Thứ tự nên sửa

1. Lỗi Chặn 1 và Chặn 2, rồi bấm lại toàn bộ chặng M và bước E6.
2. Sáu lỗi Nặng (1 đến 6).
3. Lỗi 7, 10, 13, 17, 23, 25: người xem demo dễ thấy nhất.
4. Các lỗi còn lại.

## Sau khi test

- Đã tắt các chương trình do buổi test bật, xóa file tải lên khi test, trả lại bản build cũ của FE.
- DB demo `opendatamarket_demo` không đổi.
- DB test `opendatamarket_uat` vẫn còn. File tải lên của dataset quán cà phê trong DB này đã bị xóa, nên muốn test lại thì cần nạp lại dữ liệu mẫu.

## Sau khi sửa (25/12/2026)

Theo [KE_HOACH_SUA_LOI.md](KE_HOACH_SUA_LOI.md), bấm lại trên trình duyệt thật, DB `opendatamarket_uat`. Ngày trong ảnh theo đồng hồ máy test. Ảnh nằm ở [anh](anh/), tên bắt đầu bằng `SUA_`.

**Kết quả: 29/29 đạt tiêu chí ghi trong danh sách lỗi.** M6 chưa kiểm tra. Phần "Kết luận: CHƯA NÊN BÀN GIAO" ở đầu file là của lần test trước.

| Lỗi | Kết quả | Ảnh (bỏ tiền tố SUA_) |
|---|---|---|
| Chặn 1 | Đạt. M1 đến M5 đạt khi BE ở cổng 3102, cổng 3001 để trống. M6 chưa kiểm tra (cần máy khác) | M1-trang-chu, M1-cho, M1-anh, M2-form, M2-dang-nhap, M3-*, M5 |
| Chặn 2 | Đạt. Đăng xuất xóa cookie, mở /admin về trang đăng nhập; buyer1 không vào được /admin, /seller | Chan2, Chan2-buyer-admin, Chan2-buyer-seller |
| 1 | Đạt. Tin liên hệ và đăng ký nhận tin vào tab admin, đánh dấu xử lý được | N1-gui, 1, 1-da-xu-ly, 1-tab-dang-ky |
| 2 | Đạt. Bấm thẻ và nút xem chi tiết đều mở trang | 2, 2-re-chuot |
| 3 | Đạt. Đăng nhập rồi tải ra đúng file. Khách chưa đăng nhập vẫn tải được (xem ghi chú 1) | 3, 3-khach |
| 4 | Đạt. Trang nạp tiền không còn ảnh vỡ | 4 |
| 5 | Đạt. Hai người cùng nạp 1000 có mã khác nhau, admin tìm được theo mã | 5, 5-buyer1, 5-buyer2, 5-tim-ma |
| 6 | Đạt. Địa chỉ tải không còn token | 6 |
| 7 | Đạt. Vừa duyệt xong vào được Kênh người bán, không đăng nhập lại | 7, D5-menu, D5-chua-dang-nhap-lai |
| 8 | Đạt. Bấm đúp đăng ký, đăng dataset, mua, khiếu nại: 1 bản, không báo lỗi giả | 8, 8-dang-ky, 8-khieu-nai, D6-dang |
| 9 | Đạt. Nút mở trang chợ | 9 |
| 10 | Đạt. Số dataset, người bán, lượt mua, điểm khớp DB | 10, D6-cho |
| 11 | Đạt. Khách về đăng nhập, buyer về đăng ký bán, seller về kênh bán | 11-khach, 11-buyer1, 11-seller1 |
| 12 | Đạt. Mỗi tin hiện một lần ở cả hai phía | 12, 12-khach |
| 13 | Đạt. Ghi NT$ | 13, 13-khach |
| 14 | Đạt. Tên người mua, dataset, mã đơn, số liệu thật | 14-orders, 14-escrow, 14-stats, 14-reviews |
| 15 | Đạt. Sổ ví cộng lại bằng số dư; đơn rút bị từ chối ghi thất bại kèm lý do | 15, 15-seller-rut, 15-vi-khach |
| 16 | Đạt. Seller, buyer, admin đều thấy "đã xử lý" | 16, 16-khach, 16-admin |
| 17 | Đạt. Giao diện tiếng Trung không còn tiếng Việt; đổi ngôn ngữ không cần tải lại; tải lại vẫn giữ tiếng Việt | 17-zh-*, 17-vi-*, 17-doi-sang-vi* |
| 18 | Đạt. Số dòng, cột, cột dữ liệu theo từng file | 18-cafe, 18-danso |
| 19 | Đạt. Điền được tên chủ tài khoản ngay, không mất dữ liệu | 19-form, 19 |
| 20 | Đạt. Xóa dataset thì file và ảnh bìa mất, file seed-* còn nguyên | 20-truoc, 20-sau |
| 21 | Đạt. Chatbot không lộ tên khóa, trả đúng câu về mua và nạp tiền; đăng ký nhận tin thành công | 21, 21-dang-ky |
| 22 | Đạt. Bị khóa thì về trang đăng nhập kèm lời báo; mở khóa vào lại được | 22-bi-khoa, 22-dang-nhap-lai |
| 23 | Đạt. Bảng điều khiển khớp DB, menu không còn Cài đặt | 23 |
| 24 | Đạt. Lọc đúng chủ đề, không có thì nói không có | 24-guanguang, 24-danso, 24-khong-co |
| 25 | Đạt. Báo mất kết nối, bật lại bấm thử lại chạy tiếp (trang chợ chờ khoảng 15 giây mới báo) | 25-cho, 25-lich-su, 25-vi, 25-admin-nap, 25-sau-thu-lai, 25-vi-thu-lai |
| 26 | Đạt. 390px: đủ 11 mục admin, 7 mục seller, không tràn ngang | 26-admin-*, 26-seller-* |
| 27 | Đạt. Copy và dán ra đúng nội dung khi mở bằng http + IP | 27, 27-so-tk, 27-dan |

Lỗi phát hiện trong lúc sửa và đã sửa luôn: trang thống kê seller sập (`e.flatMap is not a function`, do sửa lỗi 14); chatbot trả lời sai câu về ví và mua hàng; tab "Tin nhắn liên hệ" không đang chọn bị mất chữ; trang chi tiết dataset báo lỗi hydration trên console khi dùng tiếng Việt.

### Tự động

BE build đạt, `npm test` 14/14. FE `tsc` 0 lỗi, `vitest` 22/22. `regression.mjs` 98 đạt, 0 lỗi. Số dòng DB demo không đổi.

### Tiền (chặng A đến D, DB seed lại)

| Ví | Số dư / đang giữ hộ (NT$) |
|---|---|
| Khách mới | 701 / 150 |
| seller1 | 499 / 0 |
| seller2 | 0 / 199 |
| buyer1 | 1801 / 0 |
| buyer2 | 850 / 0 |

Tổng 4200. Mỗi ví: tổng các dòng đã hoàn thành bằng số dư.

### Thấy thêm, chưa sửa

1. Khách chưa đăng nhập vẫn tải được dataset miễn phí. Kế hoạch sửa ghi "lần đầu được mời đăng nhập", còn kịch bản A3 cho khách tải. Cần chủ dự án chọn.
2. **Kênh bán, màn hình 1280px, từ 2 dataset trở lên: nút Xóa bị thẻ bên cạnh che, chỉ bấm được một dải mép trái.** Nên sửa trước khi demo.
3. Người bán không mua được dataset (BE chỉ cho vai buyer), thông báo lại là tiếng Anh "Forbidden: insufficient role".
4. Người bán đã duyệt vẫn mở được form đăng ký bán qua link ở chân trang. Gõ thẳng `/seller` thì bị đưa về đăng nhập.
5. Đánh giá vừa gửi phải tải lại trang mới thấy.
6. Khung chat nổi của seller hiện tên chính mình ở tiêu đề. Trang chat của buyer gọi `/chat/admin/follow` bị 403.
7. Số dư xem trước trong hộp chỉnh ví admin là chữ trắng nền trắng; một số nút trắng khác cũng không thấy chữ.
8. Mất kết nối: trang chợ hiện 0 dataset, 0 người bán trong lúc báo lỗi; bấm thử lại không tải lại danh mục.
9. Tiếng Việt: còn đơn vị "元", giờ kiểu "下午", tiêu đề tab tiếng Trung, lời đánh giá AI lưu sẵn bằng tiếng Trung.
10. File rất nhỏ hiện "0.00 MB". Ảnh nền `/bg/stars.png` 404. Admin khóa tài khoản không hỏi lại.
11. `/history` của seller, giấy phép CC BY 4.0 ghi cứng: xem mục 5 của kế hoạch sửa.

12. Chân trang: "平台指南", "代管機制說明", "台灣 Pay 轉帳教學", "服務條款", "隱私政策", "Cookies" và các biểu tượng mạng xã hội bấm không tới đâu.

Đã bấm lại thêm A2 (tìm, lọc, sắp xếp, kiểu xem) và A4 (SĐT sai, mật khẩu ngắn, bấm đúp đăng ký, đăng nhập sai rồi đúng): đạt. Ảnh SUA_A2, SUA_A4-*.

Chưa kiểm tra được: M6, AI thật, PayOS, gửi email, tự giải ngân sau 3 ngày.
