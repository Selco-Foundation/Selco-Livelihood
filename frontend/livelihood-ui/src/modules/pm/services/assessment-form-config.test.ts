import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { DEFAULT_FORM_CONFIG } from "../constants/assessment-forms/form-config";
import { fetchAssessmentFormConfig } from "./assessment-form-config";

const records = (items: unknown[]) => ({ data: { mdms: items.map((data) => ({ data, isActive: true })) } });

function answer(bySchema: Record<string, unknown[] | Error>) {
  return vi.spyOn(apiClient, "post").mockImplementation(async (_url: string, body: unknown) => {
    const schemaCode = (body as { MdmsCriteria: { schemaCode: string } }).MdmsCriteria.schemaCode;
    const result = bySchema[schemaCode] ?? [];
    if (result instanceof Error) throw result;
    return records(result);
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("fetchAssessmentFormConfig", () => {
  it("reads the three lists from MDMS v2 with the token", async () => {
    const single = { ...DEFAULT_FORM_CONFIG.fieldTypes.find((type) => type.code === "single")!, ruleOperators: ["is", "answered"] };
    const post = answer({
      "assessment.FieldType": [single],
      "assessment.RuleOperator": DEFAULT_FORM_CONFIG.operators,
      "assessment.OptionSource": DEFAULT_FORM_CONFIG.optionSources.slice(0, 1),
    });

    const config = await fetchAssessmentFormConfig("token-1", { uuid: "u1" });

    expect(config.fieldTypes).toEqual([single]);
    expect(config.optionSources.map((source) => source.code)).toEqual(["VALUE_CHAIN"]);
    expect(post).toHaveBeenCalledTimes(3);
    const [url, body] = post.mock.calls[0] as [string, { RequestInfo: { authToken: string }; MdmsCriteria: Record<string, unknown> }];
    expect(url).toBe("/egov-mdms-service/v2/_search");
    expect(body.RequestInfo.authToken).toBe("token-1");
    expect(body.MdmsCriteria).toMatchObject({ isActive: true });
  });

  it("falls back to the built-in list when a list fails or is empty", async () => {
    answer({ "assessment.FieldType": new Error("network"), "assessment.RuleOperator": [], "assessment.OptionSource": DEFAULT_FORM_CONFIG.optionSources });
    expect(await fetchAssessmentFormConfig()).toEqual(DEFAULT_FORM_CONFIG);
  });

  it("drops types and operators this app does not know", async () => {
    const text = DEFAULT_FORM_CONFIG.fieldTypes.find((type) => type.code === "text")!;
    answer({
      "assessment.FieldType": [{ ...text, ruleOperators: ["answered", "matchesRegex"] }, { ...text, code: "signature" }],
      "assessment.RuleOperator": [...DEFAULT_FORM_CONFIG.operators, { code: "matchesRegex", labelKey: "X", value: "NONE", order: 8 }],
    });
    const config = await fetchAssessmentFormConfig();
    expect(config.fieldTypes).toEqual([{ ...text, ruleOperators: ["answered"] }]);
    expect(config.operators.map((operator) => operator.code)).not.toContain("matchesRegex");
  });
});
