import { describe, expect, it } from "vitest";
import { DEFAULT_ASSESSMENT_FORM } from "../constants/assessment-forms/default-form";
import { DEFAULT_FORM_CONFIG } from "../constants/assessment-forms/form-config";
import type { AssessmentForm } from "../types/assessment-form";
import {
  allQuestions,
  buildFormCopy,
  canBeRuleSource,
  buildNewForm,
  countForm,
  describeRule,
  findQuestion,
  nextQuestionId,
  nextSectionCode,
  operatorText,
  operatorsFor,
  optionSourceText,
  publishProblemText,
  questionsUsing,
  ruleSourcesFor,
  sortFormSummaries,
  toFormSummary,
  validateForPublish,
} from "./assessment-form";

const translate = (_key: string, fallback: string) => fallback;
const form = () => structuredClone(DEFAULT_ASSESSMENT_FORM);

function editQuestion(source: AssessmentForm, id: string, change: (q: ReturnType<typeof allQuestions>[number]) => void) {
  const question = findQuestion(source, id);
  if (!question) throw new Error(`no ${id}`);
  change(question);
  return source;
}

describe("default form (generated from the engineering sheet)", () => {
  it("has the sheet's 10 sections and 62 questions, all shown", () => {
    expect(countForm(DEFAULT_ASSESSMENT_FORM)).toEqual({ sections: 10, questions: 62, shown: 62, required: 21 });
  });

  it("has unique question IDs and locks the auto fields, B4a and I9", () => {
    const ids = allQuestions(DEFAULT_ASSESSMENT_FORM).map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    const locked = allQuestions(DEFAULT_ASSESSMENT_FORM).filter((q) => q.locked).map((q) => q.id);
    expect(locked).toEqual(["A1", "A2", "A3", "A4", "A5", "A6", "A7", "B4a", "I9"]);
  });

  it("passes the publish checks", () => {
    expect(validateForPublish(DEFAULT_ASSESSMENT_FORM)).toEqual([]);
  });

  it("stores rule values as option codes", () => {
    expect(findQuestion(DEFAULT_ASSESSMENT_FORM, "B1")?.rule).toEqual({
      join: "all",
      conditions: [{ questionId: "B4a", operator: "is", value: "YES" }],
    });
  });
});

describe("describeRule", () => {
  it("writes a single condition with the option label", () => {
    const b1 = findQuestion(DEFAULT_ASSESSMENT_FORM, "B1")!;
    expect(describeRule(DEFAULT_ASSESSMENT_FORM, b1.rule!, translate)).toBe("Only when B4a is Yes");
  });

  it("joins 'any' rules with or, and counts with item(s)", () => {
    const b1b = findQuestion(DEFAULT_ASSESSMENT_FORM, "B1b")!;
    expect(describeRule(DEFAULT_ASSESSMENT_FORM, b1b.rule!, translate)).toBe(
      "Only when B1 is answered or B1p is answered and is not Not decided yet",
    );
    const b1m = findQuestion(DEFAULT_ASSESSMENT_FORM, "B1m")!;
    expect(describeRule(DEFAULT_ASSESSMENT_FORM, b1m.rule!, translate)).toBe("Only when B1b has more than 1 item(s)");
  });
});

describe("rule helpers", () => {
  it("lists the questions whose rules use a question", () => {
    expect(questionsUsing(DEFAULT_ASSESSMENT_FORM, "E1")).toEqual(["E1a", "E1b", "EB", "E2", "E3", "E3d"]);
  });

  it("offers only earlier questions as rule sources, without auto fields", () => {
    const sources = ruleSourcesFor(DEFAULT_ASSESSMENT_FORM, "B1").map((q) => q.id);
    expect(sources).toEqual(["B4a"]);
  });
});

