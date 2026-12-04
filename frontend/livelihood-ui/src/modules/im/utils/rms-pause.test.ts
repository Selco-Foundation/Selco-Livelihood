import { describe, expect, it } from "vitest";
import { buildRmsEndUserRows, endOfDayIso, facilityCodesInStates, minPauseDate, parseInstant } from "./rms-pause";

const hierarchy = {
  states: [{ code: "IN_KA", parentCode: "IN" }, { code: "IN_OD", parentCode: "IN" }],
  districts: [{ code: "IN_KA_KOPPAL", parentCode: "IN_KA" }, { code: "IN_OD_PURI", parentCode: "IN_OD" }],
  blocks: [{ code: "IN_KA_KOPPAL_GVT", parentCode: "IN_KA_KOPPAL" }, { code: "IN_OD_PURI_B", parentCode: "IN_OD_PURI" }],
  facilities: [
    { code: "IN_KA_KOPPAL_GVT_F1", parentCode: "IN_KA_KOPPAL_GVT" },
    { code: "IN_OD_PURI_B_F2", parentCode: "IN_OD_PURI_B" },
  ],
};

describe("parseInstant", () => {
  it("reads epoch seconds and ISO strings", () => {
    expect(parseInstant(1796300624.634)?.toISOString()).toBe("2026-12-03T12:23:44.634Z");
    expect(parseInstant("2026-12-31T18:29:59Z")?.toISOString()).toBe("2026-12-31T18:29:59.000Z");
    expect(parseInstant(undefined)).toBeNull();
    expect(parseInstant("not a date")).toBeNull();
  });
});

describe("pause dates", () => {
  it("covers the whole chosen day and starts no earlier than tomorrow", () => {
    expect(new Date(endOfDayIso("2026-12-31")).getHours()).toBe(23);
    expect(minPauseDate(new Date(2026, 11, 31, 10))).toBe("2027-01-01");
  });
});

describe("facilityCodesInStates", () => {
  it("returns only the facilities under the PoC's states", () => {
    expect(facilityCodesInStates(["IN_KA"], hierarchy)).toEqual(["IN_KA_KOPPAL_GVT_F1"]);
    expect(facilityCodesInStates([], hierarchy)).toEqual([]);
  });
});

describe("buildRmsEndUserRows", () => {
  it("adds district, block and the active pause to each end user site", () => {
    const rows = buildRmsEndUserRows(
      [{ facilityId: "ED/1", facilityName: "Priya", boundaryCode: "IN_KA_KOPPAL_GVT_F1" }],
      [{ facilityId: "ED/1", pausedUntil: 1796300624, reason: "Vendor visit" }],
      hierarchy,
    );

    expect(rows).toEqual([
      {
        facilityId: "ED/1",
        facilityName: "Priya",
        boundaryCode: "IN_KA_KOPPAL_GVT_F1",
        blockCode: "IN_KA_KOPPAL_GVT",
        districtCode: "IN_KA_KOPPAL",
        pause: { facilityId: "ED/1", pausedUntil: 1796300624, reason: "Vendor visit" },
      },
    ]);
  });
});
