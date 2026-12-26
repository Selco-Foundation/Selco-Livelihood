import { translateOr, useTranslate } from "@/shared";
import { Badge, RequiredMark } from "@/ui";
import { Lock } from "lucide-react";
import type { AssessmentForm, FormQuestion } from "../../types/assessment-form";
import { describeRule, questionsUsing } from "../../utils/assessment-form";
import { QuestionControlPreview } from "./QuestionControlPreview";

interface QuestionCardProps {
  form: AssessmentForm;
  question: FormQuestion;
  /** Builder only: opens the question's editor. */
  onEdit?: () => void;
}

/** One question in read mode: text, help, image, input preview and its chips. */
export function QuestionCard({ form, question, onEdit }: Readonly<QuestionCardProps>) {
  const { t } = useTranslate();
  const translate = (key: string, fallback: string) => translateOr(t, key, fallback);
  const ruleText = question.rule ? describeRule(form, question.rule, translate) : "";
  const usedByShown = question.shown
    ? []
    : questionsUsing(form, question.id).filter((id) => form.sections.some((s) => s.questions.some((q) => q.id === id && q.shown)));

  return (
    <article
      className={
        onEdit
          ? "livelihood-card cursor-pointer space-y-3 px-6 py-5 transition-colors hover:border-primary-100"
          : "livelihood-card space-y-3 px-6 py-5"
      }
      data-question-id={question.id}
      aria-label={`${question.id} ${question.label}`}
      onClick={onEdit}
    >
      <div className={question.shown ? "space-y-3" : "space-y-3 opacity-60"}>
        <div className="space-y-1">
          <h4 className="text-base font-medium text-ink-950">
            {question.label || (
              <span className="text-muted-foreground italic">
                {translate("ES_PM_ASSESSMENT_UNTITLED_QUESTION", "Untitled question")}
              </span>
            )}
            {question.required ? <RequiredMark /> : null}
          </h4>
          {question.helpText ? <p className="text-sm text-ink-600">{question.helpText}</p> : null}
        </div>
        {question.image ? <img src={question.image} alt="" className="max-h-48 rounded-lg border border-border" /> : null}
        <QuestionControlPreview question={question} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="neutral">{question.id}</Badge>
        {question.locked ? (
          <Badge variant="neutral">
            <Lock aria-hidden="true" />
            {translate("ES_PM_ASSESSMENT_LOCKED", "Locked")}
          </Badge>
        ) : null}
        {question.shown ? null : <Badge variant="neutral">{translate("ES_PM_ASSESSMENT_NOT_SHOWN", "Not shown")}</Badge>}
        {ruleText ? (
          <Badge variant="info" className="h-auto min-h-6 whitespace-normal" title={ruleText}>
            {ruleText}
          </Badge>
        ) : null}
        {onEdit ? (
          <button
            type="button"
            className="livelihood-link-button ml-auto"
            onClick={(event) => {
              event.stopPropagation();
              onEdit();
            }}
          >
            {translate("ES_PM_ASSESSMENT_EDIT", "Edit")}
          </button>
        ) : null}
        {usedByShown.length > 0 ? (
          <Badge variant="warning">
            {translate("ES_PM_ASSESSMENT_OFF_BUT_USED", "Off, but these use it:")} {usedByShown.join(", ")}
          </Badge>
        ) : null}
      </div>
    </article>
  );
}
