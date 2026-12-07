import { translateOr, useTranslate } from "@/shared";
import { Info } from "lucide-react";
import { formatEpochToDate } from "../../utils/date-format";

/** Tells the PoC the chosen end user is already paused, until when and why. */
export function RmsPausedNotice({ pausedUntil, reason }: Readonly<{ pausedUntil: Date | null; reason?: string }>) {
  const { t } = useTranslate();
  return (
    <div className="flex items-start gap-2 rounded-md bg-warning px-4 py-3 text-sm text-ink-950">
      <Info className="mt-0.5 size-4 shrink-0 text-warning-foreground" aria-hidden="true" />
      <span>
        {translateOr(t, "RMS_ALREADY_PAUSED", "RMS is already paused for this end user until")}{" "}
        {pausedUntil ? formatEpochToDate(pausedUntil.getTime()) : "-"}
        {reason ? ` (${reason})` : ""}.
      </span>
    </div>
  );
}
