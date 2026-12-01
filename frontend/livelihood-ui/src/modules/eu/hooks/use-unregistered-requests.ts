import { fetchFileUrls, tenantId, useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchUnregisteredRequests } from "../services/unregistered-request";
import type { UnregisteredRequestFilters } from "../types/unregistered-request";
import { toUnregisteredCaller, toUnregisteredRequestCriteria } from "../utils/unregistered-request";

export const UNREGISTERED_REQUESTS_QUERY_KEY = "eu-unregistered-requests";

/** One page of IVR calls from unregistered numbers, newest first. */
export function useUnregisteredRequests(
  filters: UnregisteredRequestFilters,
  pageSize: number,
  pageOffset: number,
) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const criteria = toUnregisteredRequestCriteria(tenantId(), filters);
  const page = { limit: pageSize, offset: pageOffset };

  return useQuery({
    queryKey: [UNREGISTERED_REQUESTS_QUERY_KEY, criteria, page],
    enabled: Boolean(accessToken),
    placeholderData: keepPreviousData,
    queryFn: () => searchUnregisteredRequests(criteria, page, accessToken!, user),
    select: (response) => ({
      callers: (response.UnregisteredRequests ?? []).map(toUnregisteredCaller),
      total: response.totalCount ?? 0,
    }),
  });
}

/** Signed link to play a caller's recording; fetched only when a recording is opened. */
export function useRecordingUrl(fileStoreId: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: [UNREGISTERED_REQUESTS_QUERY_KEY, "recording", fileStoreId],
    enabled: Boolean(accessToken && fileStoreId),
    // Filestore links are signed and expire; refetch rather than keep them for long.
    staleTime: 5 * 60_000,
    queryFn: () => fetchFileUrls([fileStoreId!], tenantId(), accessToken!, user),
    select: (response) => response.fileStoreIds?.find((entry) => entry.id === fileStoreId)?.url ?? null,
  });
}
