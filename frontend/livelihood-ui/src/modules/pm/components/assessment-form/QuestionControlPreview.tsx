import { translateOr, useTranslate } from "@/shared";
import { Camera, ChevronDown, ImageIcon, Plus } from "lucide-react";
import type { ReactNode } from "react";
import type { FormQuestion, SectorListName } from "../../types/assessment-form";
import { optionSourceText } from "../../utils/assessment-form";
import { useFormConfig } from "./form-config-context";
import { FormImage } from "./FormImage";

/**
 * What the assessor's input looks like for a question, drawn read-only. Used on the question cards
 * and in the Preview panel. Fields use the style guide Input Field box (`.livelihood-field`), choices
 * the shared radio and checkbox, short values the grey chip.
 */

const SLOTS = ["4 AM", "8 AM", "12 PM", "4 PM", "8 PM", "12 AM"];


function Field({ children, className = "" }: Readonly<{ children?: ReactNode; className?: string }>) {
  return (
    <div className={`livelihood-field flex h-9 items-center px-3 text-muted-foreground ${className}`}>{children ?? "\u00a0"}</div>
  );
}

function Chip({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <span className="inline-flex h-6 items-center rounded-2xl bg-neutral-100 px-2 text-xs font-medium text-neutral-500">
      {children}
    </span>
  );
}

/** Radio and checkbox drawn as plain shapes (Figma Controls), so the preview has no controls to click or tab to. */
function RadioMark() {
  return <span className="size-4 shrink-0 rounded-full border-[1.5px] border-brand-primary bg-neutral-25" aria-hidden="true" />;
}

function CheckboxMark() {
  return <span className="size-4 shrink-0 rounded-[4px] border-[1.5px] border-brand-primary bg-neutral-25" aria-hidden="true" />;
}

function OptionList({ options, mark }: Readonly<{ options: { code: string; label: string }[]; mark: ReactNode }>) {
  return (
    <ul className="space-y-2">
      {options.map((option) => (
        <li key={option.code} className="flex items-center gap-2 text-sm text-ink-950">
          {mark}
          <span>{option.label}</span>
        </li>
      ))}
    </ul>
  );
}

function Hint({ children }: Readonly<{ children: ReactNode }>) {
  return <p className="text-xs text-ink-600">{children}</p>;
}

/**
 * Read-only: drawn without real inputs, so nothing can be clicked or focused, while option labels,
 * limits and photo counts stay readable for screen readers.
 */
export function QuestionControlPreview({ question }: Readonly<{ question: FormQuestion }>) {
  return (
    <div data-testid="question-control-preview">
      <ControlBody question={question} />
    </div>
  );
}

