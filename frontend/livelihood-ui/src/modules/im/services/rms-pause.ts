import { apiClient, tenantId, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { PauseChange, PausedFacility, PauseHistoryEntry } from "../types/rms-pause";

const RMS_PAUSE_PATH = "/rms-service/v1/ticket/pause";

/** Active RMS pauses under the given boundaries. rms-service limits a PoC to their own states. */
export async function listPausedFacilities(
  stateCodes: string[],
  accessToken: string,
  user?: AuthUser | null,
): Promise<PausedFacility[]> {
  const { data } = await apiClient.post<{ pausedFacilities?: PausedFacility[] }>(
    "/rms-service/v1/ticket/paused_facility",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      Facility: { tenantId: [tenantId()], state: stateCodes, offset: 0, limit: 200 },
    },
  );
  return data.pausedFacilities ?? [];
}

/** Pauses (disables) or resumes (enables) RMS auto-generation for one or more end users, all or none. */
export async function managePause(
  changes: PauseChange[],
  accessToken: string,
  user?: AuthUser | null,
): Promise<void> {
  await apiClient.post(RMS_PAUSE_PATH, {
    RequestInfo: createRequestInfo(accessToken, user),
    PauseFacilities: changes.map((change) => ({ ...change, tenantId: tenantId() })),
  });
}

export async function searchPauseHistory(
  facilityId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<PauseHistoryEntry[]> {
  const { data } = await apiClient.post<{ history?: PauseHistoryEntry[] }>(`${RMS_PAUSE_PATH}/history/_search`, {
    RequestInfo: createRequestInfo(accessToken, user),
    HistorySearch: { facilityId, offset: 0, limit: 50 },
  });
  return data.history ?? [];
}
