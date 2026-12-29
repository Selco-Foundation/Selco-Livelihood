import { describe, expect, it } from "vitest";
import { DEFAULT_FORM_CONFIG } from "../constants/assessment-forms/form-config";
import { SAMPLE_ASSESSMENT_FORMS } from "../constants/assessment-forms/sample-forms";
import type { BuilderAction, BuilderState } from "./form-builder";
import { builderReducer, canMoveQuestion, canMoveSection, initBuilder, optionCode } from "./form-builder";
import { allQuestions, findQuestion, validateForPublish } from "./assessment-form";

const draft = SAMPLE_ASSESSMENT_FORMS[1]; // Karnataka pilot, a draft copy of the default form
const OPTS: [string, string] = ["Option 1", "Option 2"];

function run(...actions: BuilderAction[]): BuilderState {
  return actions.reduce(builderReducer, initBuilder(draft));
}
const ids = (state: BuilderState, sectionIndex: number) => state.form.sections[sectionIndex].questions.map((q) => q.id);

describe("builderReducer", () => {
  it("starts clean and marks edits as unsaved", () => {
    expect(initBuilder(draft).dirty).toBe(false);
    const state = run({ type: "setFormText", name: "Renamed" });
    expect(state.form.name).toBe("Renamed");
    expect(state.dirty).toBe(true);
    expect(draft.name).toBe("Livelihood site assessment (Karnataka pilot)");
  });

  it("clears the unsaved flag after a save", () => {
    const state = run({ type: "setFormText", name: "x" });
    expect(builderReducer(state, { type: "saved", form: state.form, submitted: state.form }).dirty).toBe(false);
  });

  it("keeps edits made while the save was running", () => {
    const submitted = run({ type: "setFormText", name: "x" });
    const edited = builderReducer(submitted, { type: "setFormText", name: "xy" });
    const after = builderReducer(edited, { type: "saved", form: { ...submitted.form, lastModifiedTime: 42 }, submitted: submitted.form });
    expect(after.form.name).toBe("xy");
    expect(after.form.lastModifiedTime).toBe(42);
    expect(after.dirty).toBe(true);
  });

  it("does not let a locked question (I9) get a rule", () => {
    const state = run({ type: "setRuleMode", questionId: "I9", mode: "when" }, { type: "addCondition", questionId: "I9" });
    expect(findQuestion(state.form, "I9")?.rule).toBeUndefined();
  });

  it("clears a rule value that no longer fits the new operator", () => {
    const e1a = findQuestion(draft, "E1a")!;
    expect(e1a.rule?.conditions[0]).toMatchObject({ questionId: "E1", operator: "is", value: "YES" });
    const kept = run({ type: "updateCondition", questionId: "E1a", index: 0, patch: { operator: "isNot" } });
    expect(findQuestion(kept.form, "E1a")?.rule?.conditions[0].value).toBe("YES");
    const cleared = run({ type: "updateCondition", questionId: "E1a", index: 0, patch: { operator: "countGreaterThan" } });
    expect(findQuestion(cleared.form, "E1a")?.rule?.conditions[0].value).toBe("");
  });

  it("updates an option by its code, and ignores an option that was removed meanwhile", () => {
    const removed = run({ type: "removeOption", questionId: "E1", index: 0 });
    const late = builderReducer(removed, { type: "updateOption", questionId: "E1", code: "YES", image: "data:image/png;base64,AA" });
    expect(findQuestion(late.form, "E1")?.options?.some((o) => o.image)).toBe(false);
  });

  it("adds a single-choice question after the selected one and opens it", () => {
    const state = run({ type: "addQuestion", sectionCode: "LIVELIHOOD_PROFILE", afterQuestionId: "B4a", optionLabels: OPTS });
    expect(ids(state, 1).slice(0, 3)).toEqual(["B4a", "X1", "B1"]);
    expect(state.selectedId).toBe("X1");
    expect(findQuestion(state.form, "X1")).toMatchObject({ type: "single", label: "", required: false, shown: true });
  });

  it("keeps new questions in End user details after the locked auto fields, wherever they are added or moved", () => {
    let state = run({ type: "addQuestion", sectionCode: "END_USER_DETAILS", afterQuestionId: "A1", optionLabels: OPTS });
    expect(ids(state, 0)).toEqual(["A1", "A2", "A3", "A4", "A5", "A6", "A7", "X1"]);
    expect(canMoveQuestion(state.form, "X1", -1)).toBe(false);
    expect(canMoveQuestion(state.form, "A7", 1)).toBe(false);
    state = builderReducer(state, { type: "moveQuestion", questionId: "X1", direction: -1 });
    state = builderReducer(state, { type: "moveQuestion", questionId: "A7", direction: 1 });
    expect(ids(state, 0)).toEqual(["A1", "A2", "A3", "A4", "A5", "A6", "A7", "X1"]);
    // Other sections still insert right after the given question.
    state = builderReducer(state, { type: "addQuestion", sectionCode: "LIVELIHOOD_PROFILE", afterQuestionId: "B4a", optionLabels: OPTS });
    expect(ids(state, 1)[1]).toBe("X2");
  });

  it("adds questions to End user details too (after the locked auto fields)", () => {
    const state = run({ type: "addQuestion", sectionCode: "END_USER_DETAILS", optionLabels: OPTS });
    expect(state.form.sections[0].questions.at(-1)).toMatchObject({ id: "X1", type: "single" });
    expect(state.form.sections[0].questions.at(-1)?.locked).toBeUndefined();
  });

  it("edits text, help, shown and required", () => {
    const state = run({ type: "updateQuestion", questionId: "B2", patch: { label: "Years", helpText: "h", shown: false, required: true } });
    expect(findQuestion(state.form, "B2")).toMatchObject({ label: "Years", helpText: "h", shown: false, required: true });
  });

  it("lets locked questions change only text, help and image", () => {
    const state = run(
      { type: "updateQuestion", questionId: "B4a", patch: { label: "New text", shown: false, required: false } },
      { type: "updateQuestion", questionId: "A1", patch: { label: "x", helpText: "help" } },
      { type: "changeType", questionId: "B4a", fieldType: "text", optionLabels: OPTS },
      { type: "deleteQuestion", questionId: "I9" },
      { type: "removeOption", questionId: "B4a", index: 0 },
    );
    expect(findQuestion(state.form, "B4a")).toMatchObject({ label: "New text", shown: true, required: true, type: "single" });
    expect(findQuestion(state.form, "B4a")?.options).toHaveLength(2);
    expect(findQuestion(state.form, "A1")).toMatchObject({ label: "Assessor name", helpText: "help" });
    expect(findQuestion(state.form, "I9")).toBeDefined();
  });

  it("gives a question the defaults of its new type and keeps its options", () => {
    const state = run(
      { type: "changeType", questionId: "B6n", fieldType: "multi", optionLabels: OPTS },
      { type: "changeType", questionId: "B2", fieldType: "photo", optionLabels: OPTS },
      { type: "changeType", questionId: "B3", fieldType: "single", optionLabels: OPTS },
    );
    expect(findQuestion(state.form, "B6n")?.options?.map((o) => o.label)).toEqual(OPTS);
    expect(findQuestion(state.form, "B2")?.photoTags).toHaveLength(1);
    expect(findQuestion(state.form, "B3")?.options).toHaveLength(5);
  });

  it("moves questions inside a section and across to the next one, but not into fixed sections", () => {
    let state = run({ type: "moveQuestion", questionId: "B1", direction: -1 });
    expect(ids(state, 1).slice(0, 2)).toEqual(["B1", "B4a"]);

    state = run({ type: "moveQuestion", questionId: "B6n", direction: 1 });
    expect(ids(state, 1)).not.toContain("B6n");
    expect(ids(state, 2)[0]).toBe("B6n");

    const draftState = run();
    expect(canMoveQuestion(draftState.form, "B4a", -1)).toBe(false); // first of section 2, next to End user details
    expect(canMoveQuestion(draftState.form, "A1", -1)).toBe(false);
    expect(canMoveQuestion(draftState.form, "I5e", 1)).toBe(false); // last before Review & submit
    expect(canMoveQuestion(draftState.form, "B6n", 1)).toBe(true);
  });

  it("duplicates a question as optional, right after it", () => {
    const state = run({ type: "duplicateQuestion", questionId: "B1", copySuffix: " (copy)" });
    expect(ids(state, 1).slice(1, 3)).toEqual(["B1", "X1"]);
    expect(findQuestion(state.form, "X1")).toMatchObject({ label: "Primary livelihood type (copy)", required: false });
    expect(findQuestion(state.form, "X1")?.rule).toEqual(findQuestion(state.form, "B1")?.rule);
  });

  it("deletes a question and drops the rule conditions that used it", () => {
    const state = run({ type: "deleteQuestion", questionId: "E1" });
    expect(findQuestion(state.form, "E1")).toBeUndefined();
    expect(findQuestion(state.form, "E1a")?.rule).toBeUndefined();
    expect(findQuestion(state.form, "E3b")?.rule?.conditions).toEqual([{ questionId: "E1a", operator: "is", value: "AGRICULTURAL_PUMP" }]);
    expect(validateForPublish(state.form)).toEqual([]);
  });

  it("adds, renames and removes options with stable codes", () => {
    const state = run(
      { type: "addOption", questionId: "E1", label: "" },
      { type: "updateOption", questionId: "E1", code: "OPT_3", label: "Sometimes" },
      { type: "updateOption", questionId: "E1", code: "YES", label: "Yes, metered" },
    );
    const e1 = findQuestion(state.form, "E1")!;
    expect(e1.options?.map((o) => [o.code, o.label])).toEqual([
      ["YES", "Yes, metered"],
      ["NO", "No"],
      ["OPT_3", "Sometimes"],
    ]);
    const removed = builderReducer(state, { type: "removeOption", questionId: "E1", index: 2 });
    expect(findQuestion(removed.form, "E1")?.options).toHaveLength(2);
  });

  it("edits photo tags", () => {
    const state = run(
      { type: "addPhotoTag", questionId: "C8", label: "Roof" },
      { type: "updatePhotoTag", questionId: "C8", index: 4, patch: { min: 1, max: 2 } },
      { type: "removePhotoTag", questionId: "C8", index: 0 },
    );
    expect(findQuestion(state.form, "C8")?.photoTags?.map((t) => [t.code, t.min, t.max])).toEqual([
      ["MACHINE_LOADS", 1, 12],
      ["SOLAR_INSTALLATION_SPACE", 2, 2],
      ["SITE_PHOTO", 2, 2],
      ["ROOF", 1, 2],
    ]);
  });

  it("builds a rule from the closest earlier question and edits it", () => {
    let state = run({ type: "setRuleMode", questionId: "B6n", mode: "always" });
    expect(findQuestion(state.form, "B6n")?.rule).toBeUndefined();

    state = builderReducer(state, { type: "setRuleMode", questionId: "B6n", mode: "when" });
    expect(findQuestion(state.form, "B6n")?.rule).toEqual({ join: "all", conditions: [{ questionId: "B6r", operator: "is", value: "" }] });

    state = [
      { type: "updateCondition", questionId: "B6n", index: 0, patch: { value: "LEADER_OR_OFFICE_BEARER" } },
      { type: "addCondition", questionId: "B6n" },
      { type: "updateCondition", questionId: "B6n", index: 1, patch: { questionId: "B6", operator: "answered" } },
      { type: "setRuleJoin", questionId: "B6n", join: "any" },
    ].reduce((s, a) => builderReducer(s, a as BuilderAction), state);
    expect(findQuestion(state.form, "B6n")?.rule).toEqual({
      join: "any",
      conditions: [
        { questionId: "B6r", operator: "is", value: "LEADER_OR_OFFICE_BEARER" },
        { questionId: "B6", operator: "answered", value: "" },
      ],
    });

    state = builderReducer(state, { type: "removeCondition", questionId: "B6n", index: 0 });
    state = builderReducer(state, { type: "removeCondition", questionId: "B6n", index: 0 });
    expect(findQuestion(state.form, "B6n")?.rule).toBeUndefined();
  });

  it("adds sections before Review & submit, moves and deletes only non-fixed ones", () => {
    let state = run({ type: "addSection", afterSectionCode: "REVIEW_AND_SUBMIT", title: "" });
    expect(state.form.sections.map((s) => s.code).slice(-2)).toEqual(["SECTION_1", "REVIEW_AND_SUBMIT"]);

    state = builderReducer(state, { type: "moveSection", sectionCode: "SECTION_1", direction: -1 });
    expect(state.form.sections.map((s) => s.code).slice(-3)).toEqual(["SECTION_1", "DECISION_MAKING_AND_SIGN_OFF", "REVIEW_AND_SUBMIT"]);
    expect(canMoveSection(state.form, "LIVELIHOOD_PROFILE", -1)).toBe(false);
    expect(canMoveSection(state.form, "END_USER_DETAILS", 1)).toBe(false);

    state = builderReducer(state, { type: "deleteSection", sectionCode: "SECTION_1" });
    expect(state.form.sections).toHaveLength(10);
    const notEmpty = builderReducer(state, { type: "deleteSection", sectionCode: "LIVELIHOOD_PROFILE" });
    expect(notEmpty.form.sections).toHaveLength(10);
  });

  it("makes a whole section required or optional, skipping locked questions", () => {
    const state = run({ type: "setSectionRequired", sectionCode: "LIVELIHOOD_PROFILE", required: false });
    const section = state.form.sections[1].questions;
    expect(section.find((q) => q.id === "B4a")?.required).toBe(true);
    expect(section.filter((q) => !q.locked).every((q) => !q.required)).toBe(true);
    expect(allQuestions(state.form)).toHaveLength(62);
  });
});

