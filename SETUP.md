# Cài đặt OpenDataMarket trên máy mới

Đã thử trên Windows 10, Node.js 22, PostgreSQL 17. Nên dùng Node.js 20 trở lên.

## 1. Mang code sang máy mới

Chọn một trong hai cách.

- **Qua git:** commit và push hết thay đổi trước, rồi `git clone` ở máy mới. File chưa commit sẽ không có trong bản clone.
- **Chép thư mục:** chép cả thư mục dự án, bỏ `node_modules/` và `fe/.next/`.

Git **không** mang theo các thứ sau, cần chép tay nếu muốn giữ:

| Thứ | Ở đâu |
|---|---|
| Cấu hình và khoá bí mật | `be/.env`, `fe/.env.local` (nếu có) |
| File dataset, ảnh đã upload | `be/public/upload/` |
| Dữ liệu trong database | xem mục 5, cách B |

## 2. Cài thư viện

```bash
cd be && npm install && npx prisma generate
cd ../fe && npm install
```

## 3. Tạo database

```sql
CREATE DATABASE opendatamarket_demo;
```

## 4. Tạo file `be/.env`

Chép từ `be/.env.example` rồi sửa:

```
DATABASE_URL="postgresql://<user>:<password>@localhost:5432/opendatamarket_demo?schema=public"
JWT_SECRET="<một chuỗi ngẫu nhiên dài>"
API_PUBLIC_URL="http://localhost:3001"
```

- `DATABASE_URL` và `JWT_SECRET` là bắt buộc. Thiếu thì backend báo lỗi và không khởi động.
- `OPENROUTER_*` chỉ cần khi demo tính năng AI. `PAYOS_*` có thể để trống.
- Chatbot ở frontend cần `OPENROUTER_API_KEY` trong `fe/.env.local`.

## 5. Tạo bảng và nạp dữ liệu

```bash
cd be
npx prisma migrate deploy
```

**Cách A, dữ liệu demo (khuyên dùng):**

```bash
npm run seed
```

`npm run seed` **xoá toàn bộ dữ liệu đang có** rồi nạp lại dữ liệu mẫu.

**Cách B, giữ dữ liệu của máy cũ:** ở máy cũ chạy lệnh dưới (bỏ phần `?schema=public` trong URL), chép file sang, rồi khôi phục vào database trống và chép kèm `be/public/upload/`.

```bash
pg_dump -Fc -f data.dump "<DATABASE_URL máy cũ>"
pg_restore --no-owner -d "<DATABASE_URL máy mới>" data.dump
npx prisma migrate deploy
```

Với cách B thì không cần chạy `migrate deploy` trước khi restore.

## 6. Chạy

```bash
# terminal 1: backend, chạy trước
cd be && npm run dev

# terminal 2: frontend
cd fe && npm run dev
```

Frontend: http://localhost:3000. Backend: http://localhost:3001.

Frontend **phải chạy ở cổng 3000**. Nếu cổng này đang bị chương trình khác giữ, Next.js tự đổi cổng và backend sẽ chặn (CORS). Kiểm tra bằng `netstat -ano | findstr :3000`.

Chạy bản production:

```bash
cd be && npm run build && npm start
cd fe && npm run build && npm start
```

## 7. Tài khoản demo (sau khi seed)

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Admin  | admin@opendatamarket.tw   | Admin@123  |
| Seller | seller1@opendatamarket.tw | Seller@123 |
| Seller | seller2@opendatamarket.tw | Seller@123 |
| Buyer  | buyer1@opendatamarket.tw  | Buyer@123  |
| Buyer  | buyer2@opendatamarket.tw  | Buyer@123  |

## 8. Kiểm tra máy mới có chạy đúng không

Chạy backend trên database **vừa seed**, rồi ở thư mục gốc:

```bash
node docs/admin-test/regression.mjs
```

Kết quả phải là `0 lỗi`. Script có ghi dữ liệu thử, nên chạy xong hãy `npm run seed` lại.

## 9. Ảnh còn thiếu

Các ảnh sau được code gọi tới nhưng chưa từng có trong dự án. Đặt vào `fe/public/`:

- `upload/qr-code.png`: mã QR ở trang nạp tiền. **Thiếu thì người dùng không có mã để chuyển khoản.** `.gitignore` đang bỏ qua mọi thư mục `upload/`, nên file này phải chép tay.
- `logo-ai.png`, `logo-powerbi.png`: logo ở trang chi tiết dataset.
- `upload/thanhhien.jpg`: ảnh ở trang giới thiệu.
