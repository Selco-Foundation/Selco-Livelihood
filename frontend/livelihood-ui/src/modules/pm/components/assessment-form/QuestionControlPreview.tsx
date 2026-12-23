import { translateOr, useTranslate } from "@/shared";
import { Checkbox, RadioGroup, RadioGroupItem } from "@/ui";
import { Camera, ChevronDown, ImageIcon, Plus } from "lucide-react";
import type { ReactNode } from "react";
import type { FormQuestion, SectorListName } from "../../types/assessment-form";

/**
 * What the assessor's input looks like for a question, drawn read-only. Used on the question cards
 * and in the Preview panel. Fields use the style guide Input Field box (`.livelihood-field`), choices
 * the shared radio and checkbox, short values the grey chip.
 */

const SLOTS = ["4 AM", "8 AM", "12 PM", "4 PM", "8 PM", "12 AM"];

const SECTOR_LIST_TEXT: Record<SectorListName, [key: string, fallback: string]> = {
  VALUE_CHAIN: ["ES_PM_ASSESSMENT_LIST_VALUE_CHAIN", "What they grow, rear or make, grouped by value chain (follows the sector)"],
  SCALE_UNITS: ["ES_PM_ASSESSMENT_LIST_SCALE_UNITS", "Scale units of the sector (acres, animals, machines…)"],
  OUTPUT_UNITS: ["ES_PM_ASSESSMENT_LIST_OUTPUT_UNITS", "Output units of the sector (kg, litres…)"],
  RECOMMENDED_SOLUTIONS: ["ES_PM_ASSESSMENT_LIST_SOLUTIONS", "Recommended solutions of the sector"],
  SELECTED_ITEMS: ["ES_PM_ASSESSMENT_LIST_SELECTED_ITEMS", "The items picked in B1b"],
};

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

function Hint({ children }: Readonly<{ children: ReactNode }>) {
  return <p className="text-xs text-ink-600">{children}</p>;
}

/** Read-only: `inert` keeps the controls out of clicks and keyboard focus, so they keep their normal look. */
export function QuestionControlPreview({ question }: Readonly<{ question: FormQuestion }>) {
  return (
    <div inert data-testid="question-control-preview">
      <ControlBody question={question} />
    </div>
  );
}

function ControlBody({ question }: Readonly<{ question: FormQuestion }>) {
  const { t } = useTranslate();
  const otherLabel = translateOr(t, "ES_PM_ASSESSMENT_OTHER", "Other");
  const pleaseSay = translateOr(t, "ES_PM_ASSESSMENT_PLEASE_SAY_WHAT", "Please say what");
  const listNote = (list: SectorListName) => {
    const [key, fallback] = SECTOR_LIST_TEXT[list];
    return (
      <Hint>
        {translateOr(t, "ES_PM_ASSESSMENT_LIST_FROM", "List comes from:")} {translateOr(t, key, fallback)}
      </Hint>
    );
  };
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
          <RadioGroup className="gap-2">
            {withOther.map((option) => (
              <div key={option.code} className="flex items-center gap-2 text-sm text-ink-950">
                <RadioGroupItem value={option.code} aria-label={option.label} />
                <span>{option.label}</span>
              </div>
            ))}
          </RadioGroup>
          {question.allowOther ? <Field className="max-w-80">{pleaseSay}</Field> : null}
        </div>
      );

    case "multi":
      return (
        <div className="space-y-2">
          {question.optionsFrom ? listNote(question.optionsFrom) : null}
          {withOther.map((option) => (
            <div key={option.code} className="flex items-center gap-2 text-sm text-ink-950">
              <Checkbox aria-label={option.label} />
              <span>{option.label}</span>
            </div>
          ))}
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
        </div>
      );

    case "picture":
      return (
        <div className="grid max-w-md grid-cols-2 gap-3 sm:grid-cols-3">
          {choices.map((option) => (
            <div key={option.code} className="overflow-hidden rounded-lg border border-border">
              {option.image ? (
                <img src={option.image} alt="" className="h-20 w-full object-cover" />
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
