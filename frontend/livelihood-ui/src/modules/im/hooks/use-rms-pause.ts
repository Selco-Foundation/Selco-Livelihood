import {
  aggregateBoundaryCodes,
  fetchFacilities,
  tenantId,
  useAuthStore,
  useBoundaryHierarchy,
  useJurisdictionStore,
} from "@/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getPauseState, listPausedFacilities, managePause, searchPauseHistory } from "../services/rms-pause";
import type { PauseChange, PausedFacilityFilters } from "../types/rms-pause";
import { canManageRmsPause } from "../utils/access";
import { childCodes, toStateCode } from "../utils/rms-pause";

const RMS_PAUSED_QUERY_KEY = "im-rms-paused";
const RMS_PAUSE_STATE_QUERY_KEY = "im-rms-pause-state";
const RMS_PAUSE_HISTORY_QUERY_KEY = "im-rms-pause-history";

/** The states of the Program PoC's jurisdictions, the only ones they may pause end users in. */
export function usePocStateCodes(): string[] {
  const boundaries = useJurisdictionStore((state) => state.boundaries);
  return [...new Set(aggregateBoundaryCodes(boundaries).map(toStateCode).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

/** A page of paused end users matching the State/District/Block filter. */
export function usePausedFacilities(filters: PausedFacilityFilters, pageSize: number, pageOffset: number) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: [RMS_PAUSED_QUERY_KEY, filters, pageSize, pageOffset],
    enabled: Boolean(accessToken) && canManageRmsPause(user?.roles) && filters.state.length > 0,
    queryFn: () => listPausedFacilities(filters, pageOffset, pageSize, accessToken!, user),
  });
}

/** End user sites in a block, as dropdown options keyed by facility id. */
export function useEndUsersInBlock(blockCode: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const { data: hierarchy } = useBoundaryHierarchy();
  const facilityCodes = childCodes(hierarchy?.facilities, blockCode ? [blockCode] : []);

  return useQuery({
    queryKey: ["im-rms-end-users", blockCode, facilityCodes.length],
    enabled: Boolean(accessToken && blockCode) && facilityCodes.length > 0,
    queryFn: async () => {
      const { facilities } = await fetchFacilities(facilityCodes, tenantId(), accessToken!, user, {
        onmReadyOnly: false,
      });
      return facilities
        .filter((facility) => facility.facilityId)
        .map((facility) => ({
          code: facility.facilityId,
          name: facility.facilityName ? `${facility.facilityName} (${facility.facilityId})` : facility.facilityId,
          facilityName: facility.facilityName,
          boundaryCode: facility.boundaryCode,
        }));
    },
  });
}

export function usePauseState(facilityId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: [RMS_PAUSE_STATE_QUERY_KEY, facilityId],
    enabled: Boolean(accessToken && facilityId),
    queryFn: () => getPauseState(facilityId, accessToken!, user),
  });
}

export function useManageRmsPause() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (change: PauseChange) => managePause(change, accessToken!, user),
    onSuccess: () => {
      for (const key of [RMS_PAUSED_QUERY_KEY, RMS_PAUSE_STATE_QUERY_KEY, RMS_PAUSE_HISTORY_QUERY_KEY]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
  });
}

export function useRmsPauseHistory(facilityId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: [RMS_PAUSE_HISTORY_QUERY_KEY, facilityId],
    enabled: Boolean(accessToken && facilityId),
    queryFn: () => searchPauseHistory(facilityId, accessToken!, user),
  });
}
