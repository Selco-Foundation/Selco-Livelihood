import { extractApiErrorMessage, translateOr, useTranslate } from "@/shared";
import { Skeleton } from "@/ui";
import { useRmsPauseHistory } from "../../hooks/use-rms-pause";
import type { PauseHistoryEntry } from "../../types/rms-pause";
import { formatEpochToDate } from "../../utils/date-format";
import { parseInstant } from "../../utils/rms-pause";

function formatInstant(value: PauseHistoryEntry["changedAt"]): string {
  const date = parseInstant(value);
  return date ? formatEpochToDate(date.getTime()) : "-";
}

/** Every change to one end user's RMS auto-generation: old → new status, who, when and why. */
export function RmsPauseHistory({ facilityId }: Readonly<{ facilityId: string }>) {
  const { t } = useTranslate();
  const { data, isLoading, isError, error } = useRmsPauseHistory(facilityId);

  const statusLabel = (status: PauseHistoryEntry["oldStatus"]) =>
    status === "PAUSED" ? translateOr(t, "RMS_STATUS_PAUSED", "Paused") : translateOr(t, "RMS_STATUS_ACTIVE", "Active");

  return (
    <div className="space-y-2 border-t border-border pt-4">
      <h3 className="text-sm font-semibold text-ink-950">{translateOr(t, "RMS_HISTORY", "History")}</h3>
      {isLoading ? <Skeleton className="h-16 w-full" /> : null}
      {isError ? (
        <p className="text-sm text-destructive">
          {extractApiErrorMessage(error) ?? translateOr(t, "RMS_HISTORY_FETCH_FAILED", "Failed to load history")}
        </p>
      ) : null}
      {!isLoading && !isError && (data ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">{translateOr(t, "RMS_HISTORY_EMPTY", "No changes recorded yet")}</p>
      ) : null}
      <ul className="space-y-1.5 text-sm">
        {(data ?? []).map((entry) => (
          <li key={entry.id} className="text-ink-600">
            <span className="text-ink-950">
              {statusLabel(entry.oldStatus)} → {statusLabel(entry.newStatus)}
              {entry.newPausedUntil
                ? ` ${translateOr(t, "RMS_UNTIL", "until")} ${formatInstant(entry.newPausedUntil)}`
                : ""}
            </span>
            {" · "}
            {entry.changedByName ?? entry.changedBy ?? "-"} · {formatInstant(entry.changedAt)}
            {entry.reason ? ` · ${entry.reason}` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}
