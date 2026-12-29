import { SECTOR_LIST_TEXT } from "../constants/assessment-forms/field-types";
import { DEFAULT_FORM_CONFIG } from "../constants/assessment-forms/form-config";
import type {
  AssessmentForm,
  AssessmentFormConfig,
  AssessmentFormSummary,
  FieldType,
  FormQuestion,
  PublishProblem,
  QuestionRule,
  RuleCondition,
  RuleOperator,
  SectorListName,
} from "../types/assessment-form";

/** Field types whose answer is one or more of the question's options. */
export const CHOICE_FIELD_TYPES: readonly FieldType[] = ["single", "multi", "dropdown", "picture", "grouped"];

/** Operators that compare against a value (the others only check whether there is an answer). */
export const VALUE_OPERATORS: readonly RuleOperator[] = ["is", "isNot", "answeredAndNot", "notIncludes", "countGreaterThan"];

/** Value operators whose value is one of the source question's options (countGreaterThan takes a number). */
export const OPTION_OPERATORS: readonly RuleOperator[] = ["is", "isNot", "answeredAndNot", "notIncludes"];

/**
 * Codes a rule can compare with, or null when the value cannot be checked here (sector lists and
 * free-text sources): the source's own and extra options, Other when it is on, or YES/NO.
 */
export function ruleValueCodes(source: FormQuestion): string[] | null {
  if (source.type === "yesno") return ["YES", "NO"];
  if (!hasOwnOptions(source)) return null;
  const codes = [...(source.options ?? []), ...(source.extraOptions ?? [])].map((option) => option.code);
  return source.allowOther ? [...codes, "OTHER"] : codes;
}

function isWholeNumber(value: string | undefined): boolean {
  return /^\d+$/.test(value?.trim() ?? "");
}

/**
 * Operators a rule may use on `source`, in the builder's order: the source type's `ruleOperators` from MDMS
 * (`assessment.FieldType`). Empty when the question cannot be a rule source.
 */
export function operatorsFor(source: FormQuestion | undefined, config: AssessmentFormConfig = DEFAULT_FORM_CONFIG): RuleOperator[] {
  const allowed = config.fieldTypes.find((fieldType) => fieldType.code === source?.type)?.ruleOperators ?? [];
  return [...config.operators].sort((a, b) => a.order - b.order).map((operator) => operator.code).filter((code) => allowed.includes(code));
}

function conditionProblem(
  form: AssessmentForm,
  condition: RuleCondition,
  seen: Set<string>,
  config: AssessmentFormConfig,
): PublishProblem["code"] | null {
  const needsValue = VALUE_OPERATORS.includes(condition.operator);
  if (!condition.questionId || (needsValue && !condition.value?.trim())) return "RULE_INCOMPLETE";
  if (condition.operator === "countGreaterThan" && !isWholeNumber(condition.value)) return "RULE_INCOMPLETE";
  const source = findQuestion(form, condition.questionId);
  if (!source) return "RULE_UNKNOWN_QUESTION";
  if (!seen.has(condition.questionId)) return "RULE_NOT_EARLIER";
  if (!operatorsFor(source, config).includes(condition.operator)) return "RULE_OPERATOR_NOT_ALLOWED";
  const codes = OPTION_OPERATORS.includes(condition.operator) ? ruleValueCodes(source) : null;
  if (codes && !codes.includes(condition.value ?? "")) return "RULE_UNKNOWN_OPTION";
  return null;
}

function hasMinAboveMax(question: FormQuestion): boolean {
  if (question.type === "number" && question.min !== undefined && question.max !== undefined && question.min > question.max) return true;
  return question.type === "photo" && (question.photoTags ?? []).some((tag) => tag.min > tag.max);
}

/** Questions whose type takes at least one rule operator (not auto fields or the equipment list). */
export function canBeRuleSource(question: FormQuestion, config: AssessmentFormConfig = DEFAULT_FORM_CONFIG): boolean {
  return operatorsFor(question, config).length > 0;
}

