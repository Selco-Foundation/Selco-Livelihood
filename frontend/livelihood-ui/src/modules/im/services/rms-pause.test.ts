import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { getPauseState, listPausedFacilities, managePause, searchPauseHistory } from "./rms-pause";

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

  it("sends one end user's change as PauseFacility", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { success: true } });

    await managePause(
      { action: "PAUSE", facilityId: "ED/1", pausedUntil: "2026-12-31T18:29:59.000Z", reason: "Vendor visit" },
      "token-1",
      { uuid: "u1" },
    );

    expect(apiClient.post).toHaveBeenCalledWith("/rms-service/v1/ticket/pause", {
      RequestInfo: expect.objectContaining({ authToken: "token-1" }),
      PauseFacility: expect.objectContaining({
        action: "PAUSE",
        facilityId: "ED/1",
        pausedUntil: "2026-12-31T18:29:59.000Z",
        reason: "Vendor visit",
      }),
    }, { params: { tenantId: expect.any(String) } });
  });

  it("lists a page of paused end users for the chosen boundaries", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { pausedFacilities: [{ facilityId: "ED/1" }], totalCount: 7 } });

    const page = await listPausedFacilities({ state: ["IN_KA"], district: ["IN_KA_KOPPAL"], block: [] }, 10, 10, "token-1", null);

    expect(page).toEqual({ items: [{ facilityId: "ED/1" }], total: 7 });
    expect(apiClient.post).toHaveBeenCalledWith(
      "/rms-service/v1/ticket/paused_facility",
      expect.objectContaining({
        Facility: expect.objectContaining({ state: ["IN_KA"], district: ["IN_KA_KOPPAL"], offset: 10, limit: 10 }),
      }),
      { params: { tenantId: expect.any(String) } },
    );
  });

  it("reads one end user's pause state", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { facilityId: "ED/1", isPaused: true } });

    expect(await getPauseState("ED/1", "token-1", null)).toEqual({ facilityId: "ED/1", isPaused: true });
    expect(apiClient.post).toHaveBeenCalledWith(
      "/rms-service/v1/ticket/pause/_search",
      expect.objectContaining({ FacilitySearch: expect.objectContaining({ facilityId: "ED/1" }) }),
      { params: { tenantId: expect.any(String) } },
    );
  });

  it("reads a facility's pause history", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { history: [{ id: "h1" }] } });

    expect(await searchPauseHistory("ED/1", "token-1", null)).toEqual([{ id: "h1" }]);
    expect(apiClient.post).toHaveBeenCalledWith(
      "/rms-service/v1/ticket/pause/history/_search",
      expect.objectContaining({ HistorySearch: expect.objectContaining({ facilityId: "ED/1" }) }),
      // HistorySearch has no tenantId, and the API gateway rejects a call it can't find a tenant for.
      { params: { tenantId: expect.any(String) } },
    );
  });
});
