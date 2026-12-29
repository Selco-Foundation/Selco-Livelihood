import { translateOr, useTranslate } from "@/shared";
import { Button, Input } from "@/ui";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import type { Dispatch } from "react";
import type { AssessmentForm, FormSection } from "../../types/assessment-form";
import { type BuilderAction, canMoveSection, isFixedSection, FIXED_LAST_SECTION } from "../../utils/form-builder";
import { QuestionCard } from "./QuestionCard";
import { QuestionEditor } from "./QuestionEditor";

/** Builder props: present only when the form is a draft being edited. */
export interface SectionBuilder {
  selectedId: string | null;
  dispatch: Dispatch<BuilderAction>;
  onDeleteQuestion: (questionId: string) => void;
}

interface FormSectionCardProps {
  form: AssessmentForm;
  section: FormSection;
  index: number;
  open: boolean;
  onToggle: () => void;
  builder?: SectionBuilder;
}

/** A section, in its own pale green panel (Primary_25) so sections stand apart: "Section 2 of 10" line with the open/close arrow, the title card, then its question cards. */
export function FormSectionCard({ form, section, index, open, onToggle, builder }: Readonly<FormSectionCardProps>) {
  const { t } = useTranslate();
  const tr = (key: string, fallback: string) => translateOr(t, key, fallback);
  const shown = section.questions.filter((question) => question.shown).length;
  const contentId = `section-${section.code}`;
  const fixed = isFixedSection(section.code);
  const optionLabels: [string, string] = [`${tr("ES_PM_ASSESSMENT_OPTION", "Option")} 1`, `${tr("ES_PM_ASSESSMENT_OPTION", "Option")} 2`];
  // Nothing can come after Review & submit.
  const canAddSectionAfter = section.code !== FIXED_LAST_SECTION;
  const lastQuestionId = section.questions[section.questions.length - 1]?.id;

  const addLinks = (afterQuestionId?: string) =>
    builder ? (
      <div className="flex flex-wrap gap-6 px-1">
        <button
          type="button"
          className="livelihood-link-button"
          onClick={() => builder.dispatch({ type: "addQuestion", sectionCode: section.code, afterQuestionId, optionLabels })}
        >
          + {tr("ES_PM_ASSESSMENT_ADD_QUESTION", "Add question")}
        </button>
        {canAddSectionAfter ? (
          <button
            type="button"
            className="livelihood-link-button"
            onClick={() => builder.dispatch({ type: "addSection", afterSectionCode: section.code, title: "" })}
          >
            + {tr("ES_PM_ASSESSMENT_ADD_SECTION", "Add section")}
          </button>
        ) : null}
      </div>
    ) : null;

  return (
    <section
      className="space-y-3 rounded-[16px] border border-primary-50 bg-accent p-4 md:p-5"
      aria-labelledby={`${contentId}-title`} data-section-code={section.code}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold text-ink-950">
          {tr("ES_PM_ASSESSMENT_SECTION", "Section")} {index + 1} {tr("ES_PM_ASSESSMENT_OF", "of")} {form.sections.length}
        </span>
        <span className="text-sm text-ink-600">
          {shown} {tr("ES_PM_ASSESSMENT_OF", "of")} {section.questions.length} {tr("ES_PM_ASSESSMENT_QUESTIONS_ON", "questions on")}
        </span>
        <span className="flex-1" />
        {builder ? (
          <>
            {fixed ? null : (
              <>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={tr("ES_PM_ASSESSMENT_MOVE_SECTION_UP", "Move section up")}
                  title={tr("ES_PM_ASSESSMENT_MOVE_SECTION_UP", "Move section up")}
                  disabled={!canMoveSection(form, section.code, -1)}
                  onClick={() => builder.dispatch({ type: "moveSection", sectionCode: section.code, direction: -1 })}
                >
                  <ArrowUp />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={tr("ES_PM_ASSESSMENT_MOVE_SECTION_DOWN", "Move section down")}
                  title={tr("ES_PM_ASSESSMENT_MOVE_SECTION_DOWN", "Move section down")}
                  disabled={!canMoveSection(form, section.code, 1)}
                  onClick={() => builder.dispatch({ type: "moveSection", sectionCode: section.code, direction: 1 })}
                >
                  <ArrowDown />
                </Button>
              </>
            )}
            {section.questions.some((question) => !question.locked) ? (
              <>
                <button
                  type="button"
                  className="livelihood-link-button"
                  onClick={() => builder.dispatch({ type: "setSectionRequired", sectionCode: section.code, required: true })}
                >
                  {tr("ES_PM_ASSESSMENT_MAKE_ALL_REQUIRED", "Make all required")}
                </button>
                <button
                  type="button"
                  className="livelihood-link-button"
                  onClick={() => builder.dispatch({ type: "setSectionRequired", sectionCode: section.code, required: false })}
                >
                  {tr("ES_PM_ASSESSMENT_MAKE_ALL_OPTIONAL", "Make all optional")}
                </button>
              </>
            ) : null}
            {!fixed && section.questions.length === 0 ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => builder.dispatch({ type: "deleteSection", sectionCode: section.code })}
              >
                <Trash2 />
                {tr("ES_PM_ASSESSMENT_DELETE_SECTION", "Delete section")}
              </Button>
            ) : null}
          </>
        ) : null}
        <button
          type="button"
          className="livelihood-link-button gap-1"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={onToggle}
        >
          {open ? tr("ES_PM_ASSESSMENT_COLLAPSE", "Collapse") : tr("ES_PM_ASSESSMENT_EXPAND", "Expand")}
          {open ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
        </button>
      </div>
      <div className="livelihood-card border-l-4 border-l-brand-primary px-6 py-4">
        {builder ? (
          <Input
            id={`${contentId}-title`}
            className="h-10 text-lg font-semibold md:text-lg"
            value={section.title}
            placeholder={tr("ES_PM_ASSESSMENT_SECTION_TITLE", "Section title")}
            aria-label={`${tr("ES_PM_ASSESSMENT_SECTION_TITLE", "Section title")} ${index + 1}`}
            onChange={(event) => builder.dispatch({ type: "setSectionTitle", sectionCode: section.code, title: event.target.value })}
          />
        ) : (
          <h3 id={`${contentId}-title`} className="livelihood-group-title">
            {section.title || tr("ES_PM_ASSESSMENT_UNTITLED_SECTION", "Untitled section")}
          </h3>
        )}
      </div>
      {open ? (
        <div id={contentId} className="space-y-3">
          {section.questions.length === 0 ? (
            <p className="text-sm text-ink-600">{tr("ES_PM_ASSESSMENT_NO_QUESTIONS", "No questions in this section yet.")}</p>
          ) : (
            section.questions.map((question) =>
              builder?.selectedId === question.id ? (
                <div key={question.id} className="space-y-3">
                  <article
                    className="livelihood-card border-l-4 border-l-brand-primary px-6 py-5 shadow-active"
                    data-question-id={question.id}
                    aria-label={`${question.id} ${question.label}`}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-medium text-ink-600">{question.id}</span>
                      <button
                        type="button"
                        className="livelihood-link-button"
                        onClick={() => builder.dispatch({ type: "select", questionId: null })}
                      >
                        {tr("ES_PM_ASSESSMENT_DONE", "Done")}
                      </button>
                    </div>
                    <QuestionEditor form={form} question={question} dispatch={builder.dispatch} onDelete={builder.onDeleteQuestion} />
                  </article>
                  {/* The last question's links would repeat the ones at the bottom of the section. */}
                  {question.id === lastQuestionId ? null : addLinks(question.id)}
                </div>
              ) : (
                <QuestionCard
                  key={question.id}
                  form={form}
                  question={question}
                  onEdit={builder ? () => builder.dispatch({ type: "select", questionId: question.id }) : undefined}
                />
              ),
            )
          )}
        </div>
      ) : null}
      {/* At the bottom of every section, open or collapsed, so a section can always be added. */}
      {addLinks()}
    </section>
  );
}
