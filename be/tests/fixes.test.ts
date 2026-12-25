// Test hồi quy cho các lỗi tìm được khi test tay. Chạy: npm test
// Test GHI dữ liệu nên chỉ chạy trên database có chữ "test" hoặc "uat" trong tên (biến TEST_DATABASE_URL).
import "./setup";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcrypt";
import prisma from "../src/utils/prisma";
import { createToken } from "../src/utils/jwt";
import * as orderService from "../src/services/Order.service";
import * as escrowService from "../src/services/escrow.service";
import * as withdrawService from "../src/services/withdraw.service";
import * as walletService from "../src/services/wallet.service";
import * as depositService from "../src/services/deposit.service";
import * as datasetService from "../src/services/Dataset.service";
import * as complaintService from "../src/services/complaint.service";
import { SellerVerificationService } from "../src/services/sellerVerification.service";
import { searchByQuery } from "../src/services/aiSearch.service";

const PUBLIC = path.join(__dirname, "../public");
const BASE = `http://localhost:${process.env.PORT}`;
const run = `t${Date.now().toString(36)}`;
let seq = 0;

const makeUser = async (role: "buyer" | "seller" | "admin", balance = 0) => {
  const n = ++seq;
  const user = await prisma.user.create({
    data: {
      email: `${run}-${n}@example.com`,
      password: await bcrypt.hash("Test@123", 4),
      full_name: `${run} ${role} ${n}`,
      role,
      ...(role === "seller" ? { bank_name: "x", bank_user_name: "x", bank_account: `${run}-${n}` } : {}),
      wallet: { create: { balance } },
    },
  });
  if (balance) {
    const wallet = await prisma.wallet.findUniqueOrThrow({ where: { user_id: user.user_id } });
    await prisma.walletTransaction.create({
      data: { wallet_id: wallet.wallet_id, type: "DEPOSIT", status: "COMPLETED", amount: balance },
    });
  }
  return { user_id: user.user_id, role, full_name: user.full_name!, email: user.email! };
};
const tokenOf = (u: { user_id: string; role: string }) => createToken({ user_id: u.user_id, role: u.role } as any);

let categoryId = "";
const makeDataset = async (sellerId: string, extra: Record<string, unknown> = {}) => {
  const name = `${run}-${++seq}.csv`;
  fs.mkdirSync(path.join(PUBLIC, "upload/datasets"), { recursive: true });
  fs.writeFileSync(path.join(PUBLIC, "upload/datasets", name), "a,b\n1,2\n");
  return prisma.dataset.create({
    data: {
      seller_id: sellerId, category_id: categoryId, title: `${run} dataset ${seq}`, price_vnd: 599,
      file_url: `/upload/datasets/${name}`, ...extra,
    },
  });
};

// Cộng sổ ví: khoản thất bại và khoản nạp chưa duyệt không ảnh hưởng số dư
const ledger = async (user: { user_id: string; role: string }) => {
  const { wallet, transactions } = await walletService.getMyWallet(user);
  const sum = transactions
    .filter((t) => t.status === "COMPLETED" || (t.status === "PENDING" && t.type === "WITHDRAW_REQ"))
    .reduce((s, t) => s + t.amount, 0);
  return { sum, balance: wallet.balance, transactions };
};

