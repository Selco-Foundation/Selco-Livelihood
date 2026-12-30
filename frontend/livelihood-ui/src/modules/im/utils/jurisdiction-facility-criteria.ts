import type { JurisdictionBoundaries } from "@/shared";
import type { FacilityBulkSearchCriteria } from "../types/facility-asset";

const HIERARCHY_KEYS = ["state", "district", "block"] as const;

export const DEFAULT_FACILITY_LIMIT = 100;

interface FacilitySearchOptions {
  /** End-user name text to match (partial, case-insensitive, on the backend). */
  pocName?: string;
  limit?: number;
}

export function buildFacilitySearchCriteria(
  jurisdiction: JurisdictionBoundaries | null | undefined,
  tenantId: string,
  { pocName, limit = DEFAULT_FACILITY_LIMIT }: FacilitySearchOptions = {},
): FacilityBulkSearchCriteria {
  const criteria: FacilityBulkSearchCriteria = {
    limit,
    offset: 0,
    // The backend honours this flag for some roles (e.g. END_USER_ADMIN), where `false` returns only
    // the end users that are not O&M ready. Tickets can only be raised for O&M-ready ones.
    isOnmReady: true,
    tenantId: [tenantId],
  };

  const trimmedName = pocName?.trim();
  if (trimmedName) {
    criteria.facilityPocNames = [trimmedName];
  }

  if (!jurisdiction) {
    return criteria;
  }

  for (const key of HIERARCHY_KEYS) {
    const codes = jurisdiction[key];
    if (codes?.length) {
      criteria[key] = codes;
    }
  }

  if (Object.hasOwn(jurisdiction, "facility")) {
    criteria.boundaryCodes = jurisdiction.facility ?? [];
  }

  return criteria;
}

export function deriveDistrictBlockCodes(
  boundaryCode: string,
  jurisdiction: JurisdictionBoundaries | null | undefined,
): { districtCode: string; blockCode: string } {
  const districtCodes = jurisdiction?.district ?? [];
  const blockCodes = jurisdiction?.block ?? [];

  const blockCode =
    blockCodes.find((code) => boundaryCode.startsWith(code)) ??
    blockCodes[0] ??
    boundaryCode;
  const districtCode =
    districtCodes.find((code) => boundaryCode.startsWith(code)) ??
    districtCodes[0] ??
    blockCode;

  return { districtCode, blockCode };
}
