import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type {
  UnregisteredRequestSearchCriteria,
  UnregisteredRequestSearchResponse,
} from "../types/unregistered-request";

/**
 * `POST /im-services/v2/ivr/unregistered/_search`: IVR calls from numbers that are not registered end users,
 * newest first. Filters and paging go in the query string; the body only carries RequestInfo.
 */
export async function searchUnregisteredRequests(
  criteria: UnregisteredRequestSearchCriteria,
  page: { limit: number; offset: number },
  accessToken: string,
  user?: AuthUser | null,
): Promise<UnregisteredRequestSearchResponse> {
  const { data } = await apiClient.post<UnregisteredRequestSearchResponse>(
    "/im-services/v2/ivr/unregistered/_search",
    { RequestInfo: createRequestInfo(accessToken, user) },
    { params: { ...criteria, limit: page.limit, offset: page.offset } },
  );
  return data;
}
