import { Request, Response } from "express";
import * as aiSearchService from "../services/aiSearch.service";

export const search = async (req: Request, res: Response) => {
  try {
    const { query, locale } = req.body ?? {};

    if (!query || typeof query !== "string" || !query.trim()) {
      return res
        .status(400)
        .json({ error: "query is required and must be a non-empty string" });
    }

    const result = await aiSearchService.searchByQuery(query.slice(0, 500), locale);
    return res.json(result); // { reply, datasets }
  } catch (error) {
    console.error("AI search error:", error);
    return res.status(500).json({
      reply:
        "Có lỗi xảy ra khi tìm kiếm, vui lòng thử lại sau.",
      datasets: [],
    });
  }
};
