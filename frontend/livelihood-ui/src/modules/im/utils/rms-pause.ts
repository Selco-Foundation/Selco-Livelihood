import type { BoundaryHierarchy, FacilitySummary } from "@/shared";
import type { PausedFacility, RmsEndUserRow } from "../types/rms-pause";

/** rms-service sends Instants as epoch seconds (possibly fractional) or ISO strings; null when absent. */
export function parseInstant(value: number | string | undefined | null): Date | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const date = typeof value === "number" ? new Date(value * 1000) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** End of the chosen local day ("2026-12-31") as an ISO instant, so a pause covers that whole day. */
export function endOfDayIso(date: string): string {
  return new Date(`${date}T23:59:59`).toISOString();
}

/** Tomorrow as yyyy-MM-dd, the earliest "disable until" date. */
export function minPauseDate(now: Date = new Date()): string {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;
}

/** Facility boundary codes under the given states (state -> district -> block -> facility). */
export function facilityCodesInStates(stateCodes: string[], hierarchy: BoundaryHierarchy | undefined): string[] {
  const states = new Set(stateCodes);
  const districts = new Set(
    (hierarchy?.districts ?? []).filter((node) => states.has(node.parentCode)).map((node) => node.code),
  );
  const blocks = new Set(
    (hierarchy?.blocks ?? []).filter((node) => districts.has(node.parentCode)).map((node) => node.code),
  );
  return (hierarchy?.facilities ?? []).filter((node) => blocks.has(node.parentCode)).map((node) => node.code);
}

/** One row per end user site, with its district/block and its active pause (if any) matched by facility id. */
export function buildRmsEndUserRows(
  facilities: FacilitySummary[],
  paused: PausedFacility[],
  hierarchy: BoundaryHierarchy | undefined,
): RmsEndUserRow[] {
  const pauseById = new Map(paused.map((pause) => [pause.facilityId, pause]));
  const facilityParent = new Map((hierarchy?.facilities ?? []).map((node) => [node.code, node.parentCode]));
  const blockParent = new Map((hierarchy?.blocks ?? []).map((node) => [node.code, node.parentCode]));
  return facilities
    .map((facility) => {
      const blockCode = facilityParent.get(facility.boundaryCode);
      return {
        facilityId: facility.facilityId,
        facilityName: facility.facilityName,
        boundaryCode: facility.boundaryCode,
        blockCode,
        districtCode: blockCode ? blockParent.get(blockCode) : undefined,
        pause: pauseById.get(facility.facilityId),
      };
    })
    .sort((a, b) => (a.facilityName ?? a.facilityId).localeCompare(b.facilityName ?? b.facilityId));
}