describe("validateForPublish", () => {
  it("flags a shown question with no text, but not a switched-off one", () => {
    const blank = editQuestion(form(), "B6n", (q) => (q.label = " "));
    expect(validateForPublish(blank)).toEqual([
      { sectionCode: "LIVELIHOOD_PROFILE", questionId: "B6n", code: "QUESTION_NO_TEXT" },
    ]);
    const off = editQuestion(blank, "B6n", (q) => (q.shown = false));
    expect(validateForPublish(off)).toEqual([]);
  });

  it("needs two options on a choice question with its own options", () => {
    const one = editQuestion(form(), "E1", (q) => (q.options = q.options!.slice(0, 1)));
    expect(validateForPublish(one).map((p) => p.code)).toContain("TOO_FEW_OPTIONS");
  });

  it("flags unfinished rules and rules on later questions", () => {
    const unfinished = editQuestion(form(), "B1", (q) => (q.rule!.conditions[0].value = ""));
    expect(validateForPublish(unfinished)).toEqual([
      { sectionCode: "LIVELIHOOD_PROFILE", questionId: "B1", code: "RULE_INCOMPLETE" },
    ]);
    const later = editQuestion(form(), "B1", (q) => (q.rule = { join: "all", conditions: [{ questionId: "E1", operator: "answered" }] }));
    expect(validateForPublish(later).map((p) => p.code)).toEqual(["RULE_NOT_EARLIER"]);
    const missing = editQuestion(form(), "B1", (q) => (q.rule = { join: "all", conditions: [{ questionId: "ZZ", operator: "answered" }] }));
    expect(validateForPublish(missing).map((p) => p.code)).toEqual(["RULE_UNKNOWN_QUESTION"]);
  });

  it("flags a rule on an option that was removed, and a count that is not a number", () => {
    const removed = editQuestion(form(), "E1", (q) => (q.options = [...q.options!.filter((o) => o.code !== "YES"), { code: "OPT_3", label: "Sometimes" }]));
    const problems = validateForPublish(removed);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.every((p) => p.code === "RULE_UNKNOWN_OPTION")).toBe(true);
    expect(problems.map((p) => p.questionId)).toContain("E1a");
    const count = editQuestion(form(), "B1", (q) => (q.rule!.conditions[0].operator = "countGreaterThan"));
    expect(validateForPublish(count).map((p) => p.code)).toEqual(["RULE_INCOMPLETE"]);
  });

  it("flags a smallest value above the largest, for numbers and photo tags, but allows equal", () => {
    const number = editQuestion(form(), "B2", (q) => Object.assign(q, { min: 10, max: 5 }));
    expect(validateForPublish(number)).toEqual([{ sectionCode: "LIVELIHOOD_PROFILE", questionId: "B2", code: "MIN_ABOVE_MAX" }]);
    const equal = editQuestion(form(), "B2", (q) => Object.assign(q, { min: 5, max: 5 }));
    expect(validateForPublish(equal)).toEqual([]);
    const photo = editQuestion(form(), "C8", (q) => (q.photoTags![0] = { ...q.photoTags![0], min: 4, max: 2 }));
    expect(validateForPublish(photo).map((p) => p.code)).toEqual(["MIN_ABOVE_MAX"]);
  });

  it("flags an empty form name and section title", () => {
    const source = form();
    source.name = "";
    source.sections[1].title = "";
    expect(validateForPublish(source).map((p) => p.code)).toEqual(["FORM_NO_NAME", "SECTION_NO_TITLE"]);
  });
});

describe("new IDs", () => {
  it("picks the next free X and SECTION numbers", () => {
    const source = form();
    expect(nextQuestionId(source)).toBe("X1");
    source.sections[1].questions.push({ ...source.sections[1].questions[0], id: "X1" });
    expect(nextQuestionId(source)).toBe("X2");
    expect(nextSectionCode(source)).toBe("SECTION_1");
  });
});

describe("buildFormCopy", () => {
  it("makes a new form at draft v1 that points back to the source version", () => {
    const copy = buildFormCopy(DEFAULT_ASSESSMENT_FORM, "Livelihood site assessment (copy)", 1000);
    expect(copy).toMatchObject({
      version: 1,
      status: "DRAFT",
      isDefault: false,
      name: "Livelihood site assessment (copy)",
      lastModifiedTime: 1000,
      base: { formCode: "LIVELIHOOD_SITE_ASSESSMENT", version: 3, name: "Livelihood site assessment" },
    });
    expect(copy.formCode).not.toBe(DEFAULT_ASSESSMENT_FORM.formCode);
    expect(countForm(copy).questions).toBe(62);
    copy.sections[0].title = "changed";
    expect(DEFAULT_ASSESSMENT_FORM.sections[0].title).toBe("End user details");
  });
});

