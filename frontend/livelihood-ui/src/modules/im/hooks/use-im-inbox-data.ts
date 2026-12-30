import { useAuthStore, useJurisdictionStore, useTranslate } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  LIVELIHOOD_INCIDENT_BUSINESS_SERVICE,
  RESOLVED_APPLICATION_STATUSES,
} from "../constants/workflow";
import { fetchTicketFilterCodes, searchInbox } from "../services/inbox";
import type { ImInboxSearchParams } from "../types/inbox";
import { hasImAccess, usesAssignedToMe } from "../utils/access";
import { flattenInboxFilters } from "../utils/inbox-filters";
import {
  combineInboxResponses,
  normalizeInboxResponse,
  sumStatusCounts,
} from "../utils/inbox-transform";
import { buildSummaryRoleFilters } from "./inbox-defaults";
import { assetCodesForNames, groupAssetCodesByName } from "../utils/asset-names";

export function useImInboxSummary() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  const boundaries = useJurisdictionStore((state) => state.boundaries);

  const filters = {
    limit: 10,
    offset: 0,
    services: [LIVELIHOOD_INCIDENT_BUSINESS_SERVICE],
    sortOrder: "DESC",
    ...buildSummaryRoleFilters(user),
  };

  const enabled = Boolean(accessToken && employeeTenantId && hasImAccess(user?.roles));
  const jurisdiction = boundaries ?? { country: ["-"] };

  return useQuery({
    queryKey: ["im-inbox-summary", employeeTenantId, filters, jurisdiction],
    enabled,
    staleTime: 30_000,
    queryFn: async () => {
      const data = await searchInbox(
        employeeTenantId!,
        jurisdiction,
        filters,
        accessToken!,
        user,
      );
      const normalized = normalizeInboxResponse(data);
      const resolvedCount = sumStatusCounts(
        normalized.statusArray,
        RESOLVED_APPLICATION_STATUSES,
      );
      return {
        totalCount: normalized.total,
        nearingSlaCount: normalized.nearingSlaCount,
        resolvedCount,
        statusMap: normalized.statusArray,
      };
    },
  });
}

export function useImInboxData(searchParams: ImInboxSearchParams) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  const boundaries = useJurisdictionStore((state) => state.boundaries);

  const flattened = flattenInboxFilters(searchParams, {
    limit: searchParams.limit ?? 10,
    offset: searchParams.offset ?? 0,
    services: [LIVELIHOOD_INCIDENT_BUSINESS_SERVICE],
    sortOrder: "DESC",
  });
  // "My Tickets" stores the user's uuid as the assignee. Program POC tickets carry no assignee, so
  // for a POC that uuid becomes assignedToMe and the backend resolves the tickets their role owns.
  const assignedToMe = Boolean(
    usesAssignedToMe(user?.roles) && user?.uuid && flattened.assignee === user.uuid,
  );
  const filters = assignedToMe ? { ...flattened, assignee: undefined } : flattened;

  // Ticked asset names stand for the assets that carry them. Until those are known the tickets are not
  // searched: without them the table would show every asset's tickets under an Asset filter.
  const { t } = useTranslate();
  const assetNames = searchParams.filters?.pgrfilters?.asset;
  const hasAssetFilter = Boolean(assetNames?.length);
  const { data: filterCodes, isLoading: isFilterCodesLoading } = useImTicketFilterCodes({
    enabled: hasAssetFilter,
  });
  const assetCodes = useMemo(
    () =>
      assetNames?.length && filterCodes
        ? assetCodesForNames(groupAssetCodesByName(filterCodes.assetCodes, t), assetNames)
        : undefined,
    [assetNames, filterCodes, t],
  );

  const enabled =
    Boolean(accessToken && employeeTenantId && hasImAccess(user?.roles)) &&
    (!hasAssetFilter || Boolean(assetCodes));
  const jurisdiction = boundaries ?? { country: ["-"] };

  const inbox = useQuery({
    queryKey: [
      "im-inbox",
      employeeTenantId,
      searchParams,
      filters,
      jurisdiction,
      assignedToMe,
      assetCodes,
    ],
    enabled,
    staleTime: 30_000,
    queryFn: async () => {
      const data = await searchInbox(
        employeeTenantId!,
        jurisdiction,
        filters,
        accessToken!,
        user,
        assignedToMe,
        assetCodes,
      );
      const normalized = normalizeInboxResponse(data);
      const combinedRes = combineInboxResponses(normalized.items, user);
      return {
        combinedRes,
        total: normalized.total,
        statusArray: normalized.statusArray,
      };
    },
  });

  return { ...inbox, isLoading: inbox.isLoading || (hasAssetFilter && isFilterCodesLoading) };
}

/**
 * The end user sites and assets that have at least one ticket the signed-in user can see. It ignores the
 * inbox's own filters, so ticking one never changes what is listed.
 */
export function useImTicketFilterCodes({ enabled }: { enabled: boolean }) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  const boundaries = useJurisdictionStore((state) => state.boundaries);

  const jurisdiction = boundaries ?? { country: ["-"] };

  return useQuery({
    queryKey: ["im-ticket-filter-codes", employeeTenantId, user?.uuid, jurisdiction],
    enabled: enabled && Boolean(accessToken && employeeTenantId && hasImAccess(user?.roles)),
    staleTime: 60_000,
    queryFn: () =>
      fetchTicketFilterCodes(
        employeeTenantId!,
        jurisdiction,
        [LIVELIHOOD_INCIDENT_BUSINESS_SERVICE],
        accessToken!,
        user,
      ),
  });
}
