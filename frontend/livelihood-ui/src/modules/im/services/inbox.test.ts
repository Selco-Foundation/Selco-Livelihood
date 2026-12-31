import { describe, expect, it, vi, beforeEach } from "vitest";
import { apiClient } from "@/shared";
import { fetchTicketFilterCodes, searchInbox } from "./inbox";
import type { IncidentFilterInput } from "../utils/inbox-filters";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return {
    ...actual,
    apiClient: { post: vi.fn(), get: vi.fn() },
  };
});

describe("searchInbox", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("posts the built inbox criteria, sending tenantId as a param", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { items: [], totalCount: 0 } });
    const jurisdiction = { state: ["s1"] };
    const filters: IncidentFilterInput = {
      limit: 10,
      offset: 5,
      sortBy: "createdTime",
      sortOrder: "DESC",
      applicationNumber: "AB-1",
      services: ["LivelihoodIncident"],
      facility: "F1,F2",
    };

    await searchInbox("tenant-1", jurisdiction, filters, "token-1", { uuid: "u1" });

    expect(apiClient.post).toHaveBeenCalledWith(
      "/inbox/v2/_search",
      {
        RequestInfo: expect.objectContaining({ apiId: "Rainmaker", authToken: "token-1" }),
        inbox: {
          tenantId: "tenant-1",
          processSearchCriteria: {
            businessService: ["LivelihoodIncident"],
            moduleName: "Incident",
            tenantId: "tenant-1",
          },
          jurisdictionSearchCriteria: jurisdiction,
          moduleSearchCriteria: {
            facility: ["F1", "F2"],
            tenantId: "tenant-1",
            sortBy: "createdTime",
            sortOrder: "DESC",
            applicationNumber: "AB-1",
          },
          limit: 10,
          offset: 5,
        },
      },
      { params: { tenantId: "tenant-1" } },
    );
  });

  it("sends assignedToMe on the inbox only when asked to", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { items: [] } });

    await searchInbox("tenant-1", {}, {}, "token-1", { uuid: "u1" }, true);
    await searchInbox("tenant-1", {}, {}, "token-1", { uuid: "u1" });

    const [withFlag, withoutFlag] = vi.mocked(apiClient.post).mock.calls.map(
      (call) => (call[1] as { inbox: Record<string, unknown> }).inbox,
    );
    expect(withFlag.assignedToMe).toBe(true);
    expect(withoutFlag).not.toHaveProperty("assignedToMe");
  });

  it("includes userInfo in RequestInfo when a user is provided, omits it otherwise", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { items: [], totalCount: 0 } });
    const user = { uuid: "u1", name: "Reviewer" };

    await searchInbox("tenant-1", {}, {}, "token-1", user);
    const withUserBody = vi.mocked(apiClient.post).mock.calls[0][1] as {
      RequestInfo: Record<string, unknown>;
    };
    expect(withUserBody.RequestInfo).toEqual(expect.objectContaining({ userInfo: user }));

    vi.mocked(apiClient.post).mockClear();
    await searchInbox("tenant-1", {}, {}, "token-1", null);
    const withoutUserBody = vi.mocked(apiClient.post).mock.calls[0][1] as {
      RequestInfo: Record<string, unknown>;
    };
    expect(withoutUserBody.RequestInfo).not.toHaveProperty("userInfo");
  });

  it("returns the raw response data unmodified", async () => {
    const responseData = { items: [{ businessObject: {} }], totalCount: 1 };
    vi.mocked(apiClient.post).mockResolvedValue({ data: responseData });

    const result = await searchInbox("tenant-1", {}, {}, "token-1", null);

    expect(result).toEqual(responseData);
    expect(result).toBe(responseData);
  });
});

describe("searchInbox asset filter", () => {
  it("sends assetCodes only when given, including an empty list", async () => {
    vi.mocked(apiClient.post).mockReset().mockResolvedValue({ data: { items: [] } });

    await searchInbox("tenant-1", {}, {}, "token-1", null, false, ["F1_A"]);
    await searchInbox("tenant-1", {}, {}, "token-1", null, false, []);
    await searchInbox("tenant-1", {}, {}, "token-1", null);

    const inboxes = vi.mocked(apiClient.post).mock.calls.map(
      (call) => (call[1] as { inbox: Record<string, unknown> }).inbox,
    );
    expect(inboxes[0].assetCodes).toEqual(["F1_A"]);
    expect(inboxes[1].assetCodes).toEqual([]);
    expect(inboxes[2]).not.toHaveProperty("assetCodes");
  });
});

describe("fetchTicketFilterCodes", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("asks the inbox for the filter codes only, scoped to the jurisdiction", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { items: null, facilityCodes: ["F1"], assetCodes: ["F1_A"] } });

    const codes = await fetchTicketFilterCodes(
      "tenant-1",
      { state: ["s1"] },
      ["LivelihoodIncident"],
      "token-1",
      { uuid: "u1" },
    );

    expect(codes).toEqual({ facilityCodes: ["F1"], assetCodes: ["F1_A"] });
    const [url, body] = vi.mocked(apiClient.post).mock.calls[0];
    expect(url).toBe("/inbox/v2/_search");
    expect((body as { inbox: unknown }).inbox).toEqual({
      tenantId: "tenant-1",
      processSearchCriteria: {
        businessService: ["LivelihoodIncident"],
        moduleName: "Incident",
        tenantId: "tenant-1",
      },
      jurisdictionSearchCriteria: { state: ["s1"] },
      moduleSearchCriteria: { tenantId: "tenant-1" },
      limit: 0,
      offset: 0,
      includeFilterCodes: true,
    });
  });

  it("fails when the inbox service does not know the option yet", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { items: [], totalCount: 5 } });

    await expect(fetchTicketFilterCodes("tenant-1", {}, [], "token-1", null)).rejects.toThrow();
  });
});
