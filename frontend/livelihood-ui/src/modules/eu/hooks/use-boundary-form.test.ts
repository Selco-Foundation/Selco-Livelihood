import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useBoundaryForm } from "./use-boundary-form";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return {
    ...actual,
    useTranslate: () => ({ t: (key: string) => key }),
    useBoundaryHierarchy: () => ({
      data: {
        states: [{ code: "INDIA_KARNATAKA", parentCode: "INDIA" }],
        districts: [{ code: "INDIA_KARNATAKA_MYSURU", parentCode: "INDIA_KARNATAKA" }],
      },
      isLoading: false,
    }),
  };
});

function validate(result: { current: ReturnType<typeof useBoundaryForm> }): boolean {
  let valid = false;
  act(() => {
    valid = result.current.validate();
  });
  return valid;
}

describe("useBoundaryForm LGD codes", () => {
  it("requires only the block code when the state and district are picked from the list", () => {
    const { result } = renderHook(() => useBoundaryForm());
    act(() => result.current.updateState("INDIA_KARNATAKA"));
    act(() => result.current.updateDistrict("INDIA_KARNATAKA_MYSURU"));
    act(() => result.current.updateBlock("Hunsur"));

    expect(validate(result)).toBe(false);
    expect(result.current.fieldErrors.lgdBlockCode).toBeTruthy();
    expect(result.current.fieldErrors.lgdStateCode).toBeUndefined();
    expect(result.current.fieldErrors.lgdDistrictCode).toBeUndefined();

    act(() => result.current.updateLgdCode("lgdBlockCode", "5501"));
    expect(result.current.fieldErrors.lgdBlockCode).toBeUndefined();
    expect(validate(result)).toBe(true);
  });

  it("requires the district code too when a new district is typed", () => {
    const { result } = renderHook(() => useBoundaryForm());
    act(() => result.current.updateState("INDIA_KARNATAKA"));
    act(() => result.current.toggleDistrictMode());
    act(() => result.current.updateDistrict("New District"));
    act(() => result.current.updateBlock("New Block"));
    act(() => result.current.updateLgdCode("lgdBlockCode", "9001"));

    expect(validate(result)).toBe(false);
    expect(result.current.fieldErrors.lgdDistrictCode).toBeTruthy();
    expect(result.current.fieldErrors.lgdStateCode).toBeUndefined();

    act(() => result.current.updateLgdCode("lgdDistrictCode", "801"));
    expect(validate(result)).toBe(true);
  });

  it("requires state, district and block codes when a new state is typed", () => {
    const { result } = renderHook(() => useBoundaryForm());
    act(() => result.current.toggleStateMode());
    act(() => result.current.updateState("New State"));
    act(() => result.current.updateDistrict("New District"));
    act(() => result.current.updateBlock("New Block"));

    expect(validate(result)).toBe(false);
    expect(result.current.fieldErrors.lgdStateCode).toBeTruthy();
    expect(result.current.fieldErrors.lgdDistrictCode).toBeTruthy();
    expect(result.current.fieldErrors.lgdBlockCode).toBeTruthy();

    act(() => result.current.updateLgdCode("lgdStateCode", "40"));
    act(() => result.current.updateLgdCode("lgdDistrictCode", "801"));
    act(() => result.current.updateLgdCode("lgdBlockCode", "9001"));
    expect(validate(result)).toBe(true);
    expect(result.current.values.lgdBlockTier).toBe("Block");
  });

  it("keeps only digits in an LGD code", () => {
    const { result } = renderHook(() => useBoundaryForm());
    act(() => result.current.updateLgdCode("lgdBlockCode", "AB-12 3x"));
    expect(result.current.values.lgdBlockCode).toBe("123");
  });
});
