import {
  employeeHomePath,
  extractApiErrorMessage,
  translateOr,
  useAuthStore,
  useDebouncedValue,
  useTranslate,
} from "@/shared";
import { TopBar } from "@/ui";
import { useState } from "react";
import { UnregisteredRequestDialog } from "../../components/unregistered/UnregisteredRequestDialog";
import { UnregisteredRequestFilterPanel } from "../../components/unregistered/UnregisteredRequestFilterPanel";
import { UnregisteredRequestTable } from "../../components/unregistered/UnregisteredRequestTable";
import { useUnregisteredRequests } from "../../hooks/use-unregistered-requests";
import {
  EMPTY_UNREGISTERED_REQUEST_FILTERS,
  type UnregisteredCaller,
  type UnregisteredRequestFilters,
} from "../../types/unregistered-request";
import { hasEuAccess } from "../../utils/access";

const DEFAULT_PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 400;

/** Calls to the IVR from numbers that are not registered end users, for the SELCO team to call back. */
export function UnregisteredUsersPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);

  const [filters, setFilters] = useState<UnregisteredRequestFilters>(EMPTY_UNREGISTERED_REQUEST_FILTERS);
  const debouncedFilters = useDebouncedValue(filters, SEARCH_DEBOUNCE_MS);
  const [pageOffset, setPageOffset] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [selected, setSelected] = useState<UnregisteredCaller | null>(null);

  const { data, isLoading, isError, error } = useUnregisteredRequests(debouncedFilters, pageSize, pageOffset);

  if (!hasEuAccess(user?.roles)) {
    return null;
  }

  const title = translateOr(t, "EU_UNREGISTERED_USERS", "Unregistered Users");

  return (
    <div className="space-y-6">
      <TopBar
        title={title}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: title },
        ]}
      />

      <UnregisteredRequestFilterPanel
        filters={filters}
        onFilterChange={(next) => {
          setFilters(next);
          setPageOffset(0);
        }}
      />

      {isError ? (
        <div className="livelihood-card px-6 py-16 text-center text-sm text-destructive wrap-anywhere">
          {extractApiErrorMessage(error) ??
            translateOr(t, "EU_IVR_UNREGISTERED_FETCH_FAILED", "Failed to load unregistered users")}
        </div>
      ) : (
        <UnregisteredRequestTable
          callers={data?.callers ?? []}
          isLoading={isLoading}
          currentPage={Math.floor(pageOffset / pageSize)}
          totalRecords={data?.total ?? 0}
          pageSizeLimit={pageSize}
          onSelect={setSelected}
          onNextPage={() => setPageOffset(pageOffset + pageSize)}
          onPrevPage={() => setPageOffset(Math.max(0, pageOffset - pageSize))}
          onPageChange={(page) => setPageOffset(page * pageSize)}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPageOffset(0);
          }}
        />
      )}

      <UnregisteredRequestDialog caller={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
