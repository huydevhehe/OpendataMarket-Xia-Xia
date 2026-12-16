import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

const SEED_ASSETS_DIR = path.join(__dirname, "seed-assets");
const UPLOAD_DATASETS_DIR = path.join(__dirname, "../public/upload/datasets");

function copySeedFile(fileName: string): { file_url: string; file_size_mb: string } {
  const srcPath = path.join(SEED_ASSETS_DIR, fileName);
  const destName = `seed-${fileName}`;
  const destPath = path.join(UPLOAD_DATASETS_DIR, destName);
  fs.mkdirSync(UPLOAD_DATASETS_DIR, { recursive: true });
  fs.copyFileSync(srcPath, destPath);
  const sizeMb = (fs.statSync(destPath).size / (1024 * 1024)).toFixed(3);
  return { file_url: `/upload/datasets/${destName}`, file_size_mb: sizeMb };
}

async function main() {
  console.log("Dọn dữ liệu demo cũ (nếu có)...");
  await prisma.review.deleteMany({});
  await prisma.tag.deleteMany({});
  await prisma.complaint.deleteMany({});
  await prisma.escrow.deleteMany({});
  await prisma.walletDeposit.deleteMany({});
  await prisma.withdrawRequest.deleteMany({});
  await prisma.walletTransaction.deleteMany({});
  await prisma.wallet.deleteMany({});
  await prisma.message.deleteMany({});
  await prisma.conversation.deleteMany({});
  await prisma.sellerVerification.deleteMany({});
  await prisma.transaction.deleteMany({});
  await prisma.order.deleteMany({});
  await prisma.dataset.deleteMany({});
  await prisma.category.deleteMany({});
  await prisma.user.deleteMany({});

  console.log("Tạo tài khoản mẫu...");
  const passwordHash = (plain: string) => bcrypt.hash(plain, 10);

  const admin = await prisma.user.create({
    data: {
      email: "admin@opendatamarket.tw",
      password: await passwordHash("Admin@123"),
      full_name: "系統管理員",
      role: "admin",
    },
  });

  const seller1 = await prisma.user.create({
    data: {
      email: "seller1@opendatamarket.tw",
      password: await passwordHash("Seller@123"),
      full_name: "陳大文",
      role: "seller",
      bank_name: "台灣銀行",
      bank_user_name: "陳大文",
      bank_account: "000111222333",
    },
  });

  const seller2 = await prisma.user.create({
    data: {
      email: "seller2@opendatamarket.tw",
      password: await passwordHash("Seller@123"),
      full_name: "林美玲",
      role: "seller",
      bank_name: "中國信託",
      bank_user_name: "林美玲",
      bank_account: "000444555666",
    },
  });

  const buyer1 = await prisma.user.create({
    data: {
      email: "buyer1@opendatamarket.tw",
      password: await passwordHash("Buyer@123"),
      full_name: "王小明",
      role: "buyer",
    },
  });

  const buyer2 = await prisma.user.create({
    data: {
      email: "buyer2@opendatamarket.tw",
      password: await passwordHash("Buyer@123"),
      full_name: "張雅婷",
      role: "buyer",
    },
  });

  console.log("Nạp ví mẫu...");
  for (const [user, amount] of [
    [buyer1, 2000],
    [buyer2, 1000],
    [seller1, 500],
  ] as const) {
    const wallet = await prisma.wallet.create({
      data: { user_id: user.user_id, balance: amount },
    });
    await prisma.walletTransaction.create({
      data: {
        wallet_id: wallet.wallet_id,
        type: "DEPOSIT",
        status: "COMPLETED",
        amount,
        description: "Nạp tiền demo cho buổi trình chiếu",
      },
    });
  }

  console.log("Tạo danh mục...");
  const [catTourism, catSociety, catRetail, catWeather] = await Promise.all([
    prisma.category.create({ data: { name: "旅遊景點", description: "台灣旅遊與觀光相關資料" } }),
    prisma.category.create({ data: { name: "人口與社會", description: "台灣人口與社會統計資料" } }),
    prisma.category.create({ data: { name: "零售與商業", description: "台灣零售與商業分布資料" } }),
    prisma.category.create({ data: { name: "氣象與氣候", description: "台灣氣象觀測資料" } }),
  ]);

  console.log("Tạo dataset mẫu...");
  const tourismFile = copySeedFile("taiwan_tourist_attractions.csv");
  const populationFile = copySeedFile("taiwan_population_2025.csv");
  const retailFile = copySeedFile("taiwan_convenience_stores.csv");
  const weatherFile = copySeedFile("taiwan_weather_observation.csv");

  const dsTourism = await prisma.dataset.create({
    data: {
      seller_id: seller1.user_id,
      category_id: catTourism.category_id,
      title: "台灣熱門觀光景點資料集 (2025)",
      description: "收錄台灣各縣市熱門觀光景點、類型、年均遊客數與評分，適合觀光產業分析與行銷企劃使用。",
      price_vnd: 299,
      file_format: "CSV",
      ...tourismFile,
      tags: { create: [{ name: "觀光" }, { name: "Taiwan" }, { name: "Tourism" }] },
    },
  });

  const dsPopulation = await prisma.dataset.create({
    data: {
      seller_id: seller2.user_id,
      category_id: catSociety.category_id,
      title: "台灣人口統計資料集 (2025)",
      description: "台灣主要縣市人口數與人口密度統計，免費開放下載，適合教學與研究使用。",
      price_vnd: 0,
      file_format: "CSV",
      ...populationFile,
      tags: { create: [{ name: "人口" }, { name: "Taiwan" }, { name: "Open Data" }] },
    },
  });

  const dsRetail = await prisma.dataset.create({
    data: {
      seller_id: seller1.user_id,
      category_id: catRetail.category_id,
      title: "台灣超商門市分布資料集",
      description: "統計 7-ELEVEN、全家、萊爾富在台灣各縣市的門市數量分布，適合零售市場分析使用。",
      price_vnd: 599,
      file_format: "CSV",
      ...retailFile,
      tags: { create: [{ name: "零售" }, { name: "超商" }, { name: "Taiwan" }] },
    },
  });

  const dsWeather = await prisma.dataset.create({
    data: {
      seller_id: seller2.user_id,
      category_id: catWeather.category_id,
      title: "台灣氣象觀測資料集 (2025)",
      description: "台灣各縣市氣溫、降雨量與濕度觀測資料，適合氣候分析與農業應用。",
      price_vnd: 199,
      file_format: "CSV",
      ...weatherFile,
      tags: { create: [{ name: "氣象" }, { name: "氣候" }, { name: "Taiwan" }] },
    },
  });

  console.log("Tạo đơn hàng & đánh giá mẫu cho dataset miễn phí...");
  const order = await prisma.order.create({
    data: {
      buyer_id: buyer1.user_id,
      dataset_id: dsPopulation.dataset_id,
      payment_method: "VND",
      status: "completed",
      bank_ref: "DEMO-ORDER-0001",
      total_amount: 0,
    },
  });

  await prisma.review.create({
    data: {
      buyer_id: buyer1.user_id,
      dataset_id: dsPopulation.dataset_id,
      order_id: order.order_id,
      rating: 5,
      comment: "資料完整，下載速度快，非常適合用在課堂報告！",
    },
  });

  console.log("Seed hoàn tất:");
  console.log("  Admin:   admin@opendatamarket.tw / Admin@123");
  console.log("  Seller:  seller1@opendatamarket.tw / Seller@123 (陳大文)");
  console.log("  Seller:  seller2@opendatamarket.tw / Seller@123 (林美玲)");
  console.log("  Buyer:   buyer1@opendatamarket.tw / Buyer@123 (王小明)");
  console.log("  Buyer:   buyer2@opendatamarket.tw / Buyer@123 (張雅婷)");
  console.log(`  Datasets: ${dsTourism.title}, ${dsPopulation.title}, ${dsRetail.title}, ${dsWeather.title}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
