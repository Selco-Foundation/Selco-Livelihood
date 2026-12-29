import { translateOr, useTranslate } from "@/shared";
import { Button, Checkbox, Input, Label, toast } from "@/ui";
import { ImagePlus, X } from "lucide-react";
import { type Dispatch, useRef } from "react";
import { MAX_IMAGE_BYTES } from "../../constants/assessment-forms/field-types";
import { uploadAssessmentImage } from "../../services/assessment-form-files";
import type { FormQuestion } from "../../types/assessment-form";
import { CHOICE_FIELD_TYPES, hasOwnOptions, optionSourceText } from "../../utils/assessment-form";
import type { BuilderAction } from "../../utils/form-builder";
import { FormImage } from "./FormImage";
import { useFormConfig } from "./form-config-context";

/** What happens to a picked picture: too big, upload failed, or uploaded (its filestore id). */
export interface ImagePick {
  tooBig: () => void;
  failed: () => void;
  done: (fileStoreId: string) => void;
}

/** Uploads a picked picture to filestore, refusing big files; the form keeps only the returned id. */
export function uploadImageFile(file: File | undefined, pick: ImagePick) {
  if (!file) return;
  if (file.size > MAX_IMAGE_BYTES) {
    pick.tooBig();
    return;
  }
  uploadAssessmentImage(file).then(pick.done, pick.failed);
}

const splitList = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

interface QuestionTypeSettingsProps {
  question: FormQuestion;
  dispatch: Dispatch<BuilderAction>;
}

