import { translateOr, useTranslate } from "@/shared";
import { ClipboardList } from "lucide-react";
import type { ComplaintDetailsData } from "../../types/incident-details";
import { translateDetailValue } from "../../utils/complaint-details";
import { FormSectionCard } from "../create/FormSectionCard";

interface ComplaintSummarySectionProps {
  complaintDetails: ComplaintDetailsData;
}

export function ComplaintSummarySection({
  complaintDetails,
}: ComplaintSummarySectionProps) {
  const { t } = useTranslate();

  return (
    <FormSectionCard
      icon={ClipboardList}
      title={translateOr(t, "CS_HEADER_TICKET_DETAILS", "Ticket Details")}
      divider
    >
      {/* Figma: the second column starts at about 37.5% of the card (158px + 240px gap of 1064px). */}
      <dl className="grid gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,5fr)]">
        {complaintDetails.rows.map((row) => (
          <div key={row.labelKey} className="min-w-0 space-y-1">
            <dt className="text-sm font-normal text-ink-600">
              {translateOr(t, row.labelKey, row.labelFallback ?? row.labelKey)}
            </dt>
            <dd className="text-sm font-medium break-words whitespace-pre-line text-ink-950">
              {translateDetailValue(row.value, t)}
            </dd>
          </div>
        ))}
      </dl>
    </FormSectionCard>
  );
}
