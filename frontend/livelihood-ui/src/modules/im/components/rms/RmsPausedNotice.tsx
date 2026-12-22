import { translateOr, useTranslate } from "@/shared";
import { Notice } from "@/ui";
import { formatEpochToDate } from "../../utils/date-format";

/** Tells the PoC the chosen end user is already paused, until when and why. */
export function RmsPausedNotice({ pausedUntil, reason }: Readonly<{ pausedUntil: Date | null; reason?: string }>) {
  const { t } = useTranslate();
  return (
    <Notice variant="warning">
      <span>
        {translateOr(t, "RMS_ALREADY_PAUSED", "RMS is already paused for this end user until")}{" "}
        {pausedUntil ? formatEpochToDate(pausedUntil.getTime()) : "-"}
        {reason ? ` (${reason})` : ""}.
      </span>
    </Notice>
  );
}
