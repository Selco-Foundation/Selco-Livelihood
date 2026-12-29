import { translateOr, useTranslate } from "@/shared";
import { Badge } from "@/ui";
import type { ReactNode } from "react";
import type { AssessmentForm } from "../../types/assessment-form";
import { countForm } from "../../utils/assessment-form";
import { AssessmentFormStatusBadge } from "./AssessmentFormStatusBadge";

/** Bar above the form: status, version, counts on the left; the page's buttons on the right. */
export function FormHeaderBar({ form, actions }: Readonly<{ form: AssessmentForm; actions?: ReactNode }>) {
  const { t } = useTranslate();
  const counts = countForm(form);
  const parts = [
    `${counts.sections} ${translateOr(t, "ES_PM_ASSESSMENT_SECTIONS_LOWER", "sections")}`,
    `${counts.shown} ${translateOr(t, "ES_PM_ASSESSMENT_QUESTIONS_ON", "questions on")}`,
    `${counts.required} ${translateOr(t, "ES_PM_ASSESSMENT_REQUIRED_LOWER", "required")}`,
  ];
  if (form.usedInPlans > 0) {
    parts.push(`${translateOr(t, "ES_PM_ASSESSMENT_USED_IN", "used in")} ${form.usedInPlans} ${translateOr(t, "ES_PM_ASSESSMENT_PLANS_LOWER", "plan(s)")}`);
  }

  return (
    <div className="livelihood-card flex flex-wrap items-center justify-between gap-3 px-6 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <AssessmentFormStatusBadge status={form.status} />
        <Badge variant="neutral">v{form.version}</Badge>
        <span className="text-sm text-ink-600">{parts.join(" · ")}</span>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </div>
  );
}
