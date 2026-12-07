import { apiClient, tenantId, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type {
  PauseChange,
  PausedFacility,
  PausedFacilityFilters,
  PauseHistoryEntry,
  PauseState,
} from "../types/rms-pause";

const RMS_PAUSE_PATH = "/rms-service/v1/ticket/pause";

/** The API gateway needs the tenant of every call, and not every body carries one, so send it as a param too. */
const tenantParams = () => ({ params: { tenantId: tenantId() } });

/** One page of paused end users under the given boundaries. rms-service limits a PoC to their own states. */
export async function listPausedFacilities(
  filters: PausedFacilityFilters,
  offset: number,
  limit: number,
  accessToken: string,
  user?: AuthUser | null,
): Promise<{ items: PausedFacility[]; total: number }> {
  const { data } = await apiClient.post<{ pausedFacilities?: PausedFacility[]; totalCount?: number }>(
    "/rms-service/v1/ticket/paused_facility",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      Facility: { tenantId: [tenantId()], ...filters, offset, limit },
    },
    tenantParams(),
  );
  const items = data.pausedFacilities ?? [];
  return { items, total: data.totalCount ?? items.length };
}

export async function getPauseState(
  facilityId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<PauseState> {
  const { data } = await apiClient.post<PauseState>(`${RMS_PAUSE_PATH}/_search`, {
    RequestInfo: createRequestInfo(accessToken, user),
    FacilitySearch: { tenantId: tenantId(), facilityId },
  }, tenantParams());
  return data;
}

/** Pauses (until a date) or resumes RMS auto-generation for one end user. */
export async function managePause(
  change: PauseChange,
  accessToken: string,
  user?: AuthUser | null,
): Promise<void> {
  await apiClient.post(RMS_PAUSE_PATH, {
    RequestInfo: createRequestInfo(accessToken, user),
    PauseFacility: { ...change, tenantId: tenantId() },
  }, tenantParams());
}

export async function searchPauseHistory(
  facilityId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<PauseHistoryEntry[]> {
  const { data } = await apiClient.post<{ history?: PauseHistoryEntry[] }>(`${RMS_PAUSE_PATH}/history/_search`, {
    RequestInfo: createRequestInfo(accessToken, user),
    HistorySearch: { facilityId, offset: 0, limit: 50 },
  }, tenantParams());
  return data.history ?? [];
}
