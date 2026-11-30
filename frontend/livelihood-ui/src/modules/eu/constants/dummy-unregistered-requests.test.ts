import { describe, expect, it } from "vitest";
import { searchDummyUnregisteredRequests } from "./dummy-unregistered-requests";

const PAGE = { limit: 10, offset: 0 };

function callIds(response: ReturnType<typeof searchDummyUnregisteredRequests>) {
  return (response.UnregisteredRequests ?? []).map((row) => row.callId);
}

describe("searchDummyUnregisteredRequests", () => {
  it("returns every row newest first with the total", () => {
    const response = searchDummyUnregisteredRequests({ tenantId: "livelihood" }, PAGE);

    expect(response.totalCount).toBe(4);
    expect(callIds(response)).toEqual([
      "0197b1e7-670d-418e-862d-862066f8756a",
      "dummy-call-15",
      "dummy-call-14",
      "dummy-call-13",
    ]);
  });

  it("matches the caller or entered number in any format", () => {
    expect(callIds(searchDummyUnregisteredRequests({ tenantId: "livelihood", phoneNumber: "+91 73386 89003" }, PAGE)))
      .toEqual(["0197b1e7-670d-418e-862d-862066f8756a"]);
    expect(callIds(searchDummyUnregisteredRequests({ tenantId: "livelihood", phoneNumber: "9000000002" }, PAGE)))
      .toEqual(["dummy-call-15"]);
  });

  it("matches part of a number", () => {
    expect(callIds(searchDummyUnregisteredRequests({ tenantId: "livelihood", phoneNumber: "73386" }, PAGE)))
      .toEqual(["0197b1e7-670d-418e-862d-862066f8756a"]);
    expect(searchDummyUnregisteredRequests({ tenantId: "livelihood", phoneNumber: "90000000" }, PAGE).totalCount)
      .toBe(3);
  });

  it("filters by part of the state or district, ignoring case, and by status", () => {
    const response = searchDummyUnregisteredRequests(
      { tenantId: "livelihood", state: "ker", district: "TTAY", status: "COMPLETED" },
      PAGE,
    );

    expect(callIds(response)).toEqual(["0197b1e7-670d-418e-862d-862066f8756a"]);
  });

  it("pages the matches but counts them all", () => {
    const response = searchDummyUnregisteredRequests({ tenantId: "livelihood" }, { limit: 2, offset: 2 });

    expect(response.totalCount).toBe(4);
    expect(callIds(response)).toEqual(["dummy-call-14", "dummy-call-13"]);
  });
});
