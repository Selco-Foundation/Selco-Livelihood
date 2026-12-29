import { translateOr, useTranslate } from "@/shared";
import { Input } from "@/ui";
import type { AssessmentForm } from "../../types/assessment-form";

interface FormTitleCardProps {
  form: AssessmentForm;
  /** Builder only: edits the name and description. */
  onChange?: (text: { name?: string; description?: string }) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
}

/** Form name and description, with Expand all / Collapse all for the sections. */
export function FormTitleCard({ form, onChange, onExpandAll, onCollapseAll }: Readonly<FormTitleCardProps>) {
  const { t } = useTranslate();
  return (
    <div className="livelihood-card overflow-hidden">
      <div className="h-2 bg-brand-primary" aria-hidden="true" />
      <div className="space-y-2 px-6 py-5">
        {onChange ? (
          <>
            <Input
              data-form-name
              className="h-11 text-xl font-semibold md:text-xl"
              value={form.name}
              placeholder={translateOr(t, "ES_PM_ASSESSMENT_FORM_NAME", "Form name")}
              aria-label={translateOr(t, "ES_PM_ASSESSMENT_FORM_NAME", "Form name")}
              onChange={(event) => onChange({ name: event.target.value })}
            />
            <textarea
              className="livelihood-field block min-h-[64px] w-full px-3 py-2"
              value={form.description}
              placeholder={translateOr(t, "ES_PM_ASSESSMENT_FORM_DESCRIPTION", "Form description")}
              aria-label={translateOr(t, "ES_PM_ASSESSMENT_FORM_DESCRIPTION", "Form description")}
              onChange={(event) => onChange({ description: event.target.value })}
            />
          </>
        ) : (
          <>
            <h2 className="text-2xl font-semibold text-ink-950">{form.name}</h2>
            {form.description ? <p className="text-sm text-ink-600">{form.description}</p> : null}
          </>
        )}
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
