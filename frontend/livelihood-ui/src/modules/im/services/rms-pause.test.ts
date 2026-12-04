import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { listPausedFacilities, managePause, searchPauseHistory } from "./rms-pause";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return {
    ...actual,
    apiClient: { post: vi.fn(), get: vi.fn() },
  };
});

describe("rms-pause service", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("sends several end users as one all-or-none PauseFacilities request", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { success: true, results: [] } });

    await managePause(
      [
        { action: "PAUSE", facilityId: "ED/1", pausedUntil: "2026-12-31T18:29:59.000Z", reason: "Vendor visit" },
        { action: "RESUME", facilityId: "ED/2" },
      ],
      "token-1",
      { uuid: "u1" },
    );

    expect(apiClient.post).toHaveBeenCalledWith("/rms-service/v1/ticket/pause", {
      RequestInfo: expect.objectContaining({ authToken: "token-1" }),
      PauseFacilities: [
        expect.objectContaining({ action: "PAUSE", facilityId: "ED/1", pausedUntil: "2026-12-31T18:29:59.000Z" }),
        expect.objectContaining({ action: "RESUME", facilityId: "ED/2" }),
      ],
    });
  });

  it("lists paused end users for the PoC's states", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { pausedFacilities: [{ facilityId: "ED/1" }] } });

    const paused = await listPausedFacilities(["IN_KA"], "token-1", null);

    expect(paused).toEqual([{ facilityId: "ED/1" }]);
    expect(apiClient.post).toHaveBeenCalledWith(
      "/rms-service/v1/ticket/paused_facility",
      expect.objectContaining({ Facility: expect.objectContaining({ state: ["IN_KA"] }) }),
    );
  });

  it("reads a facility's pause history", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { history: [{ id: "h1" }] } });

    expect(await searchPauseHistory("ED/1", "token-1", null)).toEqual([{ id: "h1" }]);
    expect(apiClient.post).toHaveBeenCalledWith(
      "/rms-service/v1/ticket/pause/history/_search",
      expect.objectContaining({ HistorySearch: expect.objectContaining({ facilityId: "ED/1" }) }),
    );
  });
});
