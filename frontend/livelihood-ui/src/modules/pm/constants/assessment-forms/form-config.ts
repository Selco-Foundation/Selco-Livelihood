import type { AssessmentFormConfig, FieldType, FieldTypeConfig, FieldTypeGroup, RuleOperator } from "../../types/assessment-form";

/**
 * The builder settings seeded into MDMS (`assessment.FieldType`, `assessment.RuleOperator`, `assessment.OptionSource`;
 * development/modules/assessment/mdms/build_payloads.py). The builder reads them from MDMS and falls back to these
 * when a list cannot be read, so it always works. Keep the two in step.
 */

const ANSWER: RuleOperator[] = ["answered", "notAnswered"];
const ONE_CHOICE: RuleOperator[] = ["is", "isNot", "answered", "notAnswered", "answeredAndNot"];
const MANY_CHOICES: RuleOperator[] = ["answered", "notAnswered", "notIncludes", "countGreaterThan"];
const CHOICE_SETTINGS = ["options", "allowOther", "optionsFrom", "extraOptions"];

const TYPES: [FieldType, FieldTypeGroup, string, string[], RuleOperator[]][] = [
  ["auto", "AUTO", "TEXT", [], []],
  ["text", "TEXT", "TEXT", ["multiline"], ANSWER],
  ["longtext", "TEXT", "TEXT", [], ANSWER],
  ["number", "NUMBERS", "NUMBER", ["min", "max", "warnAbove"], ANSWER],
  ["numunit", "NUMBERS", "NUMBER_UNIT", ["units", "unitsFrom"], ANSWER],
  ["qty", "NUMBERS", "QTY_PERIOD", ["units", "unitsFrom", "periods"], ANSWER],
  ["dims", "NUMBERS", "DIMS", [], ANSWER],
  ["single", "CHOICES", "OPTION_CODE", CHOICE_SETTINGS, ONE_CHOICE],
  ["multi", "CHOICES", "OPTION_CODES", CHOICE_SETTINGS, MANY_CHOICES],
  ["dropdown", "CHOICES", "OPTION_CODE", CHOICE_SETTINGS, ONE_CHOICE],
  ["grouped", "CHOICES", "OPTION_CODES", CHOICE_SETTINGS, MANY_CHOICES],
  ["picture", "CHOICES", "OPTION_CODE", ["options"], ONE_CHOICE],
  ["yesno", "CHOICES", "YESNO_NOTE", [], ["is", "isNot", "answered", "notAnswered"]],
  ["photodet", "MORE", "PHOTO_DETAILS", [], ANSWER],
  ["photo", "MORE", "PHOTOS", ["photoTags"], ANSWER],
  ["slots", "MORE", "SLOTS", [], ANSWER],
  ["equip", "MORE", "EQUIPMENT_LIST", [], []],
];

const fieldTypes: FieldTypeConfig[] = TYPES.map(([code, group, answer, settings, ruleOperators], index) => ({
  code,
  group,
  labelKey: `ES_PM_ASSESSMENT_TYPE_${code.toUpperCase()}`,
  order: index + 1,
  pickable: code !== "auto",
  answer,
  settings,
  ruleOperators,
}));

export const DEFAULT_FORM_CONFIG: AssessmentFormConfig = {
  fieldTypes,
  operators: [
    { code: "is", labelKey: "ES_PM_ASSESSMENT_RULE_IS", value: "OPTION", order: 1 },
    { code: "isNot", labelKey: "ES_PM_ASSESSMENT_RULE_IS_NOT", value: "OPTION", order: 2 },
    { code: "answered", labelKey: "ES_PM_ASSESSMENT_RULE_ANSWERED", value: "NONE", order: 3 },
    { code: "notAnswered", labelKey: "ES_PM_ASSESSMENT_RULE_NOT_ANSWERED", value: "NONE", order: 4 },
    { code: "answeredAndNot", labelKey: "ES_PM_ASSESSMENT_RULE_ANSWERED_AND_NOT", value: "OPTION", order: 5 },
    { code: "notIncludes", labelKey: "ES_PM_ASSESSMENT_RULE_NOT_INCLUDES", value: "OPTION", order: 6 },
    { code: "countGreaterThan", labelKey: "ES_PM_ASSESSMENT_RULE_COUNT_GREATER_THAN", value: "NUMBER", order: 7 },
  ],
  optionSources: [
    { code: "VALUE_CHAIN", labelKey: "ES_PM_ASSESSMENT_LIST_VALUE_CHAIN", use: "OPTIONS", followsSector: true },
    { code: "SCALE_UNITS", labelKey: "ES_PM_ASSESSMENT_LIST_SCALE_UNITS", use: "UNITS", followsSector: true },
    { code: "OUTPUT_UNITS", labelKey: "ES_PM_ASSESSMENT_LIST_OUTPUT_UNITS", use: "UNITS", followsSector: true },
    { code: "RECOMMENDED_SOLUTIONS", labelKey: "ES_PM_ASSESSMENT_LIST_SOLUTIONS", use: "OPTIONS", followsSector: true },
    { code: "SELECTED_ITEMS", labelKey: "ES_PM_ASSESSMENT_LIST_SELECTED_ITEMS", use: "OPTIONS", followsSector: false },
  ],
};
