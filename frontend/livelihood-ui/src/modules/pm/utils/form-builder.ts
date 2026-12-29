import { DEFAULT_FORM_CONFIG } from "../constants/assessment-forms/form-config";
import type {
  AssessmentForm,
  AssessmentFormConfig,
  FieldType,
  FormQuestion,
  FormSection,
  PhotoTag,
  QuestionOption,
  RuleCondition,
  RuleJoin,
} from "../types/assessment-form";
import {
  CHOICE_FIELD_TYPES,
  OPTION_OPERATORS,
  allQuestions,
  findQuestion,
  nextQuestionId,
  nextSectionCode,
  operatorsFor,
  ruleSourcesFor,
} from "./assessment-form";

/**
 * The form builder's editing logic as a pure reducer, so every edit can be unit tested. The page
 * holds one draft in `useFormBuilder`; nothing here talks to the store until "Save draft".
 *
 * Fixed parts (PRD + decision 2a): the End user details section stays first and Review & submit
 * stays last; neither can be moved or deleted, but both take new questions. Locked questions (auto fields, B4a, I9) keep their
 * type, options, Shown and Required; only their text, help and image can change (auto: help and
 * image only), and they cannot be deleted, duplicated or moved out of a fixed section.
 */

export const FIXED_FIRST_SECTION = "END_USER_DETAILS";
export const FIXED_LAST_SECTION = "REVIEW_AND_SUBMIT";

export function isFixedSection(code: string): boolean {
  return code === FIXED_FIRST_SECTION || code === FIXED_LAST_SECTION;
}

export interface BuilderState {
  form: AssessmentForm;
  /** The question whose editor is open. */
  selectedId: string | null;
  /** Unsaved changes since the last load or save. */
  dirty: boolean;
  /** Builder settings from MDMS (types, operators); the built-in defaults until they load. */
  config: AssessmentFormConfig;
}

export type QuestionPatch = Partial<
  Pick<
    FormQuestion,
    "label" | "helpText" | "image" | "shown" | "required" | "allowOther" | "units" | "periods" | "min" | "max" | "warnAbove" | "multiline"
  >
>;

export type BuilderAction =
  | { type: "loaded"; form: AssessmentForm }
  | { type: "config"; config: AssessmentFormConfig }
  | { type: "select"; questionId: string | null }
  | { type: "setFormText"; name?: string; description?: string }
  | { type: "setSectionTitle"; sectionCode: string; title: string }
  | { type: "addSection"; afterSectionCode: string; title: string }
  | { type: "moveSection"; sectionCode: string; direction: -1 | 1 }
  | { type: "deleteSection"; sectionCode: string }
  | { type: "setSectionRequired"; sectionCode: string; required: boolean }
  | { type: "addQuestion"; sectionCode: string; afterQuestionId?: string; optionLabels: [string, string] }
  | { type: "updateQuestion"; questionId: string; patch: QuestionPatch }
  | { type: "changeType"; questionId: string; fieldType: FieldType; optionLabels: [string, string] }
  | { type: "moveQuestion"; questionId: string; direction: -1 | 1 }
  | { type: "duplicateQuestion"; questionId: string; copySuffix: string }
  | { type: "deleteQuestion"; questionId: string }
  | { type: "addOption"; questionId: string; label: string }
  /** By option code, not position: an image is read in the background and the options can change meanwhile. */
  | { type: "updateOption"; questionId: string; code: string; label?: string; image?: string | null }
  | { type: "removeOption"; questionId: string; index: number }
  | { type: "addPhotoTag"; questionId: string; label: string }
  | { type: "updatePhotoTag"; questionId: string; index: number; patch: Partial<Omit<PhotoTag, "code">> }
  | { type: "removePhotoTag"; questionId: string; index: number }
  | { type: "setRuleMode"; questionId: string; mode: "always" | "when" }
  | { type: "addCondition"; questionId: string }
  | { type: "updateCondition"; questionId: string; index: number; patch: Partial<RuleCondition> }
  | { type: "removeCondition"; questionId: string; index: number }
  | { type: "setRuleJoin"; questionId: string; join: RuleJoin }
  /** `submitted` is the draft the save sent; edits made while it was saving are kept. */
  | { type: "saved"; form: AssessmentForm; submitted: AssessmentForm };