export function hasOwnOptions(question: FormQuestion): boolean {
  return CHOICE_FIELD_TYPES.includes(question.type) && !question.optionsFrom;
}

/** Every question in form order. */
export function allQuestions(form: AssessmentForm): FormQuestion[] {
  return form.sections.flatMap((section) => section.questions);
}

export function findQuestion(form: AssessmentForm, questionId: string): FormQuestion | undefined {
  return allQuestions(form).find((question) => question.id === questionId);
}

export interface FormCounts {
  sections: number;
  questions: number;
  shown: number;
  required: number;
}

export function countForm(form: AssessmentForm): FormCounts {
  const questions = allQuestions(form);
  return {
    sections: form.sections.length,
    questions: questions.length,
    shown: questions.filter((question) => question.shown).length,
    required: questions.filter((question) => question.shown && question.required).length,
  };
}

export function toFormSummary(form: AssessmentForm): AssessmentFormSummary {
  const counts = countForm(form);
  return {
    formCode: form.formCode,
    version: form.version,
    status: form.status,
    isDefault: form.isDefault,
    name: form.name,
    description: form.description,
    base: form.base,
    usedInPlans: form.usedInPlans,
    lastModifiedTime: form.lastModifiedTime,
    sectionCount: counts.sections,
    questionCount: counts.questions,
    shownQuestionCount: counts.shown,
  };
}

/** Default form first, then the most recently changed. */
export function sortFormSummaries(forms: AssessmentFormSummary[]): AssessmentFormSummary[] {
  return [...forms].sort((a, b) => {
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    return b.lastModifiedTime - a.lastModifiedTime;
  });
}

/** IDs of the questions whose rules use `questionId`. */
export function questionsUsing(form: AssessmentForm, questionId: string): string[] {
  return allQuestions(form)
    .filter((question) => question.rule?.conditions.some((condition) => condition.questionId === questionId))
    .map((question) => question.id);
}

/** Questions that come before `questionId` and can be used in its rule. */
export function ruleSourcesFor(form: AssessmentForm, questionId: string, config: AssessmentFormConfig = DEFAULT_FORM_CONFIG): FormQuestion[] {
  const questions = allQuestions(form);
  const index = questions.findIndex((question) => question.id === questionId);
  return questions.slice(0, Math.max(index, 0)).filter((question) => canBeRuleSource(question, config));
}

/** Label of an option code, looking at the question's own options and extra options. */
export function optionLabel(question: FormQuestion | undefined, code: string | undefined): string {
  if (!code) return "";
  const option = [...(question?.options ?? []), ...(question?.extraOptions ?? [])].find((item) => item.code === code);
  if (option) return option.label;
  if (code === "OTHER") return "Other";
  return code;
}

type Translate = (key: string, fallback: string) => string;

const OPERATOR_TEXT: Record<RuleOperator, [key: string, fallback: string]> = {
  is: ["ES_PM_ASSESSMENT_RULE_IS", "is"],
  isNot: ["ES_PM_ASSESSMENT_RULE_IS_NOT", "is not"],
  answered: ["ES_PM_ASSESSMENT_RULE_ANSWERED", "is answered"],
  notAnswered: ["ES_PM_ASSESSMENT_RULE_NOT_ANSWERED", "is not answered"],
  answeredAndNot: ["ES_PM_ASSESSMENT_RULE_ANSWERED_AND_NOT", "is answered and is not"],
  notIncludes: ["ES_PM_ASSESSMENT_RULE_NOT_INCLUDES", "does not include"],
  countGreaterThan: ["ES_PM_ASSESSMENT_RULE_COUNT_GREATER_THAN", "has more than"],
};

/** Label of an option source (sector list): its MDMS label key, with the English text as the fallback. */
export function optionSourceText(code: SectorListName, translate: Translate, config: AssessmentFormConfig = DEFAULT_FORM_CONFIG): string {
  const [key, fallback] = SECTOR_LIST_TEXT[code] ?? [code, code];
  return translate(config.optionSources.find((source) => source.code === code)?.labelKey ?? key, fallback);
}