describe("optionCode", () => {
  it("makes UPPER_SNAKE codes, unique within the question", () => {
    expect(optionCode("Fish & prawns", [])).toBe("FISH_AND_PRAWNS");
    expect(optionCode("Yes", ["YES"])).toBe("YES_2");
    expect(optionCode("!!", [])).toBe("OPTION");
  });
});

describe("builderReducer rule operators (MDMS assessment.FieldType)", () => {
  const conditionOf = (state: BuilderState, id: string) => findQuestion(state.form, id)?.rule?.conditions[0];

  it("starts a new condition with the first operator its source allows", () => {
    // E5 (number) comes right before G2, so it is G2's default source.
    const state = run({ type: "setRuleMode", questionId: "G2", mode: "when" });
    expect(conditionOf(state, "G2")).toMatchObject({ questionId: "E5", operator: "answered" });
  });

  it("keeps an operator the new source allows and swaps one it does not", () => {
    let state = run(
      { type: "setRuleMode", questionId: "G2", mode: "when" },
      { type: "updateCondition", questionId: "G2", index: 0, patch: { questionId: "B4a", operator: "is" } },
    );
    expect(conditionOf(state, "G2")).toMatchObject({ questionId: "B4a", operator: "is" });

    state = builderReducer(state, { type: "updateCondition", questionId: "G2", index: 0, patch: { questionId: "B4" } });
    expect(conditionOf(state, "G2")).toMatchObject({ questionId: "B4", operator: "answered" });

    state = builderReducer(state, { type: "updateCondition", questionId: "G2", index: 0, patch: { operator: "notAnswered" } });
    state = builderReducer(state, { type: "updateCondition", questionId: "G2", index: 0, patch: { questionId: "B4a" } });
    expect(conditionOf(state, "G2")).toMatchObject({ questionId: "B4a", operator: "notAnswered" });
  });

  it("takes settings that arrive after the form, keeping them across a save", () => {
    const narrow = {
      ...DEFAULT_FORM_CONFIG,
      fieldTypes: DEFAULT_FORM_CONFIG.fieldTypes.map((type) => (type.code === "number" ? { ...type, ruleOperators: [] } : type)),
    };
    let state = builderReducer(initBuilder(draft), { type: "config", config: narrow });
    expect(state.dirty).toBe(false);
    state = builderReducer(state, { type: "setRuleMode", questionId: "G2", mode: "when" });
    // E5 (number) is no longer a rule source, so the condition starts on the question before it.
    expect(conditionOf(state, "G2")?.questionId).toBe("E4");
    state = builderReducer(state, { type: "saved", form: state.form, submitted: state.form });
    expect(state.config).toBe(narrow);
  });
});

