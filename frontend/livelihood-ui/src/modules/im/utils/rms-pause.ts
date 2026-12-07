import type { BoundaryNode } from "@/shared";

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

/** A date as the yyyy-MM-dd a date input takes, in local time. */
export function toDateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Tomorrow as yyyy-MM-dd, the earliest "pause until" date. */
export function minPauseDate(now: Date = new Date()): string {
  return toDateInputValue(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
}

/** INDIA_KARNATAKA_KOPPAL -> INDIA_KARNATAKA: a Program PoC is scoped to states, as rms-service checks. */
export function toStateCode(boundaryCode: string): string {
  return boundaryCode.split("_").filter(Boolean).slice(0, 2).join("_");
}

/** Codes of the nodes whose parent is one of `parentCodes`. */
export function childCodes(nodes: BoundaryNode[] | undefined, parentCodes: string[]): string[] {
  const parents = new Set(parentCodes);
  return (nodes ?? []).filter((node) => parents.has(node.parentCode)).map((node) => node.code);
}

/** The parent code of `code` among `nodes`, if any. */
export function parentCode(nodes: BoundaryNode[] | undefined, code: string | undefined): string | undefined {
  return code ? nodes?.find((node) => node.code === code)?.parentCode : undefined;
}

/** The State/District/Block a facility boundary sits under, walking the hierarchy up from the facility. */
export function boundaryPathOf(
  facilityBoundaryCode: string | undefined,
  hierarchy: { facilities?: BoundaryNode[]; blocks?: BoundaryNode[]; districts?: BoundaryNode[] } | undefined,
): { state?: string; district?: string; block?: string } {
  const block = parentCode(hierarchy?.facilities, facilityBoundaryCode);
  const district = parentCode(hierarchy?.blocks, block);
  return { block, district, state: parentCode(hierarchy?.districts, district) };
}

export interface PauseFormErrors {
  facility?: string;
  until?: string;
  reason?: string;
}

/** What is missing or wrong in the pause form; an empty object means it can be saved. */
export function validatePauseForm(
  form: { facilityId: string; until: string; reason: string },
  minDate: string,
  translate: (key: string, fallback: string) => string,
): PauseFormErrors {
  const errors: PauseFormErrors = {};
  if (!form.facilityId) {
    errors.facility = translate("RMS_SELECT_END_USER", "Select an end user");
  }
  if (!form.until) {
    errors.until = translate("RMS_ENTER_PAUSE_UNTIL", "Choose a date");
  } else if (form.until < minDate) {
    errors.until = translate("RMS_PAUSE_UNTIL_FUTURE", "Choose a date after today");
  }
  if (!form.reason.trim()) {
    errors.reason = translate("RMS_ENTER_REASON", "Enter a reason");
  }
  return errors;
}