describe("buildNewForm", () => {
  it("keeps only the fixed parts: end user details, B4a, review with I9", () => {
    const created = buildNewForm(
      DEFAULT_ASSESSMENT_FORM,
      { name: "New assessment form", description: "", firstSectionTitle: "Section 1" },
      2000,
    );
    expect(created.sections.map((s) => [s.code, s.questions.map((q) => q.id)])).toEqual([
      ["END_USER_DETAILS", ["A1", "A2", "A3", "A4", "A5", "A6", "A7"]],
      ["SECTION_1", ["B4a"]],
      ["REVIEW_AND_SUBMIT", ["I9"]],
    ]);
    expect(created).toMatchObject({ version: 1, status: "DRAFT", isDefault: false });
    expect(created.usedInPlans).toBeUndefined();
    expect(validateForPublish(created)).toEqual([]);
  });
});

describe("summaries", () => {
  it("counts shown questions and puts the default form first", () => {
    const quick = buildFormCopy(DEFAULT_ASSESSMENT_FORM, "Quick", 5000);
    quick.sections[1].questions[0].shown = false;
    const rows = sortFormSummaries([toFormSummary(quick), toFormSummary(DEFAULT_ASSESSMENT_FORM)]);
    expect(rows.map((row) => row.name)).toEqual(["Livelihood site assessment", "Quick"]);
    expect(rows[1]).toMatchObject({ sectionCount: 10, questionCount: 62, shownQuestionCount: 61 });
  });
});

describe("operators per question type (MDMS assessment.FieldType)", () => {
  it("offers each type only its operators, in order", () => {
    const f = form();
    expect(operatorsFor(findQuestion(f, "B4a"))).toEqual(["is", "isNot", "answered", "notAnswered", "answeredAndNot"]);
    expect(operatorsFor(findQuestion(f, "B4"))).toEqual(["answered", "notAnswered", "notIncludes", "countGreaterThan"]);
    expect(operatorsFor(findQuestion(f, "B2"))).toEqual(["answered", "notAnswered"]);
    expect(operatorsFor(findQuestion(f, "A1"))).toEqual([]);
    expect(canBeRuleSource(findQuestion(f, "A1")!)).toBe(false);
  });

  it("blocks publishing a rule whose operator does not fit its source", () => {
    const f = form();
    const e5 = findQuestion(f, "E5")!;
    e5.rule = { join: "all", conditions: [{ questionId: "B4", operator: "is", value: "x" }] };
    expect(validateForPublish(f)).toContainEqual({ sectionCode: "ENERGY_ACCESS_AND_COST", questionId: "E5", code: "RULE_OPERATOR_NOT_ALLOWED" });
    expect(publishProblemText(f, { sectionCode: "ENERGY_ACCESS_AND_COST", questionId: "E5", code: "RULE_OPERATOR_NOT_ALLOWED" }, translate)).toBe(
      "E5 has a rule whose condition does not fit the question it checks",
    );
  });

  it("follows the MDMS settings when they narrow a type further", () => {
    const narrow = {
      ...DEFAULT_FORM_CONFIG,
      fieldTypes: DEFAULT_FORM_CONFIG.fieldTypes.map((type) => (type.code === "single" ? { ...type, ruleOperators: ["answered" as const] } : type)),
    };
    const f = form();
    expect(operatorsFor(findQuestion(f, "B4a"), narrow)).toEqual(["answered"]);
    // B1's rule "B4a is YES" is fine by default but not under the narrower settings.
    expect(validateForPublish(f)).toEqual([]);
    expect(validateForPublish(f, narrow).some((problem) => problem.questionId === "B1" && problem.code === "RULE_OPERATOR_NOT_ALLOWED")).toBe(true);
  });

  it("labels operators and option sources with the MDMS label keys", () => {
    const keyed = {
      ...DEFAULT_FORM_CONFIG,
      operators: DEFAULT_FORM_CONFIG.operators.map((operator) => (operator.code === "is" ? { ...operator, labelKey: "MY_IS" } : operator)),
      optionSources: DEFAULT_FORM_CONFIG.optionSources.map((source) => (source.code === "SCALE_UNITS" ? { ...source, labelKey: "MY_UNITS" } : source)),
    };
    const byKey = (key: string, fallback: string) => (key.startsWith("MY_") ? key : fallback);
    expect(operatorText("is", byKey, keyed)).toBe("MY_IS");
    expect(operatorText("isNot", byKey, keyed)).toBe("is not");
    expect(optionSourceText("SCALE_UNITS", byKey, keyed)).toBe("MY_UNITS");
  });
});