before(async () => {
  categoryId = (await prisma.category.create({ data: { name: `${run} category` } })).category_id;
  await import("../src/index");
  for (let i = 0; i < 50; i++) {
    if (await fetch(`${BASE}/category`).then(() => true, () => false)) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Backend test không khởi động được");
});

after(async () => {
  const users = { user_id: { in: (await prisma.user.findMany({ where: { email: { startsWith: `${run}-` } } })).map((u) => u.user_id) } };
  const ids = users.user_id.in;
  await prisma.complaint.deleteMany({ where: { buyer_id: { in: ids } } });
  await prisma.escrow.deleteMany({ where: { buyer_id: { in: ids } } });
  await prisma.review.deleteMany({ where: { buyer_id: { in: ids } } });
  await prisma.order.deleteMany({ where: { buyer_id: { in: ids } } });
  await prisma.withdrawRequest.deleteMany({ where: { user_id: { in: ids } } });
  await prisma.sellerVerification.deleteMany({ where: { user_id: { in: ids } } });
  await prisma.dataset.deleteMany({ where: { seller_id: { in: ids } } });
  await prisma.user.deleteMany({ where: users });
  await prisma.category.deleteMany({ where: { name: { startsWith: run } } });
  await (prisma as any).contactMessage?.deleteMany({ where: { email: { startsWith: run } } });
  for (const dir of ["datasets", "thumbnails", "seller"]) {
    const full = path.join(PUBLIC, "upload", dir);
    if (!fs.existsSync(full)) continue;
    for (const f of fs.readdirSync(full)) if (f.includes(run)) fs.unlinkSync(path.join(full, f));
  }
  await prisma.$disconnect();
});

test("#1 tin nhắn liên hệ được lưu và chỉ admin đọc được", async () => {
  const send = (body: unknown) =>
    fetch(`${BASE}/contact`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const res = await send({ name: "Khách", email: `${run}@example.com`, message: "Xin chào" });
  assert.equal(res.status, 201);
  assert.equal((await send({ name: "", email: "sai", message: "" })).status, 400);

  const [admin, buyer] = [await makeUser("admin"), await makeUser("buyer")];
  const list = (u?: any) => fetch(`${BASE}/contact`, { headers: u ? { Authorization: `Bearer ${tokenOf(u)}` } : {} });
  assert.equal((await list()).status, 401);
  assert.equal((await list(buyer)).status, 403);
  const rows = (await (await list(admin)).json()) as any[];
  assert.ok(rows.some((r) => r.email === `${run}@example.com` && r.message === "Xin chào"));
});

test("#5 hai người nạp cùng số tiền có mã chuyển khoản khác nhau, admin thấy mã đó", async () => {
  const [a, b] = [await makeUser("buyer"), await makeUser("buyer")];
  const codeA = ((await walletService.getMyWallet(a)) as any).transfer_code;
  const codeB = ((await walletService.getMyWallet(b)) as any).transfer_code;
  assert.ok(codeA && codeB);
  assert.notEqual(codeA, codeB);
  await depositService.createDepositRequest(a.user_id, 1000);
  const pending = (await depositService.getPendingDeposits()) as any[];
  assert.equal(pending.find((p) => p.wallet.user.user_id === a.user_id)?.transfer_code, codeA);
});

test("#6 token trong địa chỉ tải không còn tác dụng, header Authorization thì có", async () => {
  const [seller, buyer] = [await makeUser("seller"), await makeUser("buyer", 1000)];
  const ds = await makeDataset(seller.user_id);
  await orderService.create({ dataset_id: ds.dataset_id }, buyer.user_id);
  const url = `${BASE}/dataset/${ds.dataset_id}/download`;
  assert.equal((await fetch(`${url}?token=${tokenOf(buyer)}`)).status, 401);
  const ok = await fetch(url, { headers: { Authorization: `Bearer ${tokenOf(buyer)}`, Origin: "http://localhost:3000" } });
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), "a,b\n1,2\n");
  assert.match(ok.headers.get("access-control-expose-headers") || "", /content-disposition/i);
});

test("#8 khiếu nại gửi hai lần cùng lúc: lần sau báo đúng là đã có khiếu nại", async () => {
  const [seller, buyer] = [await makeUser("seller"), await makeUser("buyer", 1000)];
  const order = await orderService.create({ dataset_id: (await makeDataset(seller.user_id)).dataset_id }, buyer.user_id);
  const body = { order_id: order.order_id, reason: "r", phone: "0912345678" };
  const results = await Promise.allSettled(Array.from({ length: 8 }, () => 0).map(() => complaintService.createComplaint(buyer.user_id, body)));
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  for (const r of results) if (r.status === "rejected") assert.match(r.reason.message, /đã có khiếu nại/);
});

test("#10 dataset trả về số lượt mua thật", async () => {
  const [seller, buyer] = [await makeUser("seller"), await makeUser("buyer", 1000)];
  const ds = await makeDataset(seller.user_id);
  assert.equal(((await datasetService.getById(ds.dataset_id)) as any)._count?.orders, 0);
  await orderService.create({ dataset_id: ds.dataset_id }, buyer.user_id);
  assert.equal(((await datasetService.getById(ds.dataset_id)) as any)._count?.orders, 1);
});

