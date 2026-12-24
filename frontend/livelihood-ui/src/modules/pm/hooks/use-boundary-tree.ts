import { useJurisdictionBoundary } from "@/shared/hooks/use-boundary";
import { useMemo } from "react";
import type { BoundaryHierarchy } from "../constants/boundary-data";

/**
 * The logged-in employee's jurisdiction boundaries (shared `useJurisdictionBoundary`: the whole
 * tree for a Country jurisdiction, a code search otherwise), mapped to PM's shape.
 * `fetchBoundaryRelations` only returns `{code, parentCode}` — no display name — so the code is
 * used as the name here, matching the same stand-in used in `buildProjectBoundaryTree` until a real
 * localization lookup is wired in (this doesn't affect correctness: the server matches boundaries by
 * code, never by name).
 */
export function useBoundaryTree() {
  const query = useJurisdictionBoundary();
  const raw = query.data;

  const data = useMemo<BoundaryHierarchy | undefined>(() => {
    if (!raw) return undefined;
    const districtToState = new Map((raw.districts ?? []).map((district) => [district.code, district.parentCode]));

    return {
      states: (raw.states ?? []).map((state) => ({ code: state.code, name: state.code })),
      districts: (raw.districts ?? []).map((district) => ({
        code: district.code,
        name: district.code,
        stateCode: district.parentCode,
      })),
      blocks: (raw.blocks ?? []).map((block) => ({
        code: block.code,
        name: block.code,
        districtCode: block.parentCode,
        stateCode: districtToState.get(block.parentCode) ?? "",
      })),
    };
  }, [raw]);

  return { ...query, data };
}
