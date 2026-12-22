import { translateOr, useTranslate } from "@/shared";
import { Notice } from "@/ui";

interface IngestionStatusBlocksProps {
  /** The owning ingestion hook's current status. */
  status: string;
  errorMessage?: string;
  /** Render as advice rather than a fault: amber, not red. Set when the server answered 4xx —
   *  it is telling the Project Manager what to change, and red reads as "the app is broken". */
  isGuidance?: boolean;
  /** Tighter type and padding, for the per-solution cards in the Template step. */
  compact?: boolean;
}

/**
 * The "something went wrong" block shared by every ingestion surface — the two wizard upload
 * panels and each Template-step solution card. Validation-errors-in-the-file is surfaced by the
 * Preview button next to this instead, since it's the same file either way.
 */
export function IngestionStatusBlocks({
  status,
  errorMessage,
  isGuidance = false,
  compact = false,
}: Readonly<IngestionStatusBlocksProps>) {
  const { t } = useTranslate();
  const compactClass = compact ? "w-full px-3 py-2 text-left text-xs" : undefined;

  if (status !== "error") {
    return null;
  }

  // Warning (amber) rather than error (red): nothing has gone wrong, there is just nothing to
  // download or upload until the Project Manager changes something.
  return (
    <Notice
      variant={isGuidance ? "warning" : "error"}
      className={compactClass}
      role={isGuidance ? "status" : "alert"}
    >
      <p className="min-w-0 wrap-anywhere font-medium">
        {errorMessage ?? translateOr(t, "ES_PM_ACTION_FAILED", "Something went wrong. Please try again.")}
      </p>
    </Notice>
  );
}
