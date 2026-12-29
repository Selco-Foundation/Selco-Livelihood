import { apiClient, tenantId } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { AuthUser } from "@/shared/stores/auth-store";
import { DEFAULT_FORM_CONFIG } from "../constants/assessment-forms/form-config";
import type { AssessmentFormConfig, FieldTypeConfig, OptionSourceConfig, RuleOperatorConfig } from "../types/assessment-form";

/**
 * The builder settings in MDMS: `assessment.FieldType`, `assessment.RuleOperator`, `assessment.OptionSource`
 * (development/modules/assessment/10-mdms-schemas-lld.md §5). Each list falls back to the built-in one when it
 * cannot be read or is empty, and only codes this app knows are kept: the meaning of a type or an operator is in code.
 */

interface MdmsResponse<T> {
  mdms?: { data: T; isActive?: boolean }[];
}

async function searchSchema<T>(schemaCode: string, accessToken?: string, user?: AuthUser | null): Promise<T[]> {
  const { data } = await apiClient.post<MdmsResponse<T>>("/egov-mdms-service/v2/_search", {
    RequestInfo: createRequestInfo(accessToken, user),
    MdmsCriteria: { tenantId: tenantId(), schemaCode, isActive: true, limit: 200, offset: 0 },
  });
  return (data.mdms ?? []).map((record) => record.data);
}

/** The MDMS list restricted to known codes, or the built-in list when nothing usable came back. */
function knownOrDefault<T extends { code: string }>(fetched: T[] | null, defaults: T[]): T[] {
  const known = new Set(defaults.map((item) => item.code));
  const usable = (fetched ?? []).filter((item) => known.has(item.code));
  return usable.length > 0 ? usable : defaults;
}

async function orNull<T>(request: Promise<T[]>): Promise<T[] | null> {
  try {
    return await request;
  } catch {
    return null;
  }
}

export async function fetchAssessmentFormConfig(accessToken?: string, user?: AuthUser | null): Promise<AssessmentFormConfig> {
  const [fieldTypes, operators, optionSources] = await Promise.all([
    orNull(searchSchema<FieldTypeConfig>("assessment.FieldType", accessToken, user)),
    orNull(searchSchema<RuleOperatorConfig>("assessment.RuleOperator", accessToken, user)),
    orNull(searchSchema<OptionSourceConfig>("assessment.OptionSource", accessToken, user)),
  ]);
  const knownOperators = knownOrDefault(operators, DEFAULT_FORM_CONFIG.operators);
  const operatorCodes = new Set(knownOperators.map((operator) => operator.code));
  return {
    fieldTypes: knownOrDefault(fieldTypes, DEFAULT_FORM_CONFIG.fieldTypes).map((fieldType) => ({
      ...fieldType,
      ruleOperators: (fieldType.ruleOperators ?? []).filter((code) => operatorCodes.has(code)),
    })),
    operators: knownOperators,
    optionSources: knownOrDefault(optionSources, DEFAULT_FORM_CONFIG.optionSources),
  };
}
