import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { searchUnregisteredRequests } from "./unregistered-request";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});
vi.mock("../constants/dummy-unregistered-requests", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../constants/dummy-unregistered-requests")>()),
  USE_DUMMY_UNREGISTERED_REQUESTS: false,
}));

describe("searchUnregisteredRequests", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("posts RequestInfo and sends the filters and paging as query params", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { UnregisteredRequests: [], totalCount: 0 } });

    await searchUnregisteredRequests(
      { tenantId: "livelihood", phoneNumber: "7338689003", status: "COMPLETED" },
      { limit: 10, offset: 20 },
      "token-1",
    );

    expect(apiClient.post).toHaveBeenCalledWith(
      "/im-services/v2/ivr/unregistered/_search",
      { RequestInfo: expect.objectContaining({ authToken: "token-1" }) },
      {
        params: { tenantId: "livelihood", phoneNumber: "7338689003", status: "COMPLETED", limit: 10, offset: 20 },
      },
    );
  });

  it("returns the backend response unchanged", async () => {
    const response = { UnregisteredRequests: [{ id: "r1", callId: "c1" }], totalCount: 1 };
    vi.mocked(apiClient.post).mockResolvedValue({ data: response });

    await expect(
      searchUnregisteredRequests({ tenantId: "livelihood" }, { limit: 10, offset: 0 }, "token-1"),
    ).resolves.toBe(response);
  });
});
