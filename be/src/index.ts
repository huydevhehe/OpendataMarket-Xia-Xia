import "./utils/env"; // phải đứng đầu: nạp .env
import express from "express";
import cors from "cors";
import http from "http";
import path from "path";
import { Server } from "socket.io";
import multer from "multer";
import { authenticate } from "./middleware/VerifyToken";
import * as chatService from "./services/chat.service";

// 🧩 Routes
import loginRouter from "./routes/login.route";
import register from "./routes/register.route";
import dataset from "./routes/dataset.route";
import category from "./routes/category.route";
import user from "./routes/user.route";
import tag from "./routes/tag.route";
import transaction from "./routes/transaction.route";
import order from "./routes/order.route";
import review from "./routes/review.route";
import chat from "./routes/chat.route";
import seller from "./routes/seller.routes";
import sellerImageRouter from "./routes/sellerImage.route";
import sellerUploadRouter from "./routes/sellerUpload.route";
import aiSearch from "./routes/aiSearch.route";
import walletRoutes from "./routes/wallet.route";
import depositRoutes from "./routes/deposit.route";
import contactRoutes from "./routes/contact.route";
import adminRoutes from "./routes/admin.route";
import escrowRoutes from "./routes/escrow.route";
import withdrawRoutes from "./routes/withdraw.route";
import cookieParser from "cookie-parser";

import complaintRoute from "./routes/complaint.route";
import { autoReleaseExpiredEscrows } from "./services/escrow.service";

const app = express();
const port = Number(process.env.PORT) || 3001;

// Origin được phép gọi API. Mặc định là localhost:3000/3001; thêm origin khác qua
// biến môi trường CORS_ORIGINS (phân cách bằng dấu phẩy), ví dụ khi cổng 3000 đang bị chiếm.
const allowedOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
  ...(process.env.CORS_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
];

// ✅ Create HTTP server & Socket.IO
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"],
        credentials: true,
    },
});

// ✅ Middleware
app.use(
  cors({
    origin: allowedOrigins,

    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Content-Disposition"], // để FE đọc được tên file khi tải
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  })
);

app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));

app.set("trust proxy", 1);

// ⭐ Attach socket.io vào request trước khi vào routes
app.use((req, res, next) => {
    (req as any).io = io;
    next();
});

// ⚙️ Static file an toàn (CHỈ public ảnh thumbnail, qr-code và seller avatar/CCCD cho admin xem, KHÔNG public trực tiếp folder datasets)
app.use("/upload/thumbnails", express.static(path.join(__dirname, "../public/upload/thumbnails")));
app.use("/upload/seller", sellerImageRouter); // ảnh CCCD: yêu cầu đăng nhập
app.use("/upload/qr-code.png", express.static(path.join(__dirname, "../public/upload/qr-code.png")));

// ✅ Routes
app.use("/", loginRouter);
app.use("/", register);
app.use("/user", user);
app.use("/dataset", dataset);
app.use("/category", category);
app.use("/tag", tag);
app.use("/transaction", transaction);
app.use("/order", order);
app.use("/review", review);
app.use("/chat", chat);
app.use("/seller", seller);
app.use("/ai", aiSearch);
app.use("/wallet", walletRoutes);

app.use("/escrow", escrowRoutes);
app.use("/withdraw", withdrawRoutes);
app.use("/deposit", depositRoutes);
app.use("/contact", contactRoutes);
app.use("/admin", adminRoutes);

app.use("/api/complaints", complaintRoute);
app.use("/seller-upload", sellerUploadRouter);

// Lỗi chung: không trả stack trace ra ngoài
app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(err);
  const status = err instanceof multer.MulterError ? 400 : err.status || 500;
  if (status >= 500) console.error("❌ Lỗi server:", err);
  const message = status >= 500 ? "Lỗi server" : err.message;
  res.status(status).json({ error: message, message });
});

// 🔐 Xác thực Socket.IO: cùng quy tắc với REST (user còn tồn tại, chưa bị khoá, role lấy từ DB)
io.use(async (socket, next) => {
  try {
    const { user, error } = await authenticate(String(socket.handshake.auth?.token || ""));
    if (!user) return next(new Error(error || "Invalid token"));
    socket.data.user = user;
    next();
  } catch {
    next(new Error("Invalid token"));
  }
});

io.on("connection", (socket) => {
  const user = socket.data.user;
  // Mỗi user một room, nên mở nhiều tab vẫn nhận đủ tin
  socket.join(chatService.userRoom(user.user_id));
  if (user.role === "admin") socket.join(chatService.ADMIN_ROOM);

  // Khi có tin nhắn gửi đi
  socket.on("send_message", async (data) => {
    try {
      const current = await authenticate(String(socket.handshake.auth?.token || ""));
      if (!current.user) return socket.disconnect(true);
      const message = await chatService.sendMessage(data?.conversation_id, current.user, data?.content, io);
      // Gửi lại cho người gửi
      io.to(chatService.userRoom(user.user_id)).emit("message_sent", message);
    } catch (err: any) {
      socket.emit("error_message", { message: err.status ? err.message : "Không gửi được tin nhắn" });
    }
  });
});


// ✅ Khởi động server (phải là server.listen chứ không phải app.listen)
server.listen(port, () => {
    console.log(`🚀 Server running at http://localhost:${port}`);
    // Quét tự động giải ngân Escrow khi khởi động và định kỳ mỗi 10 phút
    autoReleaseExpiredEscrows();
    setInterval(() => {
        autoReleaseExpiredEscrows();
    }, 10 * 60 * 1000);
});
