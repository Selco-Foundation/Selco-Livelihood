import { translateOr, useTranslate } from "@/shared";
import type { AssessmentForm } from "../../types/assessment-form";

interface FormTitleCardProps {
  form: AssessmentForm;
  onExpandAll: () => void;
  onCollapseAll: () => void;
}

/** Form name and description, with Expand all / Collapse all for the sections. */
export function FormTitleCard({ form, onExpandAll, onCollapseAll }: Readonly<FormTitleCardProps>) {
  const { t } = useTranslate();
  return (
    <div className="livelihood-card overflow-hidden">
      <div className="h-2 bg-brand-primary" aria-hidden="true" />
      <div className="space-y-2 px-6 py-5">
        <h2 className="text-2xl font-semibold text-ink-950">{form.name}</h2>
        {form.description ? <p className="text-sm text-ink-600">{form.description}</p> : null}
        {form.base ? (
          <p className="text-sm text-ink-600">
            {translateOr(t, "ES_PM_ASSESSMENT_COPY_OF", "Copy of")} {form.base.name} v{form.base.version}
          </p>
        ) : null}
        <div className="flex gap-4 pt-2">
          <button type="button" className="livelihood-link-button" onClick={onExpandAll}>
            {translateOr(t, "ES_PM_ASSESSMENT_EXPAND_ALL", "Expand all sections")}
          </button>
          <button type="button" className="livelihood-link-button" onClick={onCollapseAll}>
            {translateOr(t, "ES_PM_ASSESSMENT_COLLAPSE_ALL", "Collapse all")}
          </button>
        </div>
      </div>
    </div>
  );
}
