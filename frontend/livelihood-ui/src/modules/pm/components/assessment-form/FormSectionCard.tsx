import { translateOr, useTranslate } from "@/shared";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { AssessmentForm, FormSection } from "../../types/assessment-form";
import { QuestionCard } from "./QuestionCard";

interface FormSectionCardProps {
  form: AssessmentForm;
  section: FormSection;
  index: number;
  open: boolean;
  onToggle: () => void;
}

/** A section: "Section 2 of 10" line with the open/close arrow, the title card, then its question cards. */
export function FormSectionCard({ form, section, index, open, onToggle }: Readonly<FormSectionCardProps>) {
  const { t } = useTranslate();
  const shown = section.questions.filter((question) => question.shown).length;
  const contentId = `section-${section.code}`;

  return (
    <section className="space-y-3" aria-labelledby={`${contentId}-title`}>
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold text-ink-950">
          {translateOr(t, "ES_PM_ASSESSMENT_SECTION", "Section")} {index + 1} {translateOr(t, "ES_PM_ASSESSMENT_OF", "of")}{" "}
          {form.sections.length}
        </span>
        <span className="text-sm text-ink-600">
          {shown} {translateOr(t, "ES_PM_ASSESSMENT_OF", "of")} {section.questions.length}{" "}
          {translateOr(t, "ES_PM_ASSESSMENT_QUESTIONS_ON", "questions on")}
        </span>
        <span className="flex-1" />
        <button
          type="button"
          className="livelihood-link-button gap-1"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={onToggle}
        >
          {open ? translateOr(t, "ES_PM_ASSESSMENT_COLLAPSE", "Collapse") : translateOr(t, "ES_PM_ASSESSMENT_EXPAND", "Expand")}
          {open ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
        </button>
      </div>
      <div className="livelihood-card border-l-4 border-l-brand-primary px-6 py-4">
        <h3 id={`${contentId}-title`} className="livelihood-group-title">
          {section.title || translateOr(t, "ES_PM_ASSESSMENT_UNTITLED_SECTION", "Untitled section")}
        </h3>
      </div>
      {open ? (
        <div id={contentId} className="space-y-3">
          {section.questions.length === 0 ? (
            <p className="text-sm text-ink-600">{translateOr(t, "ES_PM_ASSESSMENT_NO_QUESTIONS", "No questions in this section yet.")}</p>
          ) : (
            section.questions.map((question) => <QuestionCard key={question.id} form={form} question={question} />)
          )}
        </div>
      ) : null}
    </section>
  );
}