function ControlBody({ question }: Readonly<{ question: FormQuestion }>) {
  const { t } = useTranslate();
  const otherLabel = translateOr(t, "ES_PM_ASSESSMENT_OTHER", "Other");
  const pleaseSay = translateOr(t, "ES_PM_ASSESSMENT_PLEASE_SAY_WHAT", "Please say what");
  const config = useFormConfig();
  const listNote = (list: SectorListName) => (
    <Hint>
      {translateOr(t, "ES_PM_ASSESSMENT_LIST_FROM", "List comes from:")} {optionSourceText(list, (key, fallback) => translateOr(t, key, fallback), config)}
    </Hint>
  );
  const choices = [...(question.options ?? []), ...(question.extraOptions ?? [])];
  const withOther = question.allowOther ? [...choices, { code: "OTHER", label: otherLabel }] : choices;

  switch (question.type) {
    case "auto":
      return (
        <div className="livelihood-field flex h-9 items-center bg-neutral-100 px-3 text-ink-600">
          {translateOr(t, "ES_PM_ASSESSMENT_AUTO_FILLED", "Filled in by the app")}
        </div>
      );

    case "text":
    case "longtext":
      return question.type === "longtext" || question.multiline ? <Field className="h-20 items-start pt-2" /> : <Field />;

    case "number":
      return (
        <div className="space-y-1">
          <Field className="max-w-60" />
          {question.min !== undefined || question.max !== undefined ? (
            <Hint>
              {translateOr(t, "ES_PM_ASSESSMENT_ALLOWED", "Allowed:")} {question.min ?? "…"} – {question.max ?? "…"}
            </Hint>
          ) : null}
          {question.warnAbove !== undefined ? (
            <Hint>
              {translateOr(t, "ES_PM_ASSESSMENT_WARN_ABOVE", "Asks to check above")} {question.warnAbove}
            </Hint>
          ) : null}
        </div>
      );

    case "numunit":
    case "qty":
      return (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Field className="w-40" />
            {(question.units ?? []).map((unit) => (
              <Chip key={unit}>{unit}</Chip>
            ))}
            {(question.periods ?? []).map((period) => (
              <Chip key={period}>{period}</Chip>
            ))}
          </div>
          {question.unitsFrom ? listNote(question.unitsFrom) : null}
        </div>
      );

    case "dims":
      return (
        <div className="flex items-center gap-2">
          <Field className="w-28">{translateOr(t, "ES_PM_ASSESSMENT_LENGTH", "Length")}</Field>
          <span aria-hidden="true">×</span>
          <Field className="w-28">{translateOr(t, "ES_PM_ASSESSMENT_WIDTH", "Width")}</Field>
          <Chip>m</Chip>
        </div>
      );

    case "single":
      return question.optionsFrom ? (
        listNote(question.optionsFrom)
      ) : (
        <div className="space-y-2">
          <OptionList options={withOther} mark={<RadioMark />} />
          {question.allowOther ? <Field className="max-w-80">{pleaseSay}</Field> : null}
        </div>
      );

    case "multi":
      return (
        <div className="space-y-2">
          {question.optionsFrom ? listNote(question.optionsFrom) : null}
          <OptionList options={withOther} mark={<CheckboxMark />} />
          {question.allowOther ? <Field className="max-w-80">{pleaseSay}</Field> : null}
        </div>
      );

    case "dropdown":
      return (
        <div className="space-y-2">
          <Field className="max-w-80 justify-between">
            {translateOr(t, "ES_PM_ASSESSMENT_SELECT", "Select…")}
            <ChevronDown className="size-4" aria-hidden="true" />
          </Field>
          {question.optionsFrom ? (
            listNote(question.optionsFrom)
          ) : (
            <ol className="list-inside list-decimal space-y-0.5 text-sm text-ink-600">
              {withOther.map((option) => (
                <li key={option.code}>{option.label}</li>
              ))}
            </ol>
          )}
          {question.allowOther ? <Field className="max-w-80">{pleaseSay}</Field> : null}
        </div>
      );

    case "grouped":
      return (
        <div className="space-y-2">
          {question.optionsFrom ? listNote(question.optionsFrom) : null}
          <div className="flex flex-wrap gap-2">
            {choices.map((option) => (
              <Chip key={option.code}>{option.label}</Chip>
            ))}
            {question.allowOther ? <Chip>{otherLabel}</Chip> : null}
          </div>
          {question.allowOther ? <Field className="max-w-80">{pleaseSay}</Field> : null}
        </div>
      );

    case "picture":
      return (
        <div className="grid max-w-md grid-cols-2 gap-3 sm:grid-cols-3">
          {choices.map((option) => (
            <div key={option.code} className="overflow-hidden rounded-lg border border-border">
              {option.image ? (
                <FormImage image={option.image} className="h-20 w-full object-cover" />
              ) : (
                <div className="flex h-20 items-center justify-center bg-neutral-100 text-neutral-500">
                  <ImageIcon className="size-5" aria-hidden="true" />
                </div>
              )}
              <div className="px-2 py-1.5 text-sm text-ink-950">{option.label}</div>
            </div>
          ))}
        </div>
      );

    case "yesno":
      return (
        <div className="space-y-2">
          <div className="flex gap-2">
            <Chip>{translateOr(t, "CORE_COMMON_YES", "Yes")}</Chip>
            <Chip>{translateOr(t, "CORE_COMMON_NO", "No")}</Chip>
          </div>
          <Field className="max-w-80">{translateOr(t, "ES_PM_ASSESSMENT_NOTE", "Note")}</Field>
        </div>
      );

    case "photodet":
      return (
        <div className="space-y-2">
          <AddBox icon={<Camera className="size-4" aria-hidden="true" />}>
            {translateOr(t, "ES_PM_ASSESSMENT_ADD_PHOTO", "Add photo")}
          </AddBox>
          <Hint>{translateOr(t, "ES_PM_ASSESSMENT_PHOTO_DETAILS", "The app reads the details from the photo; the assessor checks them.")}</Hint>
        </div>
      );

    case "photo":
      return (
        <ul className="space-y-2">
          {(question.photoTags ?? []).map((tag) => (
            <li key={tag.code} className="rounded-lg border border-border px-3 py-2">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-ink-950">{tag.label}</span>
                <span className="text-xs text-ink-600">
                  {tag.min === tag.max
                    ? `${translateOr(t, "ES_PM_ASSESSMENT_EXACTLY", "exactly")} ${tag.max}`
                    : `${tag.min} – ${tag.max}`}{" "}
                  {translateOr(t, "ES_PM_ASSESSMENT_PHOTOS", "photos")}
                </span>
              </div>
              {tag.description ? <p className="text-xs text-ink-600">{tag.description}</p> : null}
            </li>
          ))}
        </ul>
      );

    case "slots":
      return (
        <div className="space-y-1">
          <div className="flex flex-wrap gap-2">
            {SLOTS.map((slot) => (
              <Chip key={slot}>{slot}</Chip>
            ))}
          </div>
          <Hint>{translateOr(t, "ES_PM_ASSESSMENT_SLOTS_HINT", "Six 4-hour slots, with the hours used in each.")}</Hint>
        </div>
      );

    case "equip":
      return (
        <div className="space-y-2">
          <AddBox icon={<Plus className="size-4" aria-hidden="true" />}>
            {translateOr(t, "ES_PM_ASSESSMENT_ADD_EQUIPMENT", "Add equipment")}
          </AddBox>
          <Hint>
            {translateOr(
              t,
              "ES_PM_ASSESSMENT_EQUIPMENT_HINT",
              "One card per item: name, how many, have or want to buy, motor size, watts, when and how long it runs, how important it is.",
            )}
          </Hint>
        </div>
      );
  }
}

function AddBox({ icon, children }: Readonly<{ icon: ReactNode; children: ReactNode }>) {
  return (
    <div className="flex h-10 max-w-80 items-center justify-center gap-2 rounded-[4px] border border-dashed border-input text-sm font-medium text-brand-primary">
      {icon}
      {children}
    </div>
  );
}
