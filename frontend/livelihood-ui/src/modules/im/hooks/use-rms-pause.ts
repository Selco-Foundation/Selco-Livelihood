import { aggregateBoundaryCodes, fetchFacilities, tenantId, useAuthStore, useBoundaryHierarchy, useJurisdictionStore } from "@/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listPausedFacilities, managePause, searchPauseHistory } from "../services/rms-pause";
import type { PauseChange } from "../types/rms-pause";
import { canManageRmsPause } from "../utils/access";
import { buildRmsEndUserRows, facilityCodesInStates } from "../utils/rms-pause";

const RMS_END_USERS_QUERY_KEY = "im-rms-end-users";
const RMS_PAUSE_HISTORY_QUERY_KEY = "im-rms-pause-history";

/** INDIA_KARNATAKA_KOPPAL -> INDIA_KARNATAKA: a Program PoC is scoped to states, as rms-service checks. */
export function toStateCode(boundaryCode: string): string {
  return boundaryCode.split("_").filter(Boolean).slice(0, 2).join("_");
}

/** The Program PoC's end user sites with each one's RMS auto-generation status. */
export function useRmsEndUsers() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const boundaries = useJurisdictionStore((state) => state.boundaries);
  const { data: hierarchy, isLoading: isHierarchyLoading } = useBoundaryHierarchy();

  const stateCodes = [...new Set(aggregateBoundaryCodes(boundaries).map(toStateCode).filter(Boolean))].sort();

  const query = useQuery({
    queryKey: [RMS_END_USERS_QUERY_KEY, stateCodes],
    enabled: Boolean(accessToken) && canManageRmsPause(user?.roles) && stateCodes.length > 0 && Boolean(hierarchy),
    queryFn: async () => {
      const facilityCodes = facilityCodesInStates(stateCodes, hierarchy);
      const [{ facilities }, paused] = await Promise.all([
        facilityCodes.length > 0
          ? fetchFacilities(facilityCodes, tenantId(), accessToken!, user, { onmReadyOnly: false })
          : Promise.resolve({ facilities: [], total: 0 }),
        listPausedFacilities(stateCodes, accessToken!, user),
      ]);
      return buildRmsEndUserRows(facilities, paused, hierarchy);
    },
  });

  return { ...query, isLoading: query.isLoading || isHierarchyLoading, hasJurisdiction: stateCodes.length > 0 };
}

export function useManageRmsPause() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (changes: PauseChange[]) => managePause(changes, accessToken!, user),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [RMS_END_USERS_QUERY_KEY] });
      void queryClient.invalidateQueries({ queryKey: [RMS_PAUSE_HISTORY_QUERY_KEY] });
    },
  });
}

export function useRmsPauseHistory(facilityId: string | null) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: [RMS_PAUSE_HISTORY_QUERY_KEY, facilityId],
    enabled: Boolean(accessToken && facilityId),
    queryFn: () => searchPauseHistory(facilityId!, accessToken!, user),
  });
}
