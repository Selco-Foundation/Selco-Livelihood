import { employeeHomePath, extractApiErrorMessage, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Badge, Button, Checkbox, Skeleton, toast, TopBar } from "@/ui";
import { useState } from "react";
import { RmsDisableDialog } from "../../components/rms/RmsDisableDialog";
import { RmsPauseHistorySheet } from "../../components/rms/RmsPauseHistorySheet";
import { useManageRmsPause, useRmsEndUsers } from "../../hooks/use-rms-pause";
import type { RmsEndUserRow } from "../../types/rms-pause";
import { canManageRmsPause } from "../../utils/access";
import { formatEpochToDate } from "../../utils/date-format";
import { endOfDayIso, parseInstant } from "../../utils/rms-pause";

/** Program PoC: switch RMS auto-ticket generation off (until a date) and on for end users in their states. */
export function RmsSettingsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const { data: rows, isLoading, isError, error, hasJurisdiction } = useRmsEndUsers();
  const managePause = useManageRmsPause();

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showDisable, setShowDisable] = useState(false);
  const [historyFor, setHistoryFor] = useState<RmsEndUserRow | null>(null);

  if (!canManageRmsPause(user?.roles)) {
    return null;
  }

  const allRows = rows ?? [];
  const selectedRows = allRows.filter((row) => selected.has(row.facilityId));
  const allSelected = allRows.length > 0 && selectedRows.length === allRows.length;
  const boundaryName = (code?: string) => (code ? translateOr(t, `BOUNDARY_${code}`, code) : "-");

  function toggle(facilityId: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(facilityId);
      } else {
        next.delete(facilityId);
      }
      return next;
    });
  }

  function submit(changes: Parameters<typeof managePause.mutate>[0], successMessage: string) {
    managePause.mutate(changes, {
      onSuccess: () => {
        toast.success(successMessage);
        setSelected(new Set());
        setShowDisable(false);
      },
      onError: (mutationError) => {
        toast.error(
          extractApiErrorMessage(mutationError) ??
            translateOr(t, "RMS_UPDATE_FAILED", "Could not update RMS auto-generation"),
        );
      },
    });
  }

  function handleDisable(until: string, reason: string) {
    submit(
      selectedRows.map((row) => ({
        action: "PAUSE",
        facilityId: row.facilityId,
        facilityName: row.facilityName,
        pausedUntil: endOfDayIso(until),
        reason: reason || undefined,
      })),
      translateOr(t, "RMS_DISABLED_SUCCESS", "RMS auto-generation disabled"),
    );
  }

  function handleEnable() {
    submit(
      selectedRows.map((row) => ({ action: "RESUME", facilityId: row.facilityId })),
      translateOr(t, "RMS_ENABLED_SUCCESS", "RMS auto-generation enabled"),
    );
  }

  function statusCell(row: RmsEndUserRow) {
    const until = parseInstant(row.pause?.pausedUntil);
    if (!row.pause) {
      return <Badge variant="success">{translateOr(t, "RMS_STATUS_ACTIVE", "Active")}</Badge>;
    }
    return (
      <div className="space-y-1">
        <Badge variant="destructive">
          {translateOr(t, "RMS_STATUS_DISABLED_UNTIL", "Disabled until")}{" "}
          {until ? formatEpochToDate(until.getTime()) : "-"}
        </Badge>
        {row.pause.reason ? <div className="text-xs text-ink-600">{row.pause.reason}</div> : null}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <TopBar
        title={translateOr(t, "RMS_SETTINGS_TITLE", "RMS Settings")}
        description={translateOr(
          t,
          "RMS_SETTINGS_DESCRIPTION",
          "Switch RMS auto-generated tickets off and on for end users in your state.",
        )}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: translateOr(t, "RMS_SETTINGS_TITLE", "RMS Settings") },
        ]}
      />

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-ink-600">
          {selectedRows.length} {translateOr(t, "RMS_SELECTED_END_USERS", "selected")}
        </span>
        <Button
          variant="outline"
          disabled={selectedRows.length === 0 || managePause.isPending}
          onClick={() => setShowDisable(true)}
        >
          {translateOr(t, "RMS_ACTION_DISABLE", "Disable")}
        </Button>
        <Button disabled={selectedRows.length === 0 || managePause.isPending} onClick={handleEnable}>
          {translateOr(t, "RMS_ACTION_ENABLE", "Enable")}
        </Button>
      </div>

      {isLoading ? (
        <div className="livelihood-card p-6">
          <Skeleton className="h-64 w-full" />
        </div>
      ) : isError ? (
        <div className="livelihood-card px-6 py-16 text-center text-sm text-destructive wrap-anywhere">
          {extractApiErrorMessage(error) ?? translateOr(t, "RMS_FETCH_FAILED", "Failed to load end users")}
        </div>
      ) : !hasJurisdiction || allRows.length === 0 ? (
        <div className="livelihood-card px-6 py-16 text-center text-sm text-muted-foreground">
          {translateOr(t, "CS_NO_END_USER_SITES_FOUND", "No end user sites found")}
        </div>
      ) : (
        <div className="livelihood-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="w-10 px-5 py-3">
                    <Checkbox
                      aria-label={translateOr(t, "RMS_SELECT_ALL", "Select all")}
                      checked={allSelected}
                      onCheckedChange={(checked) =>
                        setSelected(checked === true ? new Set(allRows.map((row) => row.facilityId)) : new Set())
                      }
                    />
                  </th>
                  <th className="px-5 py-3 text-left font-semibold text-ink-950">
                    {translateOr(t, "FACILITY_END_USER_NAME", "End User Name")}
                  </th>
                  <th className="px-5 py-3 text-left font-semibold text-ink-950">
                    {translateOr(t, "CS_END_USER_SITE_ID", "End User Site ID")}
                  </th>
                  <th className="px-5 py-3 text-left font-semibold text-ink-950">
                    {translateOr(t, "CS_DISTRICT", "District")}
                  </th>
                  <th className="px-5 py-3 text-left font-semibold text-ink-950">
                    {translateOr(t, "CS_BLOCK", "Block")}
                  </th>
                  <th className="px-5 py-3 text-left font-semibold text-ink-950">
                    {translateOr(t, "RMS_AUTO_GENERATION", "RMS auto-generation")}
                  </th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {allRows.map((row, index) => (
                  <tr
                    key={row.facilityId}
                    className={"border-b border-border/70" + (index % 2 === 1 ? " bg-accent" : "")}
                  >
                    <td className="px-5 py-4">
                      <Checkbox
                        aria-label={row.facilityName ?? row.facilityId}
                        checked={selected.has(row.facilityId)}
                        onCheckedChange={(checked) => toggle(row.facilityId, checked === true)}
                      />
                    </td>
                    <td className="px-5 py-4 font-semibold text-foreground">{row.facilityName || "-"}</td>
                    <td className="px-5 py-4 text-foreground">{row.facilityId}</td>
                    <td className="px-5 py-4 text-foreground">{boundaryName(row.districtCode)}</td>
                    <td className="px-5 py-4 text-foreground">{boundaryName(row.blockCode)}</td>
                    <td className="px-5 py-4">{statusCell(row)}</td>
                    <td className="px-5 py-4 text-right">
                      <Button variant="link" size="sm" onClick={() => setHistoryFor(row)}>
                        {translateOr(t, "RMS_HISTORY", "History")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <RmsDisableDialog
        open={showDisable}
        count={selectedRows.length}
        isSubmitting={managePause.isPending}
        onOpenChange={setShowDisable}
        onConfirm={handleDisable}
      />
      <RmsPauseHistorySheet
        facilityId={historyFor?.facilityId ?? null}
        facilityName={historyFor?.facilityName}
        onClose={() => setHistoryFor(null)}
      />
    </div>
  );
}