/** Label of an operator: its MDMS label key, with the English text below as the fallback. */
export function operatorText(operator: RuleOperator, translate: Translate, config: AssessmentFormConfig = DEFAULT_FORM_CONFIG): string {
  const [key, fallback] = OPERATOR_TEXT[operator] ?? [operator, operator];
  return translate(config.operators.find((item) => item.code === operator)?.labelKey ?? key, fallback);
}

/** Plain-language rule, e.g. "Only when B4a is Yes" or "Only when E4 is answered and E4 does not include None". */
export function describeRule(form: AssessmentForm, rule: QuestionRule, translate: Translate): string {
  const parts = rule.conditions.map((condition) => {
    const source = findQuestion(form, condition.questionId);
    const operator = operatorText(condition.operator, translate);
    if (!VALUE_OPERATORS.includes(condition.operator)) return `${condition.questionId} ${operator}`;
    const value =
      condition.operator === "countGreaterThan"
        ? `${condition.value ?? ""} ${translate("ES_PM_ASSESSMENT_RULE_ITEMS", "item(s)")}`
        : optionLabel(source, condition.value);
    return `${condition.questionId} ${operator} ${value}`.trim();
  });
  const joiner =
    rule.join === "any" ? ` ${translate("ES_PM_ASSESSMENT_RULE_OR", "or")} ` : ` ${translate("ES_PM_ASSESSMENT_RULE_AND", "and")} `;
  return `${translate("ES_PM_ASSESSMENT_RULE_ONLY_WHEN", "Only when")} ${parts.join(joiner)}`;
}

/**
 * Publish checks (PRD §7): every section has a title, every shown question has text, every choice
 * question with its own options has at least two, no smallest value is above the largest, and every
 * rule is complete, points to an existing earlier question with an operator its type allows and, for choice
 * questions, to one of its current options. Switched-off questions are not checked.
 */
export function validateForPublish(form: AssessmentForm, config: AssessmentFormConfig = DEFAULT_FORM_CONFIG): PublishProblem[] {
  const problems: PublishProblem[] = [];
  if (!form.name.trim()) problems.push({ sectionCode: form.sections[0]?.code ?? "", code: "FORM_NO_NAME" });

  const seen = new Set<string>();
  for (const section of form.sections) {
    if (!section.title.trim()) problems.push({ sectionCode: section.code, code: "SECTION_NO_TITLE" });
    for (const question of section.questions) {
      const at = { sectionCode: section.code, questionId: question.id };
      if (question.shown) {
        if (!question.label.trim()) problems.push({ ...at, code: "QUESTION_NO_TEXT" });
        if (hasOwnOptions(question)) {
          const filled = (question.options ?? []).filter((option) => option.label.trim());
          if (filled.length < 2) problems.push({ ...at, code: "TOO_FEW_OPTIONS" });
        }
        if (hasMinAboveMax(question)) problems.push({ ...at, code: "MIN_ABOVE_MAX" });
        for (const condition of question.rule?.conditions ?? []) {
          const code = conditionProblem(form, condition, seen, config);
          if (code) problems.push({ ...at, code });
        }
      }
      seen.add(question.id);
    }
  }
  return problems;
}

/** Next free ID for a question added in the builder: X1, X2, … */
export function nextQuestionId(form: AssessmentForm): string {
  const ids = new Set(allQuestions(form).map((question) => question.id));
  let n = 1;
  while (ids.has(`X${n}`)) n += 1;
  return `X${n}`;
}

/** Next free section code: SECTION_1, SECTION_2, … */
export function nextSectionCode(form: AssessmentForm): string {
  const codes = new Set(form.sections.map((section) => section.code));
  let n = 1;
  while (codes.has(`SECTION_${n}`)) n += 1;
  return `SECTION_${n}`;
}

