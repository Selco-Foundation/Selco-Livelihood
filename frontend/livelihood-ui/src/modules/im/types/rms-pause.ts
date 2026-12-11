/** RMS auto-ticket pause of one end user (facility), as rms-service lists it. */
export interface PausedFacility {
  facilityId: string;
  facilityName?: string;
  boundaryCode?: string;
  /** Epoch seconds (Jackson's Instant default) or an ISO string. */
  pausedUntil?: number | string;
  daysLeft?: number;
  reason?: string;
  /** Display name of the PoC who paused it. */
  pausedBy?: string;
  updatedAt?: number | string;
}

/** Current pause state of one end user (`/pause/_search`). */
export interface PauseState {
  facilityId: string;
  isPaused: boolean;
  pausedUntil?: number | string;
  reason?: string;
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

/** Boundary filter of the paused list; rms-service uses the most specific level given. */
export interface PausedFacilityFilters {
  state: string[];
  district: string[];
  block: string[];
}
