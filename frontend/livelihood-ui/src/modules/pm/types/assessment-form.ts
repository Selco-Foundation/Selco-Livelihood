/**
 * Assessment form definition, as the PM form builder edits it and the assessor's phone app reads it.
 * Shape follows development/modules/assessment/06-form-storage-draft.md, so the static data can be
 * swapped for the real store (MDMS or the assessment service) without changing the screens.
 */

/** The 16 field types of the PRD plus `auto` (filled in by the app, never by the assessor). */
export type FieldType =
  | "auto"
  | "text"
  | "longtext"
  | "number"
  | "numunit"
  | "qty"
  | "dims"
  | "single"
  | "multi"
  | "dropdown"
  | "grouped"
  | "picture"
  | "yesno"
  | "photodet"
  | "photo"
  | "slots"
  | "equip";

export type FormStatus = "DRAFT" | "PUBLISHED";

/**
 * Rule operators. The PRD's builder offers the first four; the default form also needs the last
 * three (`answeredAndNot`, `notIncludes`, `countGreaterThan`), so the builder offers all seven.
 */
export type RuleOperator =
  | "is"
  | "isNot"
  | "answered"
  | "notAnswered"
  | "answeredAndNot"
  | "notIncludes"
  | "countGreaterThan";

export type RuleJoin = "all" | "any";

export interface RuleCondition {
  /** ID of an earlier question in the form. */
  questionId: string;
  operator: RuleOperator;
  /** Option code for choice questions, a number (as text) for `countGreaterThan`, empty otherwise. */
  value?: string;
}

export interface QuestionRule {
  join: RuleJoin;
  conditions: RuleCondition[];
}

export interface QuestionOption {
  /** Stable code stored in answers and rules, so a label change does not break them. */
  code: string;
  label: string;
  /** Picture choice only: filestore id of the picture (older drafts may hold a data URL). */
  image?: string;
}

/** Lists that depend on the sector chosen in B1/B1p and live outside the form (MDMS later). */
export type SectorListName = "VALUE_CHAIN" | "SCALE_UNITS" | "OUTPUT_UNITS" | "RECOMMENDED_SOLUTIONS" | "SELECTED_ITEMS";

export interface PhotoTag {
  code: string;
  label: string;
  min: number;
  max: number;
  /** What to photograph, shown to the assessor. */
  description?: string;
}

export interface FormQuestion {
  /** Stable across versions and copies (A1, B4a, E1…), so answers can be compared. */
  id: string;
  type: FieldType;
  label: string;
  helpText?: string;
  /** Question picture: its filestore id (older drafts may hold a data URL). */
  image?: string;
  /** Switched off questions are not shown on the phone and are never required. */
  shown: boolean;
  /** Required whenever the question is shown. */
  required: boolean;
  /** Locked questions cannot be deleted or have their type changed (auto fields, B4a, I9). */
  locked?: boolean;
  /** single, multi, dropdown, picture, grouped. */
  options?: QuestionOption[];
  /** Adds an "Other" option that opens a "Please say what" text box. */
  allowOther?: boolean;
  /** Options come from a sector list instead of `options`. */
  optionsFrom?: SectorListName;
  /** Extra options always added after a sector list (I9). */
  extraOptions?: QuestionOption[];
  /** numunit, qty: fixed units; or `unitsFrom` for units that follow the sector. */
  units?: string[];
  unitsFrom?: SectorListName;
  /** qty: periods such as "per day". */
  periods?: string[];
  /** number: allowed range and a soft "please check" limit. */
  min?: number;
  max?: number;
  warnAbove?: number;
  /** photo: tags with min/max photos per tag. */
  photoTags?: PhotoTag[];
  /** text: allow several lines. */
  multiline?: boolean;
  rule?: QuestionRule;
}

export interface FormSection {
  code: string;
  title: string;
  questions: FormQuestion[];
}

export interface FormBaseRef {
  formCode: string;
  version: number;
  name: string;
}

export interface AssessmentForm {
  formCode: string;
  version: number;
  status: FormStatus;
  /** The default form: published, read-only, never deleted. */
  isDefault: boolean;
  name: string;
  description: string;
  /** The form this one was copied from. */
  base?: FormBaseRef;
  /** Plans that use this version; unknown (undefined) until plans exist. */
  usedInPlans?: number;
  /** epoch ms */
  lastModifiedTime: number;
  sections: FormSection[];
}

/** One row of the forms list. */
export interface AssessmentFormSummary {
  formCode: string;
  version: number;
  status: FormStatus;
  isDefault: boolean;
  name: string;
  description: string;
  base?: FormBaseRef;
  /** Plans that use this version; unknown (undefined) until plans exist. */
  usedInPlans?: number;
  lastModifiedTime: number;
  sectionCount: number;
  questionCount: number;
  shownQuestionCount: number;
  /** A published form with edits pending: the version the draft will publish as. */
  draftVersion?: number;
}

/** A problem that blocks publishing, pointing at the question to fix. */
export interface PublishProblem {
  sectionCode: string;
  questionId?: string;
  code:
    | "SECTION_NO_TITLE"
    | "QUESTION_NO_TEXT"
    | "TOO_FEW_OPTIONS"
    | "RULE_INCOMPLETE"
    | "RULE_UNKNOWN_QUESTION"
    | "RULE_NOT_EARLIER"
    | "RULE_UNKNOWN_OPTION"
    | "RULE_OPERATOR_NOT_ALLOWED"
    | "MIN_ABOVE_MAX"
    | "FORM_NO_NAME";
}

/** Builder settings from MDMS (development/modules/assessment/10-mdms-schemas-lld.md §5). */
export type FieldTypeGroup = "AUTO" | "TEXT" | "NUMBERS" | "CHOICES" | "MORE";

/** `assessment.FieldType`: a question type, its group in the type picker and the rule operators it takes. */
export interface FieldTypeConfig {
  code: FieldType;
  group: FieldTypeGroup;
  labelKey: string;
  order: number;
  /** `false` for `auto`: set by the platform, never picked. */
  pickable: boolean;
  /** Shape of the stored answer (TEXT, NUMBER, OPTION_CODE, …), for the phone app. */
  answer: string;
  /** Question fields this type may carry. */
  settings: string[];
  /** Operators a rule may use on a question of this type; empty = it cannot be a rule source. */
  ruleOperators: RuleOperator[];
}

/** `assessment.RuleOperator`: what each operator compares with. Its meaning is fixed in code. */
export interface RuleOperatorConfig {
  code: RuleOperator;
  labelKey: string;
  value: "NONE" | "OPTION" | "NUMBER";
  order: number;
}

/** `assessment.OptionSource`: a list a question can take its options or units from. */
export interface OptionSourceConfig {
  code: SectorListName;
  labelKey: string;
  use: "OPTIONS" | "UNITS";
  followsSector: boolean;
}

export interface AssessmentFormConfig {
  fieldTypes: FieldTypeConfig[];
  operators: RuleOperatorConfig[];
  optionSources: OptionSourceConfig[];
}
