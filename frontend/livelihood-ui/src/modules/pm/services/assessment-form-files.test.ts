import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { fetchAssessmentImageUrl, isInlineImage, uploadAssessmentImage } from "./assessment-form-files";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("assessment form pictures in filestore", () => {
  it("uploads to filestore under the Assessment module and returns the id", async () => {
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({ data: { files: [{ fileStoreId: "fs-1" }] } });
    expect(await uploadAssessmentImage(new File(["x"], "a.png", { type: "image/png" }))).toBe("fs-1");
    const [url, body] = post.mock.calls[0] as [string, FormData];
    expect(url).toBe("/filestore/v1/files");
    expect(body.get("module")).toBe("Assessment");
    expect((body.get("file") as File).name).toBe("a.png");
  });

  it("fails when filestore returns no id", async () => {
    vi.spyOn(apiClient, "post").mockResolvedValue({ data: { files: [] } });
    await expect(uploadAssessmentImage(new File(["x"], "a.png"))).rejects.toThrow("FILE_UPLOAD_FAILED");
  });

  it("reads the signed link of a picture (the first of filestore's size variants)", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data: { fileStoreIds: [{ id: "fs-1", url: "https://f/a?x=1,https://f/a-large?x=2" }] } });
    expect(await fetchAssessmentImageUrl("fs-1", "token-1")).toBe("https://f/a?x=1");
    expect(get.mock.calls[0][0]).toBe("/filestore/v1/files/url");
  });

  it("shows older inline pictures as they are", () => {
    expect(isInlineImage("data:image/png;base64,AA")).toBe(true);
    expect(isInlineImage("fs-1")).toBe(false);
  });
});
