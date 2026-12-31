import { describe, expect, it } from "vitest";
import { assetCodesForNames, groupAssetCodesByName } from "./asset-names";

const labels: Record<string, string> = {
  BOUNDARY_A1: "Solar",
  BOUNDARY_A2: "Sewing machine",
  BOUNDARY_A3: "Solar",
  BOUNDARY_A4: "Sewing  Machine ",
  BOUNDARY_A5: "Lights, Fans",
};
const t = (key: string) => labels[key] ?? key;

describe("groupAssetCodesByName", () => {
  it("lists each name once, ignoring capitals and spacing, sorted by name", () => {
    expect(groupAssetCodesByName(["A1", "A2", "A3", "A4", "A5"], t)).toEqual([
      { code: "lights, fans", name: "Lights, Fans", assetCodes: ["A5"] },
      { code: "sewing machine", name: "Sewing machine", assetCodes: ["A2", "A4"] },
      { code: "solar", name: "Solar", assetCodes: ["A1", "A3"] },
    ]);
  });

  it("falls back to the code for an asset without a label", () => {
    expect(groupAssetCodesByName(["X9"], t)).toEqual([{ code: "x9", name: "X9", assetCodes: ["X9"] }]);
  });
});

describe("assetCodesForNames", () => {
  const groups = groupAssetCodesByName(["A1", "A2", "A3", "A4", "A5"], t);

  it("returns every asset behind the ticked names", () => {
    expect(assetCodesForNames(groups, [{ code: "solar" }, { code: "lights, fans" }])).toEqual(["A5", "A1", "A3"]);
  });

  it("returns nothing for a name no asset has", () => {
    expect(assetCodesForNames(groups, [{ code: "gone" }])).toEqual([]);
  });
});