export function initBuilder(form: AssessmentForm, config: AssessmentFormConfig = DEFAULT_FORM_CONFIG): BuilderState {
  return { form: structuredClone(form), selectedId: null, dirty: false, config };
}

/** A new condition on `source`: its first allowed operator. */
function newCondition(source: FormQuestion | undefined, config: AssessmentFormConfig): RuleCondition {
  return { questionId: source?.id ?? "", operator: operatorsFor(source, config)[0] ?? "answered", value: "" };
}

/** Option code from a label, unique within the question. */
export function optionCode(label: string, taken: string[]): string {
  const base =
    label
      .replace(/&/g, " and ")
      .replace(/[^A-Za-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .toUpperCase() || "OPTION";
  let code = base;
  let n = 2;
  while (taken.includes(code)) code = `${base}_${n++}`;
  return code;
}

function newOption(label: string, existing: QuestionOption[]): QuestionOption {
  // Codes of new options are fixed when they are added, so renaming an option later never breaks a
  // rule or a stored answer; `OPT_<n>` keeps them unique even for blank labels.
  const taken = existing.map((option) => option.code);
  let n = existing.length + 1;
  while (taken.includes(`OPT_${n}`)) n += 1;
  return { code: label.trim() ? optionCode(label, taken) : `OPT_${n}`, label };
}

function locate(form: AssessmentForm, questionId: string): { sectionIndex: number; questionIndex: number } | null {
  for (let sectionIndex = 0; sectionIndex < form.sections.length; sectionIndex += 1) {
    const questionIndex = form.sections[sectionIndex].questions.findIndex((question) => question.id === questionId);
    if (questionIndex >= 0) return { sectionIndex, questionIndex };
  }
  return null;
}

function mapQuestion(form: AssessmentForm, questionId: string, change: (question: FormQuestion) => FormQuestion): AssessmentForm {
  return {
    ...form,
    sections: form.sections.map((section) => ({
      ...section,
      questions: section.questions.map((question) => (question.id === questionId ? change(question) : question)),
    })),
  };
}

function mapSection(form: AssessmentForm, sectionCode: string, change: (section: FormSection) => FormSection): AssessmentForm {
  return { ...form, sections: form.sections.map((section) => (section.code === sectionCode ? change(section) : section)) };
}

/** Defaults a question needs when it becomes `fieldType`, keeping what it already has. */
function withTypeDefaults(question: FormQuestion, fieldType: FieldType, optionLabels: [string, string]): FormQuestion {
  const next: FormQuestion = { ...question, type: fieldType };
  if (CHOICE_FIELD_TYPES.includes(fieldType) && !next.optionsFrom && !(next.options && next.options.length > 0)) {
    next.options = [
      { code: "OPT_1", label: optionLabels[0] },
      { code: "OPT_2", label: optionLabels[1] },
    ];
  }
  if (fieldType === "photo" && !next.photoTags?.length) next.photoTags = [{ code: "PHOTO", label: "Photo", min: 1, max: 3 }];
  if (fieldType === "numunit" && !next.units?.length && !next.unitsFrom) next.units = ["months", "years"];
  if (fieldType === "qty") {
    if (!next.units?.length && !next.unitsFrom) next.units = ["kg", "litres"];
    if (!next.periods?.length) next.periods = ["per day", "per month"];
  }
  if (fieldType === "number" && next.min === undefined) next.min = 0;
  return next;
}

function editable(form: AssessmentForm, questionId: string): FormQuestion | undefined {
  return allQuestions(form).find((question) => question.id === questionId);
}

function apply(state: BuilderState, form: AssessmentForm, selectedId: string | null = state.selectedId): BuilderState {
  return { form, selectedId, dirty: true, config: state.config };
}

const RULE_ACTIONS = new Set<BuilderAction["type"]>(["setRuleMode", "addCondition", "updateCondition", "removeCondition", "setRuleJoin"]);

/**
 * End user details keeps its locked auto fields (A1–A7) first: new questions go after them, and a new question
 * and a locked one never swap places. Other sections have no such rule (B4a can sit anywhere in its section).
 */
function firstFreeIndex(section: FormSection): number {
  if (section.code !== FIXED_FIRST_SECTION) return 0;
  let index = 0;
  section.questions.forEach((question, at) => {
    if (question.locked) index = at + 1;
  });
  return index;
}

function swapKeepsLockedFirst(section: FormSection, from: number, to: number): boolean {
  if (section.code !== FIXED_FIRST_SECTION) return true;
  return Boolean(section.questions[from]?.locked) === Boolean(section.questions[to]?.locked);
}

export function builderReducer(state: BuilderState, action: BuilderAction): BuilderState {
  const { form } = state;
  // Locked questions (such as I9) never get or change a rule.
  if (RULE_ACTIONS.has(action.type) && "questionId" in action && action.questionId && editable(form, action.questionId)?.locked) return state;

  switch (action.type) {
    case "loaded":
      return initBuilder(action.form, state.config);

    case "config":
      return { ...state, config: action.config };

    case "saved":
      // Every edit makes a new form object, so the same object means nothing changed during the save.
      if (state.form === action.submitted) return { ...state, form: structuredClone(action.form), dirty: false };
      return { ...state, form: { ...state.form, lastModifiedTime: action.form.lastModifiedTime }, dirty: true };

    case "select":
      return { ...state, selectedId: action.questionId };

    case "setFormText":
      return apply(state, {
        ...form,
        name: action.name ?? form.name,
        description: action.description ?? form.description,
      });

    case "setSectionTitle":
      return apply(state, mapSection(form, action.sectionCode, (section) => ({ ...section, title: action.title })));

    case "addSection": {
      const index = form.sections.findIndex((section) => section.code === action.afterSectionCode);
      // Never after Review & submit: a new section goes before it.
      const lastIndex = form.sections.length - 1;
      const insertAt = index < 0 || index >= lastIndex ? lastIndex : index + 1;
      const sections = [...form.sections];
      sections.splice(insertAt, 0, { code: nextSectionCode(form), title: action.title, questions: [] });
      return apply(state, { ...form, sections }, null);
    }

    case "moveSection": {
      const index = form.sections.findIndex((section) => section.code === action.sectionCode);
      const target = index + action.direction;
      if (index < 0 || isFixedSection(action.sectionCode)) return state;
      if (target <= 0 || target >= form.sections.length - 1) return state;
      const sections = [...form.sections];
      [sections[index], sections[target]] = [sections[target], sections[index]];
      return apply(state, { ...form, sections });
    }

    case "deleteSection": {
      const section = form.sections.find((item) => item.code === action.sectionCode);
      if (!section || section.questions.length > 0 || isFixedSection(section.code)) return state;
      return apply(state, { ...form, sections: form.sections.filter((item) => item.code !== action.sectionCode) });
    }

    case "setSectionRequired":
      return apply(
        state,
        mapSection(form, action.sectionCode, (section) => ({
          ...section,
          questions: section.questions.map((question) =>
            question.locked ? question : { ...question, required: action.required },
          ),
        })),
      );

    case "addQuestion": {
      const id = nextQuestionId(form);
      const question: FormQuestion = {
        id,
        type: "single",
        label: "",
        shown: true,
        required: false,
        options: [
          { code: "OPT_1", label: action.optionLabels[0] },
          { code: "OPT_2", label: action.optionLabels[1] },
        ],
      };
      const next = mapSection(form, action.sectionCode, (section) => {
        const questions = [...section.questions];
        const at = action.afterQuestionId ? questions.findIndex((item) => item.id === action.afterQuestionId) : -1;
        questions.splice(Math.max(at >= 0 ? at + 1 : questions.length, firstFreeIndex(section)), 0, question);
        return { ...section, questions };
      });
      return apply(state, next, id);
    }

    case "updateQuestion": {
      const question = editable(form, action.questionId);
      if (!question) return state;
      let patch = action.patch;
      if (question.locked) {
        // Locked questions: text (not for auto fields), help and image only.
        const allowed = question.type === "auto" ? ["helpText", "image"] : ["label", "helpText", "image"];
        patch = Object.fromEntries(Object.entries(action.patch).filter(([key]) => allowed.includes(key))) as QuestionPatch;
      }
      return apply(state, mapQuestion(form, action.questionId, (item) => ({ ...item, ...patch })));
    }

    case "changeType": {
      const question = editable(form, action.questionId);
      if (!question || question.locked || action.fieldType === "auto") return state;
      return apply(state, mapQuestion(form, action.questionId, (item) => withTypeDefaults(item, action.fieldType, action.optionLabels)));
    }

    case "moveQuestion": {
      const at = locate(form, action.questionId);
      if (!at) return state;
      const section = form.sections[at.sectionIndex];
      const question = section.questions[at.questionIndex];
      const sections = form.sections.map((item) => ({ ...item, questions: [...item.questions] }));
      const target = at.questionIndex + action.direction;
      if (target >= 0 && target < section.questions.length) {
        if (!swapKeepsLockedFirst(section, at.questionIndex, target)) return state;
        const list = sections[at.sectionIndex].questions;
        [list[at.questionIndex], list[target]] = [list[target], list[at.questionIndex]];
        return apply(state, { ...form, sections });
      }
      // Past the edge: into the next or previous section, never into or out of a fixed section.
      const neighbour = at.sectionIndex + action.direction;
      if (question.locked || isFixedSection(section.code)) return state;
      if (neighbour < 0 || neighbour >= sections.length || isFixedSection(sections[neighbour].code)) return state;
      sections[at.sectionIndex].questions.splice(at.questionIndex, 1);
      if (action.direction === -1) sections[neighbour].questions.push(question);
      else sections[neighbour].questions.unshift(question);
      return apply(state, { ...form, sections });
    }

    case "duplicateQuestion": {
      const at = locate(form, action.questionId);
      if (!at) return state;
      const source = form.sections[at.sectionIndex].questions[at.questionIndex];
      if (source.locked) return state;
      const id = nextQuestionId(form);
      const copy: FormQuestion = { ...structuredClone(source), id, label: `${source.label}${action.copySuffix}`, required: false };
      const sections = form.sections.map((item, index) =>
        index === at.sectionIndex
          ? { ...item, questions: [...item.questions.slice(0, at.questionIndex + 1), copy, ...item.questions.slice(at.questionIndex + 1)] }
          : item,
      );
      return apply(state, { ...form, sections }, id);
    }

    case "deleteQuestion": {
      const question = editable(form, action.questionId);
      if (!question || question.locked) return state;
      // Rules that used the deleted question lose those conditions; an empty rule is removed.
      const sections = form.sections.map((section) => ({
        ...section,
        questions: section.questions
          .filter((item) => item.id !== action.questionId)
          .map((item) => {
            if (!item.rule?.conditions.some((condition) => condition.questionId === action.questionId)) return item;
            const conditions = item.rule.conditions.filter((condition) => condition.questionId !== action.questionId);
            const { rule: _rule, ...rest } = item;
            return conditions.length > 0 ? { ...item, rule: { ...item.rule, conditions } } : rest;
          }),
      }));
      return apply(state, { ...form, sections }, null);
    }

    case "addOption":
      return apply(
        state,
        mapQuestion(form, action.questionId, (question) =>
          question.locked ? question : { ...question, options: [...(question.options ?? []), newOption(action.label, question.options ?? [])] },
        ),
      );

    case "updateOption":
      return apply(
        state,
        mapQuestion(form, action.questionId, (question) => {
          if (question.locked) return question;
          const options = [...(question.options ?? [])];
          const index = options.findIndex((option) => option.code === action.code);
          const current = options[index];
          // The option was removed while its image was being read: nothing to update.
          if (!current) return question;
          const next: QuestionOption = { ...current };
          if (action.label !== undefined) next.label = action.label;
          if (action.image === null) delete next.image;
          else if (action.image !== undefined) next.image = action.image;
          options[index] = next;
          return { ...question, options };
        }),
      );

    case "removeOption":
      return apply(
        state,
        mapQuestion(form, action.questionId, (question) =>
          question.locked ? question : { ...question, options: (question.options ?? []).filter((_, index) => index !== action.index) },
        ),
      );

    case "addPhotoTag":
      return apply(
        state,
        mapQuestion(form, action.questionId, (question) => {
          const tags = question.photoTags ?? [];
          const code = optionCode(action.label, tags.map((tag) => tag.code));
          return { ...question, photoTags: [...tags, { code, label: action.label, min: 0, max: 3 }] };
        }),
      );

    case "updatePhotoTag":
      return apply(
        state,
        mapQuestion(form, action.questionId, (question) => ({
          ...question,
          photoTags: (question.photoTags ?? []).map((tag, index) => (index === action.index ? { ...tag, ...action.patch } : tag)),
        })),
      );

    case "removePhotoTag":
      return apply(
        state,
        mapQuestion(form, action.questionId, (question) => ({
          ...question,
          photoTags: (question.photoTags ?? []).filter((_, index) => index !== action.index),
        })),
      );

    case "setRuleMode": {
      if (action.mode === "always") {
        return apply(
          state,
          mapQuestion(form, action.questionId, (question) => {
            const { rule: _rule, ...rest } = question;
            return rest;
          }),
        );
      }
      const sources = ruleSourcesFor(form, action.questionId, state.config);
      const last = sources[sources.length - 1];
      return apply(
        state,
        mapQuestion(form, action.questionId, (question) =>
          question.rule ? question : { ...question, rule: { join: "all", conditions: [newCondition(last, state.config)] } },
        ),
      );
    }

    case "addCondition": {
      const sources = ruleSourcesFor(form, action.questionId, state.config);
      const last = sources[sources.length - 1];
      return apply(
        state,
        mapQuestion(form, action.questionId, (question) => ({
          ...question,
          rule: {
            join: question.rule?.join ?? "all",
            conditions: [...(question.rule?.conditions ?? []), newCondition(last, state.config)],
          },
        })),
      );
    }

    case "updateCondition":
      return apply(
        state,
        mapQuestion(form, action.questionId, (question) => {
          if (!question.rule) return question;
          const conditions = question.rule.conditions.map((condition, index) => {
            if (index !== action.index) return condition;
            const next = { ...condition, ...action.patch };
            // A new source question makes the old value meaningless; so does a new operator, unless
            // both operators compare with an option (is → is not keeps "Yes").
            if (action.patch.questionId !== undefined && action.patch.questionId !== condition.questionId) {
              next.value = "";
              // Keep the operator when the new source allows it, else take its first allowed one.
              const allowed = operatorsFor(findQuestion(form, next.questionId), state.config);
              if (!allowed.includes(next.operator) && allowed[0]) next.operator = allowed[0];
            }
            const operatorChanged = action.patch.operator !== undefined && action.patch.operator !== condition.operator;
            if (operatorChanged && !(OPTION_OPERATORS.includes(condition.operator) && OPTION_OPERATORS.includes(next.operator))) next.value = "";
            return next;
          });
          return { ...question, rule: { ...question.rule, conditions } };
        }),
      );

    case "removeCondition":
      return apply(
        state,
        mapQuestion(form, action.questionId, (question) => {
          if (!question.rule) return question;
          const conditions = question.rule.conditions.filter((_, index) => index !== action.index);
          if (conditions.length > 0) return { ...question, rule: { ...question.rule, conditions } };
          const { rule: _rule, ...rest } = question;
          return rest;
        }),
      );

    case "setRuleJoin":
      return apply(
        state,
        mapQuestion(form, action.questionId, (question) =>
          question.rule ? { ...question, rule: { ...question.rule, join: action.join } } : question,
        ),
      );
  }
}

/** Where the question sits, for enabling the up/down arrows. */
export function canMoveQuestion(form: AssessmentForm, questionId: string, direction: -1 | 1): boolean {
  const at = locate(form, questionId);
  if (!at) return false;
  const section = form.sections[at.sectionIndex];
  const target = at.questionIndex + direction;
  if (target >= 0 && target < section.questions.length) return swapKeepsLockedFirst(section, at.questionIndex, target);
  const question = section.questions[at.questionIndex];
  const neighbour = form.sections[at.sectionIndex + direction];
  return Boolean(neighbour) && !question.locked && !isFixedSection(section.code) && !isFixedSection(neighbour.code);
}

export function canMoveSection(form: AssessmentForm, sectionCode: string, direction: -1 | 1): boolean {
  const index = form.sections.findIndex((section) => section.code === sectionCode);
  const target = index + direction;
  return index >= 0 && !isFixedSection(sectionCode) && target > 0 && target < form.sections.length - 1;
}
