import { translateOr, useTranslate } from "@/shared";
import { Badge, Skeleton } from "@/ui";
import { Link } from "@tanstack/react-router";
import type { AssessmentFormSummary } from "../../types/assessment-form";
import { formatDate } from "../../utils/format-date";
import { pmAssessmentFormPath } from "../../utils/paths";
import { AssessmentFormStatusBadge } from "./AssessmentFormStatusBadge";

interface AssessmentFormsTableProps {
  forms: AssessmentFormSummary[];
  isLoading: boolean;
  /** "Customise a copy" on published rows. */
  onCopy?: (form: AssessmentFormSummary) => void;
  copyDisabled?: boolean;
}

export function AssessmentFormsTable({ forms, isLoading, onCopy, copyDisabled }: Readonly<AssessmentFormsTableProps>) {
  const { t } = useTranslate();

  const columns = [
    { key: "form", label: translateOr(t, "ES_PM_ASSESSMENT_FORM", "Form") },
    { key: "version", label: translateOr(t, "ES_PM_ASSESSMENT_VERSION", "Version") },
    { key: "status", label: translateOr(t, "ES_PM_STATUS", "Status") },
    { key: "sections", label: translateOr(t, "ES_PM_ASSESSMENT_SECTIONS", "Sections") },
    { key: "questions", label: translateOr(t, "ES_PM_ASSESSMENT_QUESTIONS", "Questions") },
    { key: "usedInPlans", label: translateOr(t, "ES_PM_ASSESSMENT_USED_IN_PLANS", "Used in plans") },
    { key: "updated", label: translateOr(t, "ES_PM_ASSESSMENT_UPDATED", "Updated") },
    { key: "actions", label: "" },
  ] as const;

  if (isLoading) {
    return (
      <div className="livelihood-card p-6">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (forms.length === 0) {
    return (
      <div className="livelihood-card px-6 py-16 text-center text-sm text-muted-foreground">
        {translateOr(t, "ES_PM_ASSESSMENT_NO_FORMS", "No assessment forms yet")}
      </div>
    );
  }

  const ofText = translateOr(t, "ES_PM_ASSESSMENT_OF", "of");

  return (
    <div className="livelihood-card livelihood-table-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="livelihood-table min-w-[900px]">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key}>{column.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {forms.map((form) => (
              <tr key={`${form.formCode}-${form.version}`}>
                <td className="max-w-[360px]">
                  <div className="flex items-center gap-2">
                    <Link
                      to={pmAssessmentFormPath()}
                      search={{ formCode: form.formCode, version: form.version }}
                      className="font-medium hover:text-primary hover:underline"
                    >
                      {form.name}
                    </Link>
                    {form.isDefault ? (
                      <Badge variant="neutral">{translateOr(t, "ES_PM_ASSESSMENT_DEFAULT", "Default")}</Badge>
                    ) : null}
                  </div>
                  <div className="line-clamp-2 text-ink-600">
                    {form.base
                      ? `${translateOr(t, "ES_PM_ASSESSMENT_COPY_OF", "Copy of")} ${form.base.name} v${form.base.version}`
                      : form.description}
                  </div>
                </td>
                <td>v{form.version}</td>
                <td>
                  <AssessmentFormStatusBadge status={form.status} />
                </td>
                <td>{form.sectionCount}</td>
                <td>
                  {form.shownQuestionCount}{" "}
                  <span className="text-ink-600">
                    {ofText} {form.questionCount}
                  </span>
                </td>
                <td>{form.usedInPlans}</td>
                <td>{formatDate(form.lastModifiedTime)}</td>
                <td>
                  <div className="flex items-center justify-end gap-4 whitespace-nowrap">
                    <Link
                      to={pmAssessmentFormPath()}
                      search={{ formCode: form.formCode, version: form.version }}
                      className="livelihood-link-button"
                    >
                      {form.status === "DRAFT" ? translateOr(t, "ES_PM_ASSESSMENT_EDIT", "Edit") : translateOr(t, "ES_PM_ASSESSMENT_VIEW", "View")}
                    </Link>
                    {onCopy && form.status === "PUBLISHED" ? (
                      <button type="button" className="livelihood-link-button" disabled={copyDisabled} onClick={() => onCopy(form)}>
                        {translateOr(t, "ES_PM_ASSESSMENT_CUSTOMISE_COPY", "Customise a copy")}
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