/** A new form code, unique enough for the static store; the real service will assign its own. */
export function newFormCode(now: number = Date.now()): string {
  return `FORM_${now.toString(36).toUpperCase()}`;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

/** "Duplicate": a new form (new code, draft v1, "(copy)" name) that points back to the version it came from. */
export function buildFormCopy(source: AssessmentForm, copyName: string, now: number = Date.now()): AssessmentForm {
  return {
    ...clone(source),
    formCode: newFormCode(now),
    version: 1,
    status: "DRAFT",
    isDefault: false,
    name: copyName,
    base: { formCode: source.formCode, version: source.version, name: source.name },
    lastModifiedTime: now,
  };
}

/**
 * A near-blank draft (decision 2a): keeps only the parts the platform needs on every form, taken
 * from the default form: the auto-filled end user details, B4a in an empty first section, and the
 * review section with I9.
 */
export function buildNewForm(
  defaultForm: AssessmentForm,
  texts: { name: string; description: string; firstSectionTitle: string },
  now: number = Date.now(),
): AssessmentForm {
  const first = defaultForm.sections[0];
  const last = defaultForm.sections[defaultForm.sections.length - 1];
  const b4a = findQuestion(defaultForm, "B4a");
  return {
    formCode: newFormCode(now),
    version: 1,
    status: "DRAFT",
    isDefault: false,
    name: texts.name,
    description: texts.description,
    lastModifiedTime: now,
    sections: [
      clone(first),
      { code: "SECTION_1", title: texts.firstSectionTitle, questions: b4a ? [clone(b4a)] : [] },
      clone(last),
    ],
  };
}

/** One line per publish problem, e.g. "B6n has no question text". */
export function publishProblemText(form: AssessmentForm, problem: PublishProblem, translate: Translate): string {
  const sectionNumber = form.sections.findIndex((section) => section.code === problem.sectionCode) + 1;
  const who = problem.questionId ?? "";
  switch (problem.code) {
    case "FORM_NO_NAME":
      return translate("ES_PM_ASSESSMENT_PROBLEM_NO_NAME", "The form has no name");
    case "SECTION_NO_TITLE":
      return `${translate("ES_PM_ASSESSMENT_SECTION", "Section")} ${sectionNumber} ${translate("ES_PM_ASSESSMENT_PROBLEM_NO_TITLE", "has no title")}`;
    case "QUESTION_NO_TEXT":
      return `${who} ${translate("ES_PM_ASSESSMENT_PROBLEM_NO_TEXT", "has no question text")}`;
    case "TOO_FEW_OPTIONS":
      return `${who} ${translate("ES_PM_ASSESSMENT_PROBLEM_FEW_OPTIONS", "needs at least two options")}`;
    case "RULE_INCOMPLETE":
      return `${who} ${translate("ES_PM_ASSESSMENT_PROBLEM_RULE_INCOMPLETE", "has an unfinished rule")}`;
    case "RULE_UNKNOWN_QUESTION":
      return `${who} ${translate("ES_PM_ASSESSMENT_PROBLEM_RULE_UNKNOWN", "has a rule on a question that no longer exists")}`;
    case "RULE_OPERATOR_NOT_ALLOWED":
      return `${who} ${translate("ES_PM_ASSESSMENT_PROBLEM_RULE_OPERATOR", "has a rule whose condition does not fit the question it checks")}`;
    case "RULE_UNKNOWN_OPTION":
      return `${who} ${translate("ES_PM_ASSESSMENT_PROBLEM_RULE_OPTION", "has a rule on an option that no longer exists")}`;
    case "MIN_ABOVE_MAX":
      return `${who} ${translate("ES_PM_ASSESSMENT_PROBLEM_MIN_ABOVE_MAX", "has a smallest value above its largest")}`;
    case "RULE_NOT_EARLIER":
      return `${who} ${translate("ES_PM_ASSESSMENT_PROBLEM_RULE_LATER", "has a rule on a question that comes after it")}`;
  }
}