/** The settings that depend on the field type: options, units, limits, photo tags. */
export function QuestionTypeSettings({ question, dispatch }: Readonly<QuestionTypeSettingsProps>) {
  const { t } = useTranslate();
  const tr = (key: string, fallback: string) => translateOr(t, key, fallback);
  const id = question.id;
  const tooBig = () => toast.error(tr("ES_PM_ASSESSMENT_IMAGE_TOO_BIG", "The picture is too big. Use one under 1 MB."));
  const failed = () => toast.error(tr("ES_PM_ASSESSMENT_IMAGE_UPLOAD_FAILED", "Could not upload the picture. Please try again."));
  const optionsRef = useRef<HTMLDivElement>(null);
  const config = useFormConfig();
  // The picture being uploaded for each option code. Removing an option forgets its upload, so a late upload never
  // lands on a new option that has been given the same code.
  const pendingImages = useRef(new Map<string, symbol>());
  const pickOptionImage = (code: string, file: File | undefined) => {
    const read = Symbol(code);
    pendingImages.current.set(code, read);
    uploadImageFile(file, {
      tooBig,
      failed: () => {
        if (pendingImages.current.get(code) === read) pendingImages.current.delete(code);
        failed();
      },
      done: (image) => {
        if (pendingImages.current.get(code) !== read) return;
        pendingImages.current.delete(code);
        dispatch({ type: "updateOption", questionId: id, code, image });
      },
    });
  };
  // Puts the cursor in the option that was just added.
  const addOption = () => {
    dispatch({ type: "addOption", questionId: id, label: "" });
    setTimeout(() => {
      const inputs = optionsRef.current?.querySelectorAll<HTMLInputElement>("[data-option-input]");
      inputs?.[inputs.length - 1]?.focus();
    }, 0);
  };

  // A choice question on a sector list has no options to edit; other types keep their own settings.
  if (question.optionsFrom && CHOICE_FIELD_TYPES.includes(question.type)) {
    return (
      <p className="text-sm text-ink-600">
        {tr("ES_PM_ASSESSMENT_LIST_FROM", "List comes from:")} {optionSourceText(question.optionsFrom, tr, config)}
      </p>
    );
  }

  if (hasOwnOptions(question)) {
    const locked = Boolean(question.locked);
    const marker = (index: number) =>
      ({ single: "○", multi: "☐", dropdown: `${index + 1}.`, grouped: "•" } as Record<string, string>)[question.type] ?? "";
    return (
      <div className="space-y-2" ref={optionsRef}>
        <Label className="text-sm font-medium">{tr("ES_PM_ASSESSMENT_OPTIONS", "Options")}</Label>
        {(question.options ?? []).map((option, index) => (
          <div key={option.code} className="flex max-w-2xl items-center gap-2">
            {question.type === "picture" ? (
              option.image ? (
                <span className="relative">
                  <FormImage image={option.image} className="size-9 rounded-[4px] border border-border object-cover" />
                  {locked ? null : (
                    <button
                      type="button"
                      className="absolute -top-1.5 -right-1.5 rounded-full bg-card p-0.5 text-ink-600 shadow-default"
                      aria-label={tr("ES_PM_ASSESSMENT_REMOVE_PICTURE", "Remove picture")}
                      onClick={() => dispatch({ type: "updateOption", questionId: id, code: option.code, image: null })}
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </span>
              ) : (
                <label
                  className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-dashed border-input text-brand-primary focus-within:ring-[3px] focus-within:ring-brand-primary/20"
                  title={tr("ES_PM_ASSESSMENT_ADD_PICTURE", "Add a picture")}
                >
                  <ImagePlus className="size-4" aria-hidden="true" />
                  <span className="sr-only">{tr("ES_PM_ASSESSMENT_ADD_PICTURE", "Add a picture")}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    disabled={locked}
                    onChange={(event) => pickOptionImage(option.code, event.target.files?.[0])}
                  />
                </label>
              )
            ) : (
              <span className="w-6 shrink-0 text-center text-sm text-ink-600" aria-hidden="true">
                {marker(index)}
              </span>
            )}
            <Input
              data-option-input
              className="h-9 flex-1"
              value={option.label}
              disabled={locked}
              placeholder={`${tr("ES_PM_ASSESSMENT_OPTION", "Option")} ${index + 1}`}
              aria-label={`${tr("ES_PM_ASSESSMENT_OPTION", "Option")} ${index + 1}`}
              onChange={(event) => dispatch({ type: "updateOption", questionId: id, code: option.code, label: event.target.value })}
            />
            {locked ? null : (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`${tr("ES_PM_ASSESSMENT_REMOVE_OPTION", "Remove option")} ${index + 1}`}
                onClick={() => {
                  pendingImages.current.delete(option.code);
                  dispatch({ type: "removeOption", questionId: id, index });
                }}
              >
                <X />
              </Button>
            )}
          </div>
        ))}
        {locked ? (
          <p className="text-xs text-ink-600">
            {tr("ES_PM_ASSESSMENT_LOCKED_OPTIONS", "This question is locked: its options cannot change.")}
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-6 pt-1">
            <button type="button" className="livelihood-link-button" onClick={addOption}>
              + {tr("ES_PM_ASSESSMENT_ADD_OPTION", "Add option")}
            </button>
            {question.type === "picture" ? null : (
              <Label className="flex items-center gap-2 text-sm font-normal">
                <Checkbox
                  checked={Boolean(question.allowOther)}
                  onCheckedChange={(checked) => dispatch({ type: "updateQuestion", questionId: id, patch: { allowOther: checked === true } })}
                />
                {tr("ES_PM_ASSESSMENT_ALLOW_OTHER", "Add \"Other\" with a text box")}
              </Label>
            )}
          </div>
        )}
      </div>
    );
  }

  switch (question.type) {
    case "number":
      return (
        <div className="grid max-w-xl grid-cols-3 gap-3">
          <NumberField label={tr("ES_PM_ASSESSMENT_SMALLEST", "Smallest")} value={question.min} onChange={(min) => dispatch({ type: "updateQuestion", questionId: id, patch: { min } })} />
          <NumberField label={tr("ES_PM_ASSESSMENT_LARGEST", "Largest")} value={question.max} onChange={(max) => dispatch({ type: "updateQuestion", questionId: id, patch: { max } })} />
          <NumberField
            label={tr("ES_PM_ASSESSMENT_CHECK_ABOVE", "Ask to check above")}
            value={question.warnAbove}
            onChange={(warnAbove) => dispatch({ type: "updateQuestion", questionId: id, patch: { warnAbove } })}
          />
        </div>
      );

    case "numunit":
    case "qty":
      return (
        <div className="grid max-w-xl gap-3">
          {question.unitsFrom ? (
            <p className="text-sm text-ink-600">
              {tr("ES_PM_ASSESSMENT_UNITS", "Units")}: {optionSourceText(question.unitsFrom, tr, config)}
            </p>
          ) : (
            <ListField
              key={`${id}-units`}
              label={tr("ES_PM_ASSESSMENT_UNITS_PICK", "Units the assessor can pick")}
              value={question.units}
              onCommit={(units) => dispatch({ type: "updateQuestion", questionId: id, patch: { units } })}
            />
          )}
          {question.type === "qty" ? (
            <ListField
              key={`${id}-periods`}
              label={tr("ES_PM_ASSESSMENT_PERIODS", "Periods")}
              value={question.periods}
              onCommit={(periods) => dispatch({ type: "updateQuestion", questionId: id, patch: { periods } })}
            />
          ) : null}
        </div>
      );

    case "text":
      return (
        <Label className="flex items-center gap-2 text-sm font-normal">
          <Checkbox
            checked={Boolean(question.multiline)}
            onCheckedChange={(checked) => dispatch({ type: "updateQuestion", questionId: id, patch: { multiline: checked === true } })}
          />
          {tr("ES_PM_ASSESSMENT_ALLOW_LONG", "Allow a long answer (several lines)")}
        </Label>
      );

    case "photo":
      return (
        <div className="space-y-2">
          <Label className="text-sm font-medium">{tr("ES_PM_ASSESSMENT_PHOTO_TAGS", "Photo tags")}</Label>
          {(question.photoTags ?? []).map((tag, index) => (
            <div key={tag.code} className="flex max-w-2xl flex-wrap items-center gap-2">
              <Input
                className="h-9 min-w-48 flex-1"
                value={tag.label}
                aria-label={`${tr("ES_PM_ASSESSMENT_TAG", "Tag")} ${index + 1}`}
                onChange={(event) => dispatch({ type: "updatePhotoTag", questionId: id, index, patch: { label: event.target.value } })}
              />
              <span className="text-xs text-ink-600">{tr("ES_PM_ASSESSMENT_MIN", "Min")}</span>
              <Input
                type="number"
                min={0}
                className="h-9 w-20"
                value={tag.min}
                aria-label={`${tag.label} ${tr("ES_PM_ASSESSMENT_MIN", "Min")}`}
                onChange={(event) => dispatch({ type: "updatePhotoTag", questionId: id, index, patch: { min: Number(event.target.value) || 0 } })}
              />
              <span className="text-xs text-ink-600">{tr("ES_PM_ASSESSMENT_MAX", "Max")}</span>
              <Input
                type="number"
                min={0}
                className="h-9 w-20"
                value={tag.max}
                aria-label={`${tag.label} ${tr("ES_PM_ASSESSMENT_MAX", "Max")}`}
                onChange={(event) => dispatch({ type: "updatePhotoTag", questionId: id, index, patch: { max: Number(event.target.value) || 0 } })}
              />
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`${tr("ES_PM_ASSESSMENT_REMOVE_TAG", "Remove tag")} ${tag.label}`}
                onClick={() => dispatch({ type: "removePhotoTag", questionId: id, index })}
              >
                <X />
              </Button>
            </div>
          ))}
          <button
            type="button"
            className="livelihood-link-button"
            onClick={() => dispatch({ type: "addPhotoTag", questionId: id, label: tr("ES_PM_ASSESSMENT_NEW_TAG", "New tag") })}
          >
            + {tr("ES_PM_ASSESSMENT_ADD_TAG", "Add tag")}
          </button>
        </div>
      );

    default:
      return null;
  }
}

function NumberField({ label, value, onChange }: Readonly<{ label: string; value?: number; onChange: (value: number | undefined) => void }>) {
  return (
    <Label className="flex flex-col items-start gap-1 text-sm font-medium">
      {label}
      <Input
        type="number"
        className="h-9"
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value === "" ? undefined : Number(event.target.value))}
      />
    </Label>
  );
}

/** Comma-separated list, saved as it is typed (so the page knows about unsaved edits); the box is uncontrolled,
 *  so what is typed, such as "kg, ", stays as typed while the saved list drops the empty item. */
function ListField({ label, value, onCommit }: Readonly<{ label: string; value?: string[]; onCommit: (value: string[]) => void }>) {
  const { t } = useTranslate();
  return (
    <Label className="flex flex-col items-start gap-1 text-sm font-medium">
      {label}
      <Input className="h-9" defaultValue={(value ?? []).join(", ")} onChange={(event) => onCommit(splitList(event.target.value))} />
      <span className="text-xs font-normal text-ink-600">{translateOr(t, "ES_PM_ASSESSMENT_COMMA_HINT", "Separate with commas.")}</span>
    </Label>
  );
}
