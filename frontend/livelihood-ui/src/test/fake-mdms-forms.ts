import { vi } from "vitest";
import { apiClient } from "@/shared";
import type { AssessmentForm } from "@/modules/pm/types/assessment-form";
import type { FormRecord, FormRecordData } from "@/modules/pm/utils/assessment-form-record";

/** An `assessment.Form` record holding `form` as its published version or as its only (unpublished) draft. */
export function recordOf(form: AssessmentForm): FormRecord {
  const published = form.status === "PUBLISHED";
  const data: FormRecordData = {
    formCode: form.formCode,
    name: form.name,
    description: form.description,
    isDefault: form.isDefault,
    status: form.status,
    version: published ? form.version : 0,
    publishedTime: published ? form.lastModifiedTime : null,
    publishedBy: null,
    base: form.base ?? null,
    sections: published ? structuredClone(form.sections) : [],
    draft: published
      ? null
      : { version: form.version, name: form.name, description: form.description, sections: structuredClone(form.sections), lastModifiedTime: form.lastModifiedTime },
  };
  return { id: `id-${form.formCode}`, tenantId: "livelihood", schemaCode: "assessment.Form", uniqueIdentifier: form.formCode, data, isActive: true };
}

/**
 * In-memory MDMS v2 for `assessment.Form`: answers `apiClient.post` for `_search`, `_create` (the workaround URL)
 * and `_update/assessment.Form` like the real service, so tests run the real service and record logic.
 */
export function installFakeMdmsForms(forms: readonly AssessmentForm[]) {
  const records = new Map(forms.map((form) => [form.formCode, recordOf(form)]));
  const post = vi.spyOn(apiClient, "post").mockImplementation(async (url: string, body: unknown) => {
    const request = body as { MdmsCriteria?: { uniqueIdentifiers?: string[]; isActive?: boolean }; Mdms?: FormRecord };
    if (url.endsWith("/v2/_search")) {
      const codes = request.MdmsCriteria?.uniqueIdentifiers;
      const found = [...records.values()].filter(
        (record) => (!codes || codes.includes(record.data.formCode)) && (request.MdmsCriteria?.isActive !== true || record.isActive),
      );
      return { data: { mdms: structuredClone(found) } };
    }
    const record = structuredClone(request.Mdms!);
    if (url.endsWith("/v2/_create")) {
      if (records.has(record.data.formCode)) throw new Error("DUPLICATE_RECORD");
      const created = { ...record, id: `id-${record.data.formCode}`, uniqueIdentifier: record.data.formCode };
      records.set(record.data.formCode, created);
      return { data: { mdms: [structuredClone(created)] } };
    }
    if (url.endsWith("/v2/_update/assessment.Form")) {
      if (!records.has(record.data.formCode)) throw new Error("RECORD_NOT_FOUND");
      records.set(record.data.formCode, record);
      return { data: { mdms: [structuredClone(record)] } };
    }
    throw new Error(`unexpected POST ${url}`);
  });
  return { records, post };
}
