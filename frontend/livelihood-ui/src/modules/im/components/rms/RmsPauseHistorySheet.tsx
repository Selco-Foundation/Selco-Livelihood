import { extractApiErrorMessage, translateOr, useTranslate } from "@/shared";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, Skeleton } from "@/ui";
import { useRmsPauseHistory } from "../../hooks/use-rms-pause";
import type { PauseHistoryEntry } from "../../types/rms-pause";
import { formatEpochToDate } from "../../utils/date-format";
import { parseInstant } from "../../utils/rms-pause";

interface RmsPauseHistorySheetProps {
  facilityId: string | null;
  facilityName?: string;
  onClose: () => void;
}

function formatInstant(value: PauseHistoryEntry["changedAt"]): string {
  const date = parseInstant(value);
  return date ? formatEpochToDate(date.getTime()) : "-";
}

/** Every change to one end user's RMS auto-generation: who, when, old and new status. */
export function RmsPauseHistorySheet({ facilityId, facilityName, onClose }: RmsPauseHistorySheetProps) {
  const { t } = useTranslate();
  const { data, isLoading, isError, error } = useRmsPauseHistory(facilityId);

  const statusLabel = (status: PauseHistoryEntry["oldStatus"]) =>
    status === "PAUSED"
      ? translateOr(t, "RMS_STATUS_DISABLED", "Disabled")
      : translateOr(t, "RMS_STATUS_ACTIVE", "Active");

  return (
    <Sheet open={facilityId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{translateOr(t, "RMS_HISTORY_TITLE", "RMS auto-generation history")}</SheetTitle>
          <SheetDescription>{facilityName ? `${facilityName} (${facilityId})` : facilityId}</SheetDescription>
        </SheetHeader>

        <div className="space-y-3 px-4 pb-6">
          {isLoading ? <Skeleton className="h-32 w-full" /> : null}
          {isError ? (
            <p className="text-sm text-destructive">
              {extractApiErrorMessage(error) ?? translateOr(t, "RMS_HISTORY_FETCH_FAILED", "Failed to load history")}
            </p>
          ) : null}
          {!isLoading && !isError && (data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {translateOr(t, "RMS_HISTORY_EMPTY", "No changes recorded yet")}
            </p>
          ) : null}
          {(data ?? []).map((entry) => (
            <div key={entry.id} className="space-y-1 rounded-md border border-border p-3 text-sm">
              <div className="font-semibold text-ink-950">
                {statusLabel(entry.oldStatus)} → {statusLabel(entry.newStatus)}
                {entry.newPausedUntil
                  ? ` ${translateOr(t, "RMS_UNTIL", "until")} ${formatInstant(entry.newPausedUntil)}`
                  : ""}
              </div>
              <div className="text-ink-600">
                {entry.changedByName ?? entry.changedBy ?? "-"} · {formatInstant(entry.changedAt)}
              </div>
              {entry.reason ? <div className="text-ink-600">{entry.reason}</div> : null}
            </div>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
