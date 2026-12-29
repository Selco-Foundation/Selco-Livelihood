import type { AssessmentForm, AssessmentFormSummary, FormBaseRef, FormSection } from "../types/assessment-form";
import { toFormSummary } from "./assessment-form";

/**
 * One MDMS `assessment.Form` record per form (development/modules/assessment/10-mdms-schemas-lld.md §4): the top
 * level holds the last published version, `draft` the pending edits. A plan copies only the published part, so a
 * draft never reaches plans or the phone. The version goes up once per publish.
 */
export interface FormRecordDraft {
  version: number;
  name: string;
  description: string;
  sections: FormSection[];
  lastModifiedTime: number;
  lastModifiedBy?: string;
}

export interface FormRecordData {
  formCode: string;
  name: string;
  description: string;
  isDefault: boolean;
  /** DRAFT until the first publish. */
  status: "DRAFT" | "PUBLISHED";
  /** Published version; 0 before the first publish. */
  version: number;
  publishedTime: number | null;
  publishedBy: string | null;
  base: FormBaseRef | null;
  sections: FormSection[];
  draft: FormRecordDraft | null;
}

/** An MDMS v2 record as `_search`, `_create` and `_update` return it. */
export interface MdmsRecord<T> {
  id?: string;
  tenantId: string;
  schemaCode: string;
  uniqueIdentifier?: string;
  data: T;
  isActive: boolean;
  auditDetails?: { createdBy?: string; lastModifiedBy?: string; createdTime?: number; lastModifiedTime?: number };
}

export type FormRecord = MdmsRecord<FormRecordData>;

function clone<T>(value: T): T {
  return structuredClone(value);
}

const recordTime = (record: FormRecord) => record.auditDetails?.lastModifiedTime ?? record.auditDetails?.createdTime ?? 0;

/** The published version, or null before the first publish. */
export function publishedView(record: FormRecord): AssessmentForm | null {
  const data = record.data;
  if (data.status !== "PUBLISHED" || data.version < 1) return null;
  return {
    formCode: data.formCode,
    version: data.version,
    status: "PUBLISHED",
    isDefault: data.isDefault,
    name: data.name,
    description: data.description,
    ...(data.base ? { base: data.base } : {}),
    lastModifiedTime: data.publishedTime ?? recordTime(record),
    sections: clone(data.sections),
  };
}

/** The pending draft, or null when there is none. */
export function draftView(record: FormRecord): AssessmentForm | null {
  const { data } = record;
  if (!data.draft) return null;
  return {
    formCode: data.formCode,
    version: data.draft.version,
    status: "DRAFT",
    isDefault: data.isDefault,
    name: data.draft.name,
    description: data.draft.description,
    ...(data.base ? { base: data.base } : {}),
    lastModifiedTime: data.draft.lastModifiedTime,
    sections: clone(data.draft.sections),
  };
}

/** The view a page asks for by `formCode + version`: the draft or the published version. */
export function viewOf(record: FormRecord, version: number): AssessmentForm | null {
  const draft = draftView(record);
  if (draft && draft.version === version) return draft;
  const published = publishedView(record);
  return published && published.version === version ? published : null;
}

/** One list row per form: the published version (with `draftVersion` when edits are pending), else the draft. */
export function recordSummary(record: FormRecord): AssessmentFormSummary | null {
  const published = publishedView(record);
  const draft = draftView(record);
  if (published) return { ...toFormSummary(published), ...(draft ? { draftVersion: draft.version } : {}) };
  return draft ? toFormSummary(draft) : null;
}

/** Data of a new record for a new form or a duplicate: unpublished, everything in the draft. */
export function newRecordData(form: AssessmentForm, now: number, userUuid?: string): FormRecordData {
  return {
    formCode: form.formCode,
    name: form.name,
    description: form.description,
    isDefault: false,
    status: "DRAFT",
    version: 0,
    publishedTime: null,
    publishedBy: null,
    base: form.base ?? null,
    sections: [],
    draft: {
      version: 1,
      name: form.name,
      description: form.description,
      sections: clone(form.sections),
      lastModifiedTime: now,
      ...(userUuid ? { lastModifiedBy: userUuid } : {}),
    },
  };
}

/** "Edit" on a published form: a draft of the next version, starting from the published content. */
export function withNewVersionDraft(data: FormRecordData, now: number, userUuid?: string): FormRecordData {
  if (data.draft) return data;
  return {
    ...data,
    draft: {
      version: data.version + 1,
      name: data.name,
      description: data.description,
      sections: clone(data.sections),
      lastModifiedTime: now,
      ...(userUuid ? { lastModifiedBy: userUuid } : {}),
    },
  };
}

/** "Save draft": the edited view goes into `draft`; the published part is untouched. */
export function withSavedDraft(data: FormRecordData, form: AssessmentForm, now: number, userUuid?: string): FormRecordData {
  if (!data.draft || data.draft.version !== form.version) throw new Error("ASSESSMENT_FORM_NOT_A_DRAFT");
  return {
    ...data,
    draft: {
      version: data.draft.version,
      name: form.name,
      description: form.description,
      sections: clone(form.sections),
      lastModifiedTime: now,
      ...(userUuid ? { lastModifiedBy: userUuid } : {}),
    },
  };
}

/** "Publish": the draft becomes the published version and the draft is cleared. */
export function withPublishedDraft(data: FormRecordData, now: number, userUuid?: string): FormRecordData {
  if (!data.draft) throw new Error("ASSESSMENT_FORM_NOT_A_DRAFT");
  return {
    ...data,
    name: data.draft.name,
    description: data.draft.description,
    sections: clone(data.draft.sections),
    status: "PUBLISHED",
    version: data.draft.version,
    publishedTime: now,
    publishedBy: userUuid ?? null,
    draft: null,
  };
}

/** "Discard draft": an unpublished form is deactivated; a published one only loses its draft. */
export function discardedRecord(record: FormRecord): FormRecord {
  if (!record.data.draft) throw new Error("ASSESSMENT_FORM_NOT_A_DRAFT");
  if (record.data.status !== "PUBLISHED") return { ...record, isActive: false };
  return { ...record, data: { ...record.data, draft: null } };
}
