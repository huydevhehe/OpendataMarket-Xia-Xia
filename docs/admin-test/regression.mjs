// Kiểm thử hồi quy cho các lỗi đã sửa. Script GHI DỮ LIỆU: chỉ chạy trên database vừa seed, dùng để thử.
//   npm run seed && npm run dev      (trong thư mục be)
//   node docs/admin-test/regression.mjs
import { createRequire } from "node:module";

const require = createRequire(new URL("../../be/package.json", import.meta.url));
const { io } = require("socket.io-client");

const BASE = process.env.BASE_URL || "http://localhost:3001";
let passed = 0;
const failures = [];

function check(name, ok, detail = "") {
  if (ok) passed++;
  else failures.push(`${name}${detail ? ` -> ${detail}` : ""}`);
}

async function call(method, path, { token, body, form, cookie, raw } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = `accessToken=${cookie}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: form ?? (body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body)),
  });
  const text = await res.text();
  let data = text;
  if (!raw) {
    try {
      data = JSON.parse(text);
    } catch {}
  }
  return { status: res.status, data, text };
}

const expect = async (name, status, method, path, options) => {
  const res = await call(method, path, options);
  const wanted = [].concat(status);
  check(name, wanted.includes(res.status), `HTTP ${res.status} (cần ${wanted.join("/")}) ${res.text.slice(0, 160)}`);
  return res;
};

const login = async (email, password) => (await call("POST", "/login", { body: { email, password } })).data.token;
const balanceOf = async (token) => {
  const { wallet } = (await call("GET", "/wallet/me", { token })).data;
  return { balance: wallet.balance, pending: wallet.pending_balance };
};
const run = Date.now().toString(36);

// ---------- Đăng nhập ----------
const admin = await login("admin@opendatamarket.tw", "Admin@123");
const seller1 = await login("seller1@opendatamarket.tw", "Seller@123");
const seller2 = await login("seller2@opendatamarket.tw", "Seller@123");
const buyer1 = await login("buyer1@opendatamarket.tw", "Buyer@123");
const buyer2 = await login("buyer2@opendatamarket.tw", "Buyer@123");
if (!admin || !seller1 || !buyer1) throw new Error("Không đăng nhập được: database chưa seed hoặc backend chưa chạy");
const me = async (token) => (await call("GET", "/user/me", { token })).data.data;
const [adminUser, seller1User, buyer1User, buyer2User] = await Promise.all([admin, seller1, buyer1, buyer2].map(me));

// ---------- Phân quyền & dữ liệu đầu vào ----------
const reg = await expect("Đăng ký công khai", [200, 201], "POST", "/register", {
  body: { email: `qa_${run}@x.tw`, password: "Secret123", full_name: "QA", role: "admin" },
});
const qaToken = reg.data.token;
const qaUser = await me(qaToken);
check("Đăng ký không tự chọn được role", qaUser.role === "buyer", qaUser.role);
await expect("Tạo user cần admin (khách)", 401, "POST", "/user", { body: { email: "a@b.c", password: "123456" } });
await expect("Tạo user cần admin (buyer)", 403, "POST", "/user", { token: buyer1, body: { email: "a@b.c" } });
await expect("Admin không tự khoá mình", [400, 403, 409], "PUT", `/user/${adminUser.user_id}`, {
  token: admin,
  body: { is_active: false },
});
await expect("Xoá user có lịch sử bị chặn", 409, "DELETE", `/user/${buyer1User.user_id}`, { token: admin });
await expect("Khoá user", 200, "PUT", `/user/${qaUser.user_id}`, { token: admin, body: { is_active: false } });
await expect("Token cũ của user bị khoá mất hiệu lực", [401, 403], "GET", "/user/me", { token: qaToken });
await expect("User bị khoá không đăng nhập được", 403, "POST", "/login", {
  body: { email: `qa_${run}@x.tw`, password: "Secret123" },
});
const badJson = await expect("JSON hỏng trả 400", 400, "POST", "/login", { body: "{oops" });
check("Không lộ stack trace", !badJson.text.includes("node_modules"), badJson.text.slice(0, 100));

// ---------- Danh mục & tag ----------
const category = (await call("GET", "/category")).data;
const categories = Array.isArray(category) ? category : category.data;
await expect("Danh mục trùng tên", 409, "POST", "/category", { token: admin, body: { name: categories[0].name } });
await expect("Danh mục rỗng", 400, "POST", "/category", { token: admin, body: { name: "  " } });
await expect("Xoá danh mục đang dùng", 409, "DELETE", `/category/${categories[0].category_id}`, { token: admin });

// ---------- Dataset ----------
const active = (await call("GET", "/dataset/active")).data;
const paid = active.find((d) => d.price_vnd === 599);
const free = active.find((d) => d.price_vnd === 0);
const mine = (await call("GET", "/dataset", { token: seller2 })).data;
check("Seller chỉ thấy dataset của mình", mine.every((d) => d.seller_id !== seller1User.user_id));
const detail = await call("GET", `/dataset/${paid.dataset_id}`);
check("Không lộ tài khoản ngân hàng seller", !detail.text.includes("bank_account"));
await expect("Seller khác không sửa được tag", 403, "POST", "/tag", {
  token: seller2,
  body: { dataset_id: paid.dataset_id, name: "hack" },
});

const datasetForm = (fields, withFile = true) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  if (withFile) {
    const rows = Array.from({ length: 40 }, (_, i) => `${i},row${i}`).join("\n");
    form.append("file_url", new Blob([`id,name\n${rows}\n`], { type: "text/csv" }), "qa.csv");
  }
  return form;
};
const base = { title: `QA ${run}`, category_id: categories[0].category_id, price_vnd: "100" };
await expect("Giá chữ bị từ chối", 400, "POST", "/dataset", { token: seller1, form: datasetForm({ ...base, price_vnd: "abc" }) });
await expect("Giá âm bị từ chối", 400, "POST", "/dataset", { token: seller1, form: datasetForm({ ...base, price_vnd: "-5" }) });
await expect("Thiếu file bị từ chối", 400, "POST", "/dataset", { token: seller1, form: datasetForm(base, false) });
const created = await expect("Seller tạo dataset", 201, "POST", "/dataset", {
  token: seller1,
  form: datasetForm({ ...base, seller_id: buyer1User.user_id }),
});
const qaDataset = created.data.data;
check("Không gán được seller_id từ client", qaDataset.seller_id === seller1User.user_id);
check("Dataset mới mặc định hiển thị", qaDataset.is_active === true);

const preview = await call("GET", `/dataset/${qaDataset.dataset_id}/preview?limit=1000`);
check("Người chưa mua chỉ xem một phần", preview.data.data.rows.length <= 8, `${preview.data.data.rows.length} dòng`);
const ownerPreview = await call("GET", `/dataset/${qaDataset.dataset_id}/preview?limit=100`, { token: seller1 });
check("Chủ dataset xem đủ", ownerPreview.data.data.rows.length === 40, `${ownerPreview.data.data.rows.length} dòng`);
const samples = await Promise.all(
  [1, 2, 3, 4, 5].map(() => call("GET", `/dataset/${qaDataset.dataset_id}/sample`, { raw: true })),
);
check(
  "Tải mẫu đồng thời ổn định và không đủ file",
  samples.every((s) => s.status === 200 && s.text === samples[0].text && s.text.trim().split("\n").length <= 9),
  samples.map((s) => `${s.status}:${s.text.trim().split("\n").length}`).join(","),
);
await expect("Ẩn dataset", 200, "PUT", `/dataset/${qaDataset.dataset_id}`, { token: admin, body: { is_active: false } });
for (const path of ["", "/preview", "/sample"]) {
  await expect(`Dataset ẩn không lộ cho khách ${path || "/chi tiết"}`, 404, "GET", `/dataset/${qaDataset.dataset_id}${path}`);
}
await expect("Chủ vẫn xem được dataset ẩn", 200, "GET", `/dataset/${qaDataset.dataset_id}`, { token: seller1 });
await expect("Xoá dataset chưa ai mua", 200, "DELETE", `/dataset/${qaDataset.dataset_id}`, { token: seller1 });
await expect("Xoá dataset đã có đơn", 409, "DELETE", `/dataset/${free.dataset_id}`, { token: admin });

// ---------- Nạp tiền ----------
for (const amount of [-1000, 0, 1.5, "abc", 1e12]) {
  await expect(`Nạp ${amount} bị từ chối`, 400, "POST", "/deposit/request", { token: buyer2, body: { amount } });
}
let before = await balanceOf(buyer2);
await call("POST", "/deposit/request", { token: buyer2, body: { amount: 5000 } });
const pendingDeposit = (await call("GET", "/deposit/admin/pending", { token: admin })).data.find((t) => t.amount === 5000);
const approvals = await Promise.all(
  Array.from({ length: 5 }, () => call("POST", `/deposit/admin/approve/${pendingDeposit.wallet_tx_id}`, { token: admin })),
);
check("Duyệt nạp đồng thời chỉ 1 lần thành công", approvals.filter((r) => r.status === 200).length === 1);
check("Số dư chỉ cộng 1 lần", (await balanceOf(buyer2)).balance === before.balance + 5000);
await expect("Từ chối phiếu đã duyệt", [400, 409], "POST", `/deposit/admin/reject/${pendingDeposit.wallet_tx_id}`, { token: admin });

// ---------- Điều chỉnh ví ----------
await expect("Trừ quá số dư", [400, 409], "POST", "/wallet/admin/adjust", {
  token: admin,
  body: { user_id: buyer2User.user_id, amountDelta: -999999999 },
});
await expect("Cộng tiền số lẻ", 400, "POST", "/wallet/admin/adjust", {
  token: admin,
  body: { user_id: buyer2User.user_id, amountDelta: 0.5 },
});

// ---------- Mua hàng ----------
before = await balanceOf(buyer2);
const sellerBefore = await balanceOf(seller1);
const buys = await Promise.all(
  Array.from({ length: 5 }, () =>
    call("POST", "/order", { token: buyer2, body: { dataset_id: paid.dataset_id, payment_method: "VND" } }),
  ),
);
check(
  "Bấm mua 5 lần chỉ tạo 1 đơn",
  buys.filter((r) => r.status < 300).length === 1,
  buys.map((r) => r.status).join(","),
);
check("Chỉ trừ tiền 1 lần", (await balanceOf(buyer2)).balance === before.balance - 599);
check("Tiền vào pending của seller", (await balanceOf(seller1)).pending === sellerBefore.pending + 599);
await expect("Người mua tải được file", 200, "GET", `/dataset/${paid.dataset_id}/download`, { token: buyer2, raw: true });
await expect("Người chưa mua không tải được", 403, "GET", `/dataset/${paid.dataset_id}/download`, { token: buyer1 });

// ---------- Khiếu nại & escrow ----------
const orders = (await call("GET", "/order", { token: buyer2 })).data;
const order = orders.find((o) => o.dataset_id === paid.dataset_id);
await expect("Khiếu nại đơn người khác", 404, "POST", "/api/complaints", {
  token: buyer1,
  body: { order_id: order.order_id, reason: "x", phone: "0912345678" },
});
const complaint = await expect("Khiếu nại đơn của mình", [200, 201], "POST", "/api/complaints", {
  token: buyer2,
  body: { order_id: order.order_id, reason: "Dữ liệu sai", phone: "0912345678" },
});
const complaintId = complaint.data.id ?? complaint.data.data?.id ?? complaint.data.complaint?.id;
await expect("Khiếu nại lần hai", 409, "POST", "/api/complaints", {
  token: buyer2,
  body: { order_id: order.order_id, reason: "x", phone: "0912345678" },
});
const escrow = (await call("GET", "/escrow/admin", { token: admin })).data.find((e) => e.order_id === order.order_id);
check("Escrow chuyển sang DISPUTED", escrow?.status === "DISPUTED", escrow?.status);
for (const extraDays of [-5, 0, 1.5, 1000]) {
  await expect(`Gia hạn ${extraDays} ngày bị từ chối`, 400, "POST", `/escrow/${escrow.escrow_id}/extend`, {
    token: admin,
    body: { extraDays },
  });
}
before = await balanceOf(buyer2);
const resolutions = await Promise.all([
  call("PATCH", `/api/complaints/${complaintId}/admin/refund`, { token: admin }),
  call("PATCH", `/api/complaints/${complaintId}/admin/refund`, { token: admin }),
  call("POST", `/escrow/${escrow.escrow_id}/release`, { token: admin, body: {} }),
  call("POST", `/escrow/${escrow.escrow_id}/refund`, { token: admin, body: {} }),
]);
check(
  "Hoàn/giải ngân đồng thời chỉ 1 thành công",
  resolutions.filter((r) => r.status < 300).length === 1,
  resolutions.map((r) => r.status).join(","),
);
const after = await balanceOf(buyer2);
const sellerAfter = await balanceOf(seller1);
const refunded = after.balance === before.balance + 599 && sellerAfter.balance === sellerBefore.balance;
const released = after.balance === before.balance && sellerAfter.balance === sellerBefore.balance + 599;
check("Tiền chỉ đi đúng một hướng", (refunded || released) && sellerAfter.pending === sellerBefore.pending);
if (refunded) {
  await expect("Đơn đã hoàn tiền không tải được", 403, "GET", `/dataset/${paid.dataset_id}/download`, { token: buyer2 });
}

// ---------- Rút tiền ----------
for (const amount of [-100, 50, 100.5, 1e9]) {
  await expect(`Rút ${amount} bị từ chối`, [400, 409], "POST", "/withdraw", { token: seller1, body: { amount } });
}
const seller1Balance = (await balanceOf(seller1)).balance;
const withdraws = await Promise.all(
  Array.from({ length: 5 }, () => call("POST", "/withdraw", { token: seller1, body: { amount: seller1Balance } })),
);
check("Rút đồng thời không âm ví", withdraws.filter((r) => r.status < 300).length === 1);
check("Số dư còn đúng 0", (await balanceOf(seller1)).balance === 0);
const request = (await call("GET", "/withdraw/admin", { token: admin })).data.find((w) => w.status === "PENDING");
check("Admin thấy tài khoản nhận tiền", !!request?.user?.bank_account);
const decisions = await Promise.all([
  call("POST", "/withdraw/admin/reject", { token: admin, body: { withdraw_id: request.withdraw_id } }),
  call("POST", "/withdraw/admin/reject", { token: admin, body: { withdraw_id: request.withdraw_id } }),
  call("POST", "/withdraw/admin/approve", { token: admin, body: { withdraw_id: request.withdraw_id } }),
]);
check("Xử lý phiếu rút đúng 1 lần", decisions.filter((r) => r.status < 300).length === 1, decisions.map((r) => r.status).join(","));
check("Không hoàn tiền rút 2 lần", [0, seller1Balance].includes((await balanceOf(seller1)).balance));

// ---------- Đơn hàng & giao dịch ----------
await expect("Seller khác không xem được đơn", 403, "GET", `/order/${order.order_id}`, { token: seller2 });
await expect("Buyer không tạo được transaction", 403, "POST", "/transaction", { token: buyer1, body: {} });

// ---------- Đánh giá ----------
const ownReviews = await expect("Seller xem được đánh giá của mình", 200, "GET", "/review", { token: seller2 });
check("Có đánh giá mẫu", ownReviews.data.length === 1 && !!ownReviews.data[0].dataset?.title, ownReviews.text.slice(0, 100));
check("Không thấy đánh giá của seller khác", (await call("GET", "/review", { token: seller1 })).data.length === 0);
await expect("Buyer không xem danh sách này", 403, "GET", "/review", { token: buyer1 });
await expect("Rating ngoài 1-5 bị từ chối", 400, "POST", "/review", {
  token: buyer1,
  body: { dataset_id: free.dataset_id, rating: 9 },
});

// ---------- Đăng ký seller ----------
const applicantEmail = `seller_${run}@x.tw`;
const applicant = (await call("POST", "/register", { body: { email: applicantEmail, password: "Secret123", full_name: "Applicant" } }))
  .data.token;
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const images = (content) => {
  const form = new FormData();
  form.append("front_image", new Blob([content], { type: "image/png" }), "a.png");
  form.append("back_image", new Blob([content], { type: "image/png" }), "b.png");
  return form;
};
await expect("Upload CCCD cần đăng nhập", 401, "POST", "/seller-upload/images", { form: images(PNG) });
await expect("File giả ảnh bị từ chối", 400, "POST", "/seller-upload/images", { token: applicant, form: images("<script>") });
const upload = (await expect("Upload ảnh thật", 200, "POST", "/seller-upload/images", { token: applicant, form: images(PNG) })).data;
const imagePath = new URL(upload.front_image_url).pathname;
await expect("Ảnh CCCD không công khai", 401, "GET", imagePath);
await expect("Người khác không xem được ảnh", 404, "GET", imagePath, { token: buyer1 });
const application = {
  full_name: "Applicant",
  id_number: "A123456789",
  bank_name: "台灣銀行",
  bank_user_name: "Applicant",
  bank_account: "123456789012",
  front_image_url: upload.front_image_url,
  back_image_url: upload.back_image_url,
};
await expect("URL ảnh lạ bị từ chối", 400, "POST", "/seller/verification", {
  token: applicant,
  body: { ...application, front_image_url: "http://localhost:3001/upload/seller/../../../.env" },
});
const thief = (await call("POST", "/register", { body: { email: `thief_${run}@x.tw`, password: "Secret123" } })).data.token;
await expect("Không dùng được ảnh CCCD của người khác", 400, "POST", "/seller/verification", { token: thief, body: application });
const verification = (await expect("Gửi hồ sơ seller", 201, "POST", "/seller/verification", { token: applicant, body: application })).data;
await expect("Chủ hồ sơ xem được ảnh", 200, "GET", imagePath, { token: applicant, raw: true });
await expect("Admin xem ảnh qua cookie", 200, "GET", imagePath, { cookie: admin, raw: true });
await expect("Hồ sơ chờ duyệt trùng", 409, "POST", "/seller/verification", { token: applicant, body: application });
await expect("Duyệt hồ sơ", 200, "PATCH", `/seller/verification/${verification.id}/approve`, { token: admin });
await expect("Không từ chối được hồ sơ đã duyệt", 409, "PATCH", `/seller/verification/${verification.id}/reject`, {
  token: admin,
  body: { admin_note: "x" },
});
const promoted = await me(applicant);
check("User thành seller, có sẵn tài khoản ngân hàng", promoted.role === "seller" && !!promoted.bank_account, promoted.role);

// ---------- Chat ----------
const convo = (await call("POST", "/chat/conversations", { token: buyer1, body: { seller_id: seller1User.user_id } })).data.data;
const history = await expect("Đọc chat của mình", 200, "GET", `/chat/conversations/${convo.id}/messages`, { token: buyer1 });
check("Chat không trả hash mật khẩu", !/"password"/.test(history.text));
await expect("Người ngoài không đọc được chat", 403, "GET", `/chat/conversations/${convo.id}/messages`, { token: buyer2 });
await expect("Người ngoài không gửi được tin", 403, "POST", "/chat/messages", {
  token: buyer2,
  body: { conversation_id: convo.id, content: "hi" },
});
await expect("Admin tham gia chat", 200, "PATCH", `/chat/${convo.id}/admin/join`, { token: admin });

const connect = (token) =>
  new Promise((resolve, reject) => {
    const socket = io(BASE, { auth: { token }, transports: ["websocket"] });
    socket.on("connect", () => resolve(socket));
    socket.on("connect_error", reject);
  });
const next = (socket, event) =>
  new Promise((resolve) => {
    socket.once(event, resolve);
    setTimeout(() => resolve(null), 2000);
  });
const [buyerSocket, sellerSocket, strangerSocket] = await Promise.all([connect(buyer1), connect(seller1), connect(buyer2)]);
const received = next(sellerSocket, "receive_message");
const echoed = next(buyerSocket, "message_sent");
buyerSocket.emit("send_message", { conversation_id: convo.id, content: "xin chào" });
check("Seller nhận tin realtime", (await received)?.content === "xin chào");
check("Người gửi nhận message_sent", (await echoed)?.content === "xin chào");
const refused = next(strangerSocket, "error_message");
strangerSocket.emit("send_message", { conversation_id: convo.id, content: "chen ngang" });
check("Socket chặn người ngoài", !!(await refused));
const stillAlive = next(strangerSocket, "error_message");
strangerSocket.emit("send_message", null);
check("Dữ liệu rỗng không làm sập server", !!(await stillAlive));
for (const socket of [buyerSocket, sellerSocket, strangerSocket]) socket.close();
await expect("Server còn sống", 200, "GET", "/dataset/active");

console.log(`\n${passed} đạt, ${failures.length} lỗi`);
for (const failure of failures) console.log("  ✗ " + failure);
process.exit(failures.length ? 1 : 0);
