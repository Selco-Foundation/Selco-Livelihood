import { translateOr, useTranslate } from "@/shared";
import { Button, RequiredMark, Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/ui";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AssessmentForm } from "../../types/assessment-form";
import { describeRule } from "../../utils/assessment-form";
import { QuestionControlPreview } from "./QuestionControlPreview";
import { FormImage } from "./FormImage";

interface FormPreviewSheetProps {
  form: AssessmentForm;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sectionIndex: number;
  onSectionChange: (index: number) => void;
}

/** "Preview": one section as the assessor sees it on the phone (switched-off questions left out). */
export function FormPreviewSheet({ form, open, onOpenChange, sectionIndex, onSectionChange }: Readonly<FormPreviewSheetProps>) {
  const { t } = useTranslate();
  const translate = (key: string, fallback: string) => translateOr(t, key, fallback);
  const index = Math.min(Math.max(sectionIndex, 0), form.sections.length - 1);
  const section = form.sections[index];
  const questions = section?.questions.filter((question) => question.shown) ?? [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-6 py-4">
          <SheetTitle className="text-lg">{translate("ES_PM_ASSESSMENT_PREVIEW", "Preview")}</SheetTitle>
          <SheetDescription>{translate("ES_PM_ASSESSMENT_PREVIEW_HINT", "What the assessor sees on the phone.")}</SheetDescription>
          <div className="flex items-center justify-between gap-2 pt-2">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={translate("ES_PM_ASSESSMENT_PREVIOUS_SECTION", "Previous section")}
              disabled={index === 0}
              onClick={() => onSectionChange(index - 1)}
            >
              <ChevronLeft />
            </Button>
            <div className="min-w-0 text-center">
              <div className="text-xs text-ink-600">
                {translate("ES_PM_ASSESSMENT_SECTION", "Section")} {index + 1} {translate("ES_PM_ASSESSMENT_OF", "of")}{" "}
                {form.sections.length}
              </div>
              <div className="truncate text-base font-semibold text-ink-950">{section?.title}</div>
            </div>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={translate("ES_PM_ASSESSMENT_NEXT_SECTION", "Next section")}
              disabled={index >= form.sections.length - 1}
              onClick={() => onSectionChange(index + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </SheetHeader>
        <div className="flex-1 space-y-6 overflow-y-auto bg-page px-6 py-5">
          {questions.length === 0 ? (
            <p className="text-sm text-ink-600">
              {translate("ES_PM_ASSESSMENT_NOTHING_SHOWN", "Nothing is switched on in this section.")}
            </p>
          ) : (
            questions.map((question) => (
              <div key={question.id} className="space-y-2">
                <div className="text-sm font-medium text-ink-950">
                  {question.label}
                  {question.required ? <RequiredMark /> : null}
                </div>
                {question.helpText ? <p className="text-xs text-ink-600">{question.helpText}</p> : null}
                {question.image ? <FormImage image={question.image} className="max-h-40 rounded-lg" /> : null}
                <QuestionControlPreview question={question} />
                {question.rule ? (
                  <p className="text-xs text-info-strong">{describeRule(form, question.rule, translate)}</p>
                ) : null}
              </div>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