test("#14 seller thấy tên người mua trong đơn, không thấy mật khẩu", async () => {
  const [seller, buyer] = [await makeUser("seller"), await makeUser("buyer", 1000)];
  await orderService.create({ dataset_id: (await makeDataset(seller.user_id)).dataset_id }, buyer.user_id);
  const [order] = (await orderService.getAll(seller)) as any[];
  assert.deepEqual(order.buyer, { full_name: buyer.full_name });
});

test("#15 sổ ví seller luôn khớp số dư khi hoàn tiền, giải ngân, rút", async () => {
  const [seller, buyer, admin] = [await makeUser("seller", 500), await makeUser("buyer", 5000), await makeUser("admin")];
  const buy = async () =>
    (await prisma.escrow.findUniqueOrThrow({
      where: { order_id: (await orderService.create({ dataset_id: (await makeDataset(seller.user_id)).dataset_id }, buyer.user_id)).order_id },
    })).escrow_id;
  const check = async (step: string, expected: number) => {
    const { sum, balance } = await ledger(seller);
    assert.equal(balance, expected, `${step}: số dư`);
    assert.equal(sum, balance, `${step}: cộng sổ phải bằng số dư`);
  };
  await escrowService.adminRefundEscrow(await buy());
  await check("hoàn tiền", 500);
  await escrowService.adminReleaseEscrow(await buy());
  await check("giải ngân", 1099);

  const w1 = await withdrawService.createWithdrawRequest(seller, 200);
  await check("tạo yêu cầu rút", 899);
  const statusOf = async (id: string) =>
    (await ledger(seller)).transactions.find((t) => t.type === "WITHDRAW_REQ" && t.bank_reference === id)?.status;
  assert.equal(await statusOf(w1.withdraw_id), "PENDING");
  await withdrawService.adminRejectWithdraw(w1.withdraw_id, admin.user_id, "sai số tài khoản");
  await check("từ chối rút", 1099);
  assert.equal(await statusOf(w1.withdraw_id), "FAILED");

  const w2 = await withdrawService.createWithdrawRequest(seller, 300);
  await withdrawService.adminApproveWithdraw(w2.withdraw_id, admin.user_id);
  await check("duyệt rút", 799);
  assert.equal(await statusOf(w2.withdraw_id), "COMPLETED");
  assert.equal((await ledger(buyer)).sum, (await ledger(buyer)).balance);
});

test("#15 đơn rút tạo từ bản cũ vẫn từ chối được và sổ vẫn khớp", async () => {
  const [seller, admin] = [await makeUser("seller", 500), await makeUser("admin")];
  const wallet = await prisma.wallet.update({
    where: { user_id: seller.user_id }, data: { balance: 300, pending_balance: 200 },
  });
  await prisma.walletTransaction.create({
    data: { wallet_id: wallet.wallet_id, type: "WITHDRAW_REQ", status: "COMPLETED", amount: -200 },
  });
  const old = await prisma.withdrawRequest.create({ data: { user_id: seller.user_id, amount: 200 } });
  await withdrawService.adminRejectWithdraw(old.withdraw_id, admin.user_id);
  const { sum, balance } = await ledger(seller);
  assert.equal(balance, 500);
  assert.equal(sum, 500);
});

test("#20 xoá dataset thì xoá cả file dữ liệu và ảnh bìa", async () => {
  const seller = await makeUser("seller");
  const thumb = `/upload/thumbnails/${run}-thumb.png`;
  fs.mkdirSync(path.dirname(PUBLIC + thumb), { recursive: true });
  fs.writeFileSync(PUBLIC + thumb, "x");
  const ds = await makeDataset(seller.user_id, { thumbnail_url: thumb });
  await datasetService.remove(ds.dataset_id, seller);
  assert.equal(fs.existsSync(PUBLIC + ds.file_url), false);
  assert.equal(fs.existsSync(PUBLIC + thumb), false);
});

test("#20 file còn dataset khác dùng thì không xoá; đổi file thì xoá file cũ", async () => {
  const seller = await makeUser("seller");
  const a = await makeDataset(seller.user_id);
  const b = await makeDataset(seller.user_id, { file_url: a.file_url });
  await datasetService.remove(b.dataset_id, seller);
  assert.equal(fs.existsSync(PUBLIC + a.file_url), true);

  const next = `/upload/datasets/${run}-new.csv`;
  fs.writeFileSync(PUBLIC + next, "c\n1\n");
  await datasetService.update(a.dataset_id, seller, {}, { file_url: next });
  assert.equal(fs.existsSync(PUBLIC + a.file_url), false);
  assert.equal(fs.existsSync(PUBLIC + next), true);
});

