/** RMS auto-ticket pause of one end user (facility), as rms-service returns it. */
export interface PausedFacility {
  facilityId: string;
  facilityName?: string;
  boundaryCode?: string;
  /** Epoch seconds (Jackson's Instant default) or an ISO string. */
  pausedUntil?: number | string;
  daysLeft?: number;
  reason?: string;
  pausedBy?: string;
  updatedAt?: number | string;
}

export interface PauseHistoryEntry {
  id: string;
  facilityId: string;
  action: "PAUSE" | "RESUME" | "AUTO_RESUME";
  oldStatus: "PAUSED" | "ACTIVE";
  newStatus: "PAUSED" | "ACTIVE";
  oldPausedUntil?: number | string;
  newPausedUntil?: number | string;
  reason?: string;
  changedBy?: string;
  changedByName?: string;
  changedAt?: number | string;
}

export type PauseAction = "PAUSE" | "RESUME";

export interface PauseChange {
  action: PauseAction;
  facilityId: string;
  facilityName?: string;
  /** ISO instant; required for PAUSE. */
  pausedUntil?: string;
  reason?: string;
}

/** An end user site in the PoC's jurisdiction with its RMS auto-generation status. */
export interface RmsEndUserRow {
  facilityId: string;
  facilityName?: string;
  boundaryCode: string;
  districtCode?: string;
  blockCode?: string;
  pause?: PausedFacility;
}
