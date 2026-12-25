import "dotenv/config";

const url = process.env.TEST_DATABASE_URL;
if (!url || !/\/[^/?]*(test|uat)[^/?]*(\?|$)/i.test(url)) {
  throw new Error('Đặt TEST_DATABASE_URL trỏ tới database thử (tên phải có "test" hoặc "uat"). Test sẽ ghi dữ liệu.');
}
process.env.DATABASE_URL = url;
process.env.PORT = process.env.TEST_PORT || "3199";
process.env.OPENROUTER_API_KEY = "";
