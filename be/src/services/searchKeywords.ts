/**
 * Tách chủ đề từ câu tìm kiếm (Trung / Việt / Anh) khi không có AI hỗ trợ.
 */

// Mỗi nhóm là các cách gọi của cùng một chủ đề. Câu hỏi chứa một từ thì tìm theo cả nhóm.
const TOPIC_GROUPS: string[][] = [
  ["旅遊", "觀光", "景點", "旅行", "du lịch", "tham quan", "tourism", "tourist", "travel"],
  ["人口", "dân số", "nhân khẩu", "population", "demographic"],
  ["氣象", "天氣", "氣候", "降雨", "氣溫", "thời tiết", "khí hậu", "khí tượng", "weather", "climate"],
  ["超商", "便利商店", "門市", "零售", "cửa hàng tiện lợi", "bán lẻ", "siêu thị", "retail", "convenience store"],
  ["咖啡", "cà phê", "cafe", "coffee"],
  ["餐廳", "餐飲", "美食", "nhà hàng", "quán ăn", "ẩm thực", "restaurant"],
  ["水果", "芒果", "蘋果", "香蕉", "火龍果", "trái cây", "hoa quả", "xoài", "thanh long", "fruit", "mango", "dragon fruit"],
  ["蔬菜", "rau củ", "vegetable"],
  ["農業", "農產", "nông nghiệp", "nông sản", "agriculture"],
  ["金融", "財經", "股票", "證券", "tài chính", "chứng khoán", "cổ phiếu", "finance", "stock"],
  ["醫療", "健保", "醫學", "健康", "y tế", "sức khỏe", "bệnh viện", "medical", "health"],
  ["交通", "車流", "捷運", "公車", "giao thông", "traffic", "transport"],
  ["房價", "房地產", "不動產", "租屋", "bất động sản", "giá nhà", "real estate", "housing"],
  ["教育", "學校", "giáo dục", "trường học", "education", "school"],
];

// Từ chung chung, không cho biết chủ đề. "台灣" cũng vậy: gần như dataset nào trên sàn cũng có.
const ZH_NOISE = [
  "資料集", "數據集", "資料庫", "資料", "數據", "檔案", "臺灣", "台灣", "我想要", "我想找", "我想", "我要", "我需要", "需要",
  "請問", "請幫", "幫我", "給我", "搜尋", "查詢", "尋找", "找", "看", "有沒有", "有哪些", "哪些", "什麼", "相關", "關於",
  "推薦", "最便宜", "最貴", "便宜", "最新", "價格", "價錢", "預算", "新臺幣", "新台幣", "台幣", "塊錢", "塊", "元", "錢",
  "以下", "以上", "以內", "之間", "左右", "低於", "高於", "小於", "大於", "超過", "不超過", "萬", "一個", "一些", "年",
  "的", "了", "嗎", "呢", "吧", "和", "與", "及", "或", "是", "有", "在", "到", "至", "我", "你", "您", "想", "請",
].sort((a, b) => b.length - a.length);

const LATIN_NOISE = new Set(
  (
    "data dataset datasets dữ liệu bộ tập tệp file ai ml model project tôi mình em anh chị ông bà bạn mày tao cho với của được không có nè đấy đó này " +
    "kia nào gì đâu đang làm về cần muốn tìm kiếm xem hộ giúp các những một vài và hoặc là ở trong ngoài loại the a an of for about my your our this that " +
    "i want need find me some with and or in under over below above less more than cheap cheapest expensive price " +
    "giá trên dưới khoảng tầm từ đến tới hơn ít nhiều mức vnd vnđ nt twd usd k ngàn nghìn đồng tệ rẻ mắc đắt nhất bán chạy mới " +
    "taiwan đài loan việt nam nhé với ạ ơi"
  ).split(" "),
);

const isLatin = (s: string) => !/[\u3400-\u9fff]/.test(s);
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const mentions = (query: string, term: string) =>
  isLatin(term)
    ? new RegExp(`(^|[^\\p{L}])${escapeRegex(term)}s?($|[^\\p{L}])`, "u").test(query)
    : query.includes(term);

export const extractKeywords = (rawQuery: string): string[] => {
  const query = rawQuery.toLowerCase().normalize("NFC");

  const topics = TOPIC_GROUPS.filter((group) => group.some((term) => mentions(query, term)));
  if (topics.length) return [...new Set(topics.flat())];

  // Chủ đề ngoài danh sách: lấy phần còn lại của câu sau khi bỏ từ chung chung
  const keywords = new Set<string>();
  for (const run of query.match(/[\u3400-\u9fff]+/g) ?? []) {
    let rest = run;
    for (const word of ZH_NOISE) rest = rest.split(word).join(" ");
    for (const part of rest.split(" ")) {
      if (part.length < 2) continue;
      keywords.add(part);
      for (let i = 0; i + 2 <= part.length; i++) keywords.add(part.slice(i, i + 2));
    }
  }
  let phrase: string[] = [];
  const flush = () => {
    if (phrase.length === 1 && phrase[0].length > 2) keywords.add(phrase[0]);
    for (let i = 0; i + 1 < phrase.length; i++) keywords.add(`${phrase[i]} ${phrase[i + 1]}`);
    phrase = [];
  };
  for (const token of query.match(/[\p{Script=Latin}\p{M}\d]+|[^\p{Script=Latin}\p{M}\d\s]+/gu) ?? []) {
    if (/^\p{Script=Latin}/u.test(token) && !LATIN_NOISE.has(token)) phrase.push(token);
    else flush();
  }
  flush();
  return [...keywords];
};
