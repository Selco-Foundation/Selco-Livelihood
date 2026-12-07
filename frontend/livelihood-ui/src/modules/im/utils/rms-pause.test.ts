import { describe, expect, it } from "vitest";
import { childCodes, endOfDayIso, minPauseDate, parentCode, parseInstant, toDateInputValue, toStateCode } from "./rms-pause";

const blocks = [
  { code: "IN_KA_KOPPAL_GVT", parentCode: "IN_KA_KOPPAL" },
  { code: "IN_KA_RAICHUR_X", parentCode: "IN_KA_RAICHUR" },
];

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

  it("round-trips a saved pause back into the date input", () => {
    expect(toDateInputValue(new Date(endOfDayIso("2026-12-31")))).toBe("2026-12-31");
  });
});

describe("boundary helpers", () => {
  it("scopes codes to the PoC's state", () => {
    expect(toStateCode("INDIA_KARNATAKA_KOPPAL_GANGAVATHI")).toBe("INDIA_KARNATAKA");
  });

  it("finds children and parents in the hierarchy", () => {
    expect(childCodes(blocks, ["IN_KA_KOPPAL"])).toEqual(["IN_KA_KOPPAL_GVT"]);
    expect(childCodes(blocks, [])).toEqual([]);
    expect(parentCode(blocks, "IN_KA_RAICHUR_X")).toBe("IN_KA_RAICHUR");
    expect(parentCode(blocks, undefined)).toBeUndefined();
  });
});