test("#20 từ chối người bán thì xoá ảnh giấy tờ, duyệt thì giữ", async () => {
  const dir = path.join(PUBLIC, "upload/seller");
  fs.mkdirSync(dir, { recursive: true });
  const apply = async (tag: string) => {
    const user = await makeUser("buyer");
    const urls = ["front", "back"].map((side) => {
      fs.writeFileSync(path.join(dir, `${run}-${tag}-${side}.png`), "x");
      return `http://localhost:3001/upload/seller/${run}-${tag}-${side}.png`;
    });
    return prisma.sellerVerification.create({
      data: {
        user_id: user.user_id, full_name: "x", id_number: "A123456789", bank_name: "x", bank_user_name: "x",
        bank_account: `${run}-${tag}`, front_image_url: urls[0], back_image_url: urls[1],
      },
    });
  };
  const exists = (tag: string) => ["front", "back"].map((s) => fs.existsSync(path.join(dir, `${run}-${tag}-${s}.png`)));
  await SellerVerificationService.updateStatus({ id: (await apply("no")).id, status: "REJECTED", admin_note: "mờ" });
  assert.deepEqual(exists("no"), [false, false]);
  await SellerVerificationService.updateStatus({ id: (await apply("yes")).id, status: "APPROVED" });
  assert.deepEqual(exists("yes"), [true, true]);
});

test("#22 tài khoản bị khoá nhận mã ACCOUNT_LOCKED", async () => {
  const buyer = await makeUser("buyer");
  await prisma.user.update({ where: { user_id: buyer.user_id }, data: { is_active: false } });
  const res = await fetch(`${BASE}/wallet/me`, { headers: { Authorization: `Bearer ${tokenOf(buyer)}` } });
  assert.equal(res.status, 403);
  assert.equal(((await res.json()) as any).code, "ACCOUNT_LOCKED");
});

test("#23 số liệu tổng quan chỉ admin xem được và khớp DB", async () => {
  const [admin, buyer] = [await makeUser("admin"), await makeUser("buyer")];
  const get = (u: any) => fetch(`${BASE}/admin/overview`, { headers: { Authorization: `Bearer ${tokenOf(u)}` } });
  assert.equal((await get(buyer)).status, 403);
  const data = (await (await get(admin)).json()) as any;
  assert.equal(data.users, await prisma.user.count());
  assert.equal(data.active_datasets, await prisma.dataset.count({ where: { is_active: true } }));
});

test("#24 tìm kiếm khi thiếu khoá AI: lọc đúng chủ đề, không có thì nói không có", async () => {
  const seller = await makeUser("seller");
  const travel = await makeDataset(seller.user_id, { title: `${run} 熱門觀光景點`, description: "旅遊資料", price_vnd: 299 });
  const coffee = await makeDataset(seller.user_id, { title: `${run} 咖啡店分布`, description: "飲料店資料", price_vnd: 150 });
  const pricey = await makeDataset(seller.user_id, { title: `${run} 旅遊飯店`, description: "旅遊", price_vnd: 900 });
  for (const q of ["500元以下旅遊資料", "我想找台灣旅遊的資料集，500元以下", "dữ liệu du lịch dưới 500"]) {
    const ids = (await searchByQuery(q)).datasets.map((d: any) => d.dataset_id);
    assert.ok(ids.includes(travel.dataset_id), `${q}: phải có dataset du lịch`);
    assert.ok(!ids.includes(coffee.dataset_id), `${q}: không được có quán cà phê`);
    assert.ok(!ids.includes(pricey.dataset_id), `${q}: không được vượt giá`);
  }
  const none = await searchByQuery("量子物理實驗");
  assert.equal(none.datasets.length, 0);
  assert.doesNotMatch(none.reply, /已為您找到/);
  assert.match(none.reply, /[\u4e00-\u9fff]/, "hỏi tiếng Trung phải trả lời tiếng Trung");
});
