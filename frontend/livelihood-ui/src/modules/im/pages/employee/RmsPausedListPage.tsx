import {
  contextPath,
  employeeHomePath,
  extractApiErrorMessage,
  translateOr,
  useAuthStore,
  useBoundaryHierarchy,
  useTranslate,
} from "@/shared";
import { Badge, Button, Pagination, SearchableSelect, Skeleton, TopBar } from "@/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import { PauseCircle } from "lucide-react";
import { useState } from "react";
import { IM_ROUTES } from "../../constants/routes";
import { usePausedFacilities, usePocStateCodes } from "../../hooks/use-rms-pause";
import type { PausedFacilityFilters } from "../../types/rms-pause";
import { canManageRmsPause } from "../../utils/access";
import { formatEpochToDate } from "../../utils/date-format";
import { childCodes, parentCode, parseInstant } from "../../utils/rms-pause";

const DEFAULT_PAGE_SIZE = 10;

/** Program PoC landing page: paused end users in their state, filtered by State/District/Block. */
export function RmsPausedListPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const pocStates = usePocStateCodes();
  const { data: hierarchy } = useBoundaryHierarchy();

  const defaultState = pocStates.length === 1 ? pocStates[0] : "";
  const [state, setState] = useState(defaultState);
  const [district, setDistrict] = useState("");
  const [block, setBlock] = useState("");
  const [applied, setApplied] = useState<PausedFacilityFilters>({ state: [], district: [], block: [] });
  const [pageOffset, setPageOffset] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  // Until the PoC searches, show every paused end user in their states.
  const filters: PausedFacilityFilters = applied.state.length > 0 ? applied : { state: pocStates, district: [], block: [] };
  const { data, isLoading, isError, error } = usePausedFacilities(filters, pageSize, pageOffset);

  if (!canManageRmsPause(user?.roles)) {
    return null;
  }

  const boundaryName = (code?: string) => (code ? translateOr(t, `BOUNDARY_${code}`, code) : "-");
  const toOptions = (codes: string[]) => codes.map((code) => ({ code, name: boundaryName(code) }));
  const pausePath = `/${contextPath()}${IM_ROUTES.rmsPause}`;

  function search() {
    setApplied({
      state: state ? [state] : pocStates,
      district: district ? [district] : [],
      block: block ? [block] : [],
    });
    setPageOffset(0);
  }

  function clear() {
    setState(defaultState);
    setDistrict("");
    setBlock("");
    setApplied({ state: [], district: [], block: [] });
    setPageOffset(0);
  }

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  function renderContent() {
    if (isLoading) {
      return (
        <div className="livelihood-card p-6">
          <Skeleton className="h-64 w-full" />
        </div>
      );
    }
    if (isError) {
      return (
        <div className="livelihood-card px-6 py-16 text-center text-sm text-destructive wrap-anywhere">
          {extractApiErrorMessage(error) ?? translateOr(t, "RMS_FETCH_FAILED", "Failed to load paused end users")}
        </div>
      );
    }
    if (items.length === 0) {
      return (
        <div className="livelihood-card px-6 py-16 text-center text-sm text-muted-foreground">
          {translateOr(t, "RMS_NO_PAUSED_END_USERS", "No end users have RMS paused")}
        </div>
      );
    }
    return (
      <div className="livelihood-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border">
                {[
                  translateOr(t, "FACILITY_END_USER_NAME", "End user"),
                  translateOr(t, "CS_END_USER_SITE_ID", "End user site ID"),
                  translateOr(t, "CS_DISTRICT", "District"),
                  translateOr(t, "RMS_PAUSED_UNTIL", "Paused until"),
                  translateOr(t, "RMS_PAUSED_BY", "Paused by"),
                  translateOr(t, "RMS_REASON", "Reason"),
                ].map((header) => (
                  <th key={header} className="px-5 py-3 text-left font-semibold text-ink-950">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => {
                const until = parseInstant(item.pausedUntil);
                const districtCode = parentCode(hierarchy?.blocks, parentCode(hierarchy?.facilities, item.boundaryCode));
                return (
                  <tr
                    key={item.facilityId}
                    className={"border-b border-border/70" + (index % 2 === 1 ? " bg-accent" : "")}
                  >
                    <td className="px-5 py-4 font-semibold">
                      <Link
                        to={pausePath}
                        search={{ facilityId: item.facilityId, boundaryCode: item.boundaryCode }}
                        className="text-primary hover:underline"
                      >
                        {item.facilityName || item.facilityId}
                      </Link>
                    </td>
                    <td className="px-5 py-4 text-foreground">{item.facilityId}</td>
                    <td className="px-5 py-4 text-foreground">{boundaryName(districtCode)}</td>
                    <td className="px-5 py-4">
                      <Badge variant="outline">{until ? formatEpochToDate(until.getTime()) : "-"}</Badge>
                    </td>
                    <td className="px-5 py-4 text-foreground">{item.pausedBy || "-"}</td>
                    <td className="px-5 py-4 text-foreground">{item.reason || "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <TopBar
        title={translateOr(t, "RMS_PAUSED_TITLE", "RMS paused end users")}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: translateOr(t, "RMS_SETTINGS_TITLE", "RMS settings") },
        ]}
        actions={
          <Button size="sm" onClick={() => void navigate({ to: pausePath })}>
            <PauseCircle aria-hidden="true" />
            {translateOr(t, "RMS_ACTION_PAUSE", "Pause RMS")}
          </Button>
        }
      />

      <div className="livelihood-card grid gap-4 p-5 md:grid-cols-[repeat(3,minmax(0,1fr))_auto] md:items-end">
        <SearchableSelect
          label={translateOr(t, "CS_STATE", "State")}
          value={state}
          options={toOptions(pocStates)}
          disabled={pocStates.length <= 1}
          onChange={(option) => {
            setState(option?.code ?? "");
            setDistrict("");
            setBlock("");
          }}
        />
        <SearchableSelect
          label={translateOr(t, "CS_DISTRICT", "District")}
          value={district}
          placeholder={translateOr(t, "RMS_ALL_DISTRICTS", "All districts")}
          options={toOptions(childCodes(hierarchy?.districts, state ? [state] : pocStates))}
          onChange={(option) => {
            setDistrict(option?.code ?? "");
            setBlock("");
          }}
        />
        <SearchableSelect
          label={translateOr(t, "CS_BLOCK", "Block")}
          value={block}
          placeholder={translateOr(t, "RMS_ALL_BLOCKS", "All blocks")}
          disabled={!district}
          options={toOptions(childCodes(hierarchy?.blocks, district ? [district] : []))}
          onChange={(option) => setBlock(option?.code ?? "")}
        />
        <div className="flex gap-2">
          <Button size="sm" onClick={search}>{translateOr(t, "CORE_COMMON_SEARCH", "Search")}</Button>
          <Button size="sm" variant="outline" onClick={clear}>
            {translateOr(t, "CORE_COMMON_CLEAR", "Clear")}
          </Button>
        </div>
      </div>

      {renderContent()}

      {total > 0 ? (
        <Pagination
          currentPage={Math.floor(pageOffset / pageSize)}
          totalRecords={total}
          pageSizeLimit={pageSize}
          onNextPage={() => setPageOffset(pageOffset + pageSize)}
          onPrevPage={() => setPageOffset(Math.max(0, pageOffset - pageSize))}
          onPageChange={(page) => setPageOffset(page * pageSize)}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPageOffset(0);
          }}
        />
      ) : null}
    </div>
  );
}
