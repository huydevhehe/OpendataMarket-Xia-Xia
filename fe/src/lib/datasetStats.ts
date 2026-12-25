import { Dataset } from "@/types";

/** Số liệu thật của một nhóm dataset; chưa có đánh giá thì rating là null */
export function marketStats(datasets: Dataset[]) {
  const ratings = datasets.flatMap((d) => (d.reviews ?? []).map((r) => r.rating));
  return {
    rating: ratings.length ? ratings.reduce((sum, r) => sum + r, 0) / ratings.length : null,
    reviewCount: ratings.length,
    purchases: datasets.reduce((sum, d) => sum + (d._count?.orders ?? 0), 0),
    sellers: new Set(datasets.map((d) => d.seller_id)).size,
  };
}

/** Giá trống (null) cũng là miễn phí, giống quy tắc của backend */
export const isFreeDataset = (d: Pick<Dataset, "price_vnd" | "price_eth">) => !d.price_vnd && !d.price_eth;
