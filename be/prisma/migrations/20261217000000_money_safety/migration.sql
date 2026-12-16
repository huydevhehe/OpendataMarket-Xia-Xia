-- Đơn đã hoàn tiền có trạng thái riêng, buyer không còn quyền tải file
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'refunded';

-- Chốt chặn cuối ở DB: số dư không bao giờ được âm
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_balance_non_negative" CHECK ("balance" >= 0);
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_pending_balance_non_negative" CHECK ("pending_balance" >= 0);
