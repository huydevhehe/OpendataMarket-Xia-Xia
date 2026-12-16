# Báo cáo sửa lỗi OpenDataMarket

Ngày 2026-12-17. Tiếp theo [TONG_HOP_KET_QUA.md](TONG_HOP_KET_QUA.md). Chưa commit gì.

## Kết quả kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| Hồi quy backend ([regression.mjs](regression.mjs)) trên database mới tạo | 0 lỗi (khoảng 98 kiểm tra) |
| Tạo database trống → migrate → seed → seed lại | Chạy được |
| TypeScript backend và frontend | 0 lỗi |
| `npm run build` backend và frontend | Thành công |
| Test frontend có sẵn (`vitest`) | 3/3 đạt |
| Mở 21 trang của bản build frontend | Trang nào cũng trả về được |

Số kiểm tra xê dịch 1 đơn vị giữa các lần chạy. Lý do là một kiểm tra chỉ áp dụng khi "hoàn tiền" thắng cuộc đua với "giải ngân".

**Chưa bấm thử giao diện bằng trình duyệt.** Phần giao diện mới được kiểm bằng kiểu dữ liệu, build và đối chiếu lời gọi API.

## Đã sửa

**Tiền**
- Duyệt nạp, rút, giải ngân, hoàn tiền và mua hàng không còn cộng hoặc trừ 2 lần khi bấm liên tiếp.
- Ví không âm được (chặn cả trong code và bằng ràng buộc ở database).
- Khiếu nại nối với escrow: tạo khiếu nại thì đóng băng tiền, hoàn tiền thì đơn chuyển `refunded` và hết quyền tải file.

**Phân quyền và bảo mật**
- Người dùng không còn tự sửa được số dư, role, `seller_id`. Đăng ký luôn là buyer.
- Khoá tài khoản và đổi role có hiệu lực ngay, kể cả với token cũ.
- Người chưa mua không lấy được trọn file dataset trả phí.
- Ảnh CCCD chỉ admin và chủ hồ sơ xem được. Upload yêu cầu đăng nhập, giới hạn 5 MB, kiểm tra đúng là ảnh.
- Không lộ tài khoản ngân hàng seller, hash mật khẩu hay đường dẫn trên server.

**Lỗi phát hiện thêm khi sửa (chưa có trong báo cáo test)**
- Ai đăng nhập cũng đọc và gửi được tin vào hội thoại của người khác; API chat còn trả kèm hash mật khẩu.
- Admin tham gia hoặc rời chat luôn lỗi.
- Trang "Đánh giá" của seller gọi một API không tồn tại.
- Frontend không có file `.env` thì các màn escrow, ví, rút tiền gọi vào địa chỉ `undefined/...`.
- `npm run build` hỏng cả hai phía, và `npm start` của backend tìm sai thư mục.
- Frontend có 3 file lỗi cú pháp.
- `npm run seed` lỗi khi database đã có khiếu nại, chat hoặc yêu cầu rút.
- Import sai chữ hoa/thường, chỉ chạy được trên Windows.
- Xem trước file JSON có thể treo.

**Giao diện admin và các lỗi FE trong báo cáo** đã sửa: bật/tắt và tìm dataset, thông tin ngân hàng ở màn rút tiền, nút Cancel, số tiền có dấu thập phân, form sửa user, thông báo lỗi lấy từ server, giữ tab khi tải lại trang, bỏ câu hứa "tự động sau 24H".

## Hành vi thay đổi, nên xem lại

Những con số và quy tắc này do tôi chọn. Muốn khác thì đổi.

| Quy tắc | Giá trị hiện tại |
|---|---|
| Người chưa mua xem trước / tải mẫu dataset trả phí | tối đa 20% số dòng |
| Nạp tiền | số nguyên, 100 đến 10.000.000 |
| Rút tiền | số nguyên từ 100, seller phải có tài khoản ngân hàng |
| Gia hạn escrow | 1 đến 30 ngày |
| Xoá user hoặc dataset đã có giao dịch | bị chặn, dùng khoá hoặc ẩn |
| Mua lại dataset đã sở hữu | bị chặn |
| Seller xem danh sách quản lý dataset | chỉ thấy của mình |
| Build frontend | bỏ qua lỗi lint (81 lỗi quy ước có sẵn), vẫn kiểm tra kiểu |

## Còn lại, chưa sửa

- Đăng xuất không thu hồi token ở server; token sống tới khi hết hạn.
- Đăng nhập không giới hạn số lần thử.
- Trang admin chỉ chặn quyền ở trình duyệt (API vẫn chặn đúng).
- Lịch sử ví ghi dòng "đã chuyển tiền" là 0 đồng (số tiền nằm trong mô tả). Ghi chú của admin khi từ chối rút đè lên ghi chú của seller.
- `pending_balance` gộp chung tiền escrow và tiền chờ rút. Số đúng, nhưng không tách được khi hiển thị.
- Xoá dataset không xoá file trên đĩa.
- Thiếu một số ảnh, gồm mã QR nạp tiền: xem [SETUP.md](../../SETUP.md) mục 9.

## Chưa kiểm tra

Tính năng AI (tìm kiếm, chatbot, chấm hồ sơ CCCD với khoá thật), gửi email đăng ký nhận tin, PayOS.
