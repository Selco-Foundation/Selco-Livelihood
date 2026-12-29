import { translateOr, useTranslate } from "@/shared";
import {
  Badge,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  Switch,
  toast,
} from "@/ui";
import { ArrowDown, ArrowUp, Copy, ImagePlus, Lock, Trash2, X } from "lucide-react";
import { type Dispatch, useEffect, useRef } from "react";
import { FIELD_TYPE_GROUP_LABELS, FIELD_TYPE_LABELS } from "../../constants/assessment-forms/field-types";
import type { AssessmentForm, FieldType, FormQuestion } from "../../types/assessment-form";
import { questionsUsing } from "../../utils/assessment-form";
import { type BuilderAction, type QuestionPatch, canMoveQuestion } from "../../utils/form-builder";
import { QuestionControlPreview } from "./QuestionControlPreview";
import { QuestionRuleEditor } from "./QuestionRuleEditor";
import { useFormConfig } from "./form-config-context";
import { FormImage } from "./FormImage";
import { QuestionTypeSettings, uploadImageFile } from "./QuestionTypeSettings";

interface QuestionEditorProps {
  form: AssessmentForm;
  question: FormQuestion;
  dispatch: Dispatch<BuilderAction>;
  onDelete: (questionId: string) => void;
}

/** The open question card in the builder (Google Forms style): text, type, help, image, settings, rule, actions. */
export function QuestionEditor({ form, question, dispatch, onDelete }: Readonly<QuestionEditorProps>) {
  const { t } = useTranslate();
  const tr = (key: string, fallback: string) => translateOr(t, key, fallback);
  const id = question.id;
  const isAuto = question.type === "auto";
  const locked = Boolean(question.locked);
  const usedBy = questionsUsing(form, id);
  const optionLabels: [string, string] = [`${tr("ES_PM_ASSESSMENT_OPTION", "Option")} 1`, `${tr("ES_PM_ASSESSMENT_OPTION", "Option")} 2`];
  const labelRef = useRef<HTMLInputElement>(null);
  const tooBig = () => toast.error(tr("ES_PM_ASSESSMENT_IMAGE_TOO_BIG", "The picture is too big. Use one under 1 MB."));
  const config = useFormConfig();
  // The type picker: pickable types from MDMS, grouped and in their order.
  const typeLabel = (code: FieldType) => {
    const [key, fallback] = FIELD_TYPE_LABELS[code];
    return tr(config.fieldTypes.find((fieldType) => fieldType.code === code)?.labelKey ?? key, fallback);
  };
  const typeGroups = FIELD_TYPE_GROUP_LABELS.map(({ group, label }) => ({
    group,
    label,
    types: config.fieldTypes
      .filter((fieldType) => fieldType.pickable && fieldType.group === group)
      .sort((a, b) => a.order - b.order)
      .map((fieldType) => fieldType.code),
  })).filter((group) => group.types.length > 0);

  // A new question opens with its text box focused.
  useEffect(() => {
    if (!question.label && !isAuto) labelRef.current?.focus();
    labelRef.current?.closest("article")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    // Only when a different question opens, not on every keystroke.
  }, [id]);

  const update = (patch: QuestionPatch) => dispatch({ type: "updateQuestion", questionId: id, patch });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <Input
          ref={labelRef}
          className="h-10 min-w-64 flex-1 text-base md:text-base"
          value={question.label}
          disabled={isAuto}
          placeholder={tr("ES_PM_ASSESSMENT_QUESTION_PLACEHOLDER", "Question")}
          aria-label={tr("ES_PM_ASSESSMENT_QUESTION_TEXT", "Question text")}
          onChange={(event) => update({ label: event.target.value })}
        />
        <Select
          value={question.type}
          disabled={locked}
          onValueChange={(value) => dispatch({ type: "changeType", questionId: id, fieldType: value as FieldType, optionLabels })}
        >
          <SelectTrigger className="h-10 w-60" aria-label={tr("ES_PM_ASSESSMENT_FIELD_TYPE", "Answer type")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {isAuto ? <SelectItem value="auto">{typeLabel("auto")}</SelectItem> : null}
            {typeGroups.map((group) => (
              <SelectGroup key={group.group}>
                <SelectLabel>{tr(...group.label)}</SelectLabel>
                {group.types.map((type) => (
                  <SelectItem key={type} value={type}>
                    {typeLabel(type)}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Input
        className="h-9 max-w-4xl"
        value={question.helpText ?? ""}
        placeholder={tr("ES_PM_ASSESSMENT_HELP_PLACEHOLDER", "Help text for the assessor (optional)")}
        aria-label={tr("ES_PM_ASSESSMENT_HELP_TEXT", "Help text")}
        onChange={(event) => update({ helpText: event.target.value || undefined })}
      />

      {question.image ? (
        <div className="relative inline-block">
          <FormImage image={question.image} className="max-h-48 rounded-lg border border-border" />
          <Button
            variant="outline"
            size="icon-sm"
            className="absolute top-2 right-2 bg-card"
            aria-label={tr("ES_PM_ASSESSMENT_REMOVE_IMAGE", "Remove image")}
            onClick={() => update({ image: undefined })}
          >
            <X />
          </Button>
        </div>
      ) : (
        <div>
          {/* The file input stays focusable (sr-only, not hidden) so Tab + Enter opens the picker. */}
          <label className="livelihood-link-button gap-1 rounded-[4px] focus-within:ring-[3px] focus-within:ring-brand-primary/20">
            <ImagePlus className="size-4" aria-hidden="true" />
            {tr("ES_PM_ASSESSMENT_ADD_IMAGE", "Add an image")}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) =>
                uploadImageFile(event.target.files?.[0], {
                  tooBig,
                  failed: () => toast.error(tr("ES_PM_ASSESSMENT_IMAGE_UPLOAD_FAILED", "Could not upload the picture. Please try again.")),
                  done: (image) => update({ image }),
                })
              }
            />
          </label>
        </div>
      )}

      <QuestionTypeSettings question={question} dispatch={dispatch} />
      {question.optionsFrom || !["single", "multi", "dropdown", "grouped", "picture"].includes(question.type) ? (
        <div className="rounded-lg border border-dashed border-border p-4">
          <p className="mb-2 text-xs font-medium text-ink-600">{tr("ES_PM_ASSESSMENT_ASSESSOR_SEES", "The assessor sees")}</p>
          <QuestionControlPreview question={question} />
        </div>
      ) : null}

      {/* Locked questions never take a rule; a rule left on one by older saved data is not offered for editing. */}
      {locked ? null : <QuestionRuleEditor form={form} question={question} dispatch={dispatch} />}

      {usedBy.length > 0 ? (
        <Badge variant="warning">
          {tr("ES_PM_ASSESSMENT_USED_BY_RULES", "Used by the rules of")} {usedBy.join(", ")}
        </Badge>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={tr("ES_PM_ASSESSMENT_MOVE_UP", "Move up")}
          title={tr("ES_PM_ASSESSMENT_MOVE_UP", "Move up")}
          disabled={!canMoveQuestion(form, id, -1)}
          onClick={() => dispatch({ type: "moveQuestion", questionId: id, direction: -1 })}
        >
          <ArrowUp />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={tr("ES_PM_ASSESSMENT_MOVE_DOWN", "Move down")}
          title={tr("ES_PM_ASSESSMENT_MOVE_DOWN", "Move down")}
          disabled={!canMoveQuestion(form, id, 1)}
          onClick={() => dispatch({ type: "moveQuestion", questionId: id, direction: 1 })}
        >
          <ArrowDown />
        </Button>
        {locked ? (
          <Badge variant="neutral">
            <Lock aria-hidden="true" />
            {tr("ES_PM_ASSESSMENT_LOCKED", "Locked")}
          </Badge>
        ) : (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => dispatch({ type: "duplicateQuestion", questionId: id, copySuffix: ` ${tr("ES_PM_ASSESSMENT_COPY_SUFFIX", "(copy)")}` })}
            >
              <Copy />
              {tr("ES_PM_ASSESSMENT_DUPLICATE", "Duplicate")}
            </Button>
            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => onDelete(id)}>
              <Trash2 />
              {tr("ES_PM_ASSESSMENT_DELETE", "Delete")}
            </Button>
          </>
        )}
        <span className="flex-1" />
        {question.rule || locked ? null : (
          <button type="button" className="livelihood-link-button" onClick={() => dispatch({ type: "setRuleMode", questionId: id, mode: "when" })}>
            + {tr("ES_PM_ASSESSMENT_ADD_RULE", "Add a rule")}
          </button>
        )}
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <Label className="flex items-center gap-2 text-sm font-normal">
          {tr("ES_PM_ASSESSMENT_SHOWN", "Shown")}
          <Switch checked={question.shown} disabled={locked} onCheckedChange={(shown) => update({ shown })} />
        </Label>
        <Label className="flex items-center gap-2 text-sm font-normal">
          {tr("ES_PM_ASSESSMENT_REQUIRED", "Required")}
          <Switch checked={question.required} disabled={locked} onCheckedChange={(required) => update({ required })} />
        </Label>
      </div>
    </div>
  );
}
