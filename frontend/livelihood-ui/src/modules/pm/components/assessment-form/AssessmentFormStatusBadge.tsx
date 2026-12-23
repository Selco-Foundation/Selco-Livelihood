import { translateOr, useTranslate } from "@/shared";
import { Badge } from "@/ui";
import type { FormStatus } from "../../types/assessment-form";

/** Published = green chip, Draft = grey chip (same meaning as Draft on My Projects). */
export function AssessmentFormStatusBadge({ status }: Readonly<{ status: FormStatus }>) {
  const { t } = useTranslate();
  return status === "PUBLISHED" ? (
    <Badge variant="success">{translateOr(t, "ES_PM_ASSESSMENT_STATUS_PUBLISHED", "Published")}</Badge>
  ) : (
    <Badge variant="neutral">{translateOr(t, "ES_PM_ASSESSMENT_STATUS_DRAFT", "Draft")}</Badge>
  );
}
