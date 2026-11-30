import { describe, expect, it } from "vitest";
import { getDatasetDownloadUrl } from "./datasetDownloadUrl";

describe("getDatasetDownloadUrl", () => {
  it("tạo URL tải qua API kèm token thay vì đường dẫn file tĩnh", () => {
    expect(getDatasetDownloadUrl("dataset 1", "token?value")).toBe(
      "http://localhost:3001/dataset/dataset%201/download?token=token%3Fvalue",
    );
  });

  it("tạo URL không kèm token cho dataset miễn phí", () => {
    expect(getDatasetDownloadUrl("dataset 1")).toBe(
      "http://localhost:3001/dataset/dataset%201/download",
    );
  });
});
