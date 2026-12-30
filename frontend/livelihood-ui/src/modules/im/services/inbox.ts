import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { JurisdictionBoundaries } from "@/shared";
import type { InboxSearchResponse } from "../types/inbox";
import {
  buildIncidentInboxFilters,
  type IncidentFilterInput,
} from "../utils/inbox-filters";

export interface InboxSearchPayload {
  inbox: {
    tenantId: string;
    processSearchCriteria: Record<string, unknown>;
    jurisdictionSearchCriteria: JurisdictionBoundaries;
    moduleSearchCriteria: Record<string, unknown>;
    limit?: number;
    offset?: number;
    /** Tickets waiting on the caller's roles instead of a uuid match; see usesAssignedToMe. */
    assignedToMe?: boolean;
    /** Keeps only the tickets raised on these assets; an empty list matches none. */
    assetCodes?: string[];
    /** Returns only the facility and asset codes that have tickets, without the tickets themselves. */
    includeFilterCodes?: boolean;
  };
}

export async function searchInbox(
  tenantId: string,
  jurisdictionBoundaries: JurisdictionBoundaries,
  filters: IncidentFilterInput,
  accessToken: string,
  user: AuthUser | null | undefined,
  assignedToMe = false,
  assetCodes?: string[],
): Promise<InboxSearchResponse> {
  const {
    searchFilters,
    workflowFilters,
    limit,
    offset,
    sortBy,
    sortOrder,
    applicationNumber,
  } = buildIncidentInboxFilters(filters, tenantId);

  const payload: InboxSearchPayload = {
    inbox: {
      tenantId,
      processSearchCriteria: workflowFilters,
      jurisdictionSearchCriteria: jurisdictionBoundaries,
      moduleSearchCriteria: {
        ...searchFilters,
        sortBy,
        sortOrder,
        applicationNumber,
      },
      limit,
      offset,
      ...(assignedToMe ? { assignedToMe } : {}),
      ...(assetCodes ? { assetCodes } : {}),
    },
  };

  const { data } = await apiClient.post<InboxSearchResponse>(
    "/inbox/v2/_search",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      ...payload,
    },
    {
      params: { tenantId },
    },
  );

  return data;
}

export interface TicketFilterCodes {
  facilityCodes: string[];
  assetCodes: string[];
}

/**
 * Codes of the end user sites and assets with at least one ticket, in any state, that the signed-in
 * user can see. Throws when the answer has no lists (an inbox service without this option ignores the
 * flag), so a missing list is never taken for "nobody has tickets".
 */
export async function fetchTicketFilterCodes(
  tenantId: string,
  jurisdictionBoundaries: JurisdictionBoundaries,
  services: string[],
  accessToken: string,
  user: AuthUser | null | undefined,
): Promise<TicketFilterCodes> {
  const { searchFilters, workflowFilters } = buildIncidentInboxFilters({ services }, tenantId);

  const payload: InboxSearchPayload = {
    inbox: {
      tenantId,
      processSearchCriteria: workflowFilters,
      jurisdictionSearchCriteria: jurisdictionBoundaries,
      moduleSearchCriteria: searchFilters,
      limit: 0,
      offset: 0,
      includeFilterCodes: true,
    },
  };

  const { data } = await apiClient.post<InboxSearchResponse>(
    "/inbox/v2/_search",
    { RequestInfo: createRequestInfo(accessToken, user), ...payload },
    { params: { tenantId } },
  );

  const { facilityCodes, assetCodes } = data;
  if (!Array.isArray(facilityCodes) || !Array.isArray(assetCodes)) {
    throw new Error("The inbox did not return the filter codes");
  }
  return { facilityCodes, assetCodes };
}
