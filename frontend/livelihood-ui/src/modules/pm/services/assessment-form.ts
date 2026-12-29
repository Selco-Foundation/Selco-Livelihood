import { apiClient, tenantId } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { AuthUser } from "@/shared/stores/auth-store";
import type { AssessmentForm } from "../types/assessment-form";
import {
  type FormRecord,
  type FormRecordData,
  discardedRecord,
  draftView,
  newRecordData,
  publishedView,
  viewOf,
  withNewVersionDraft,
  withPublishedDraft,
  withSavedDraft,
} from "../utils/assessment-form-record";

/**
 * Assessment forms in MDMS v2, schema `assessment.Form`, one record per form
 * (development/modules/assessment/10-mdms-schemas-lld.md). The screens work with views of a record: the published
 * version and the pending draft (`utils/assessment-form-record.ts`). Saves return the record MDMS sends back,
 * so the page never waits for a search to catch up.
 */

export const ASSESSMENT_FORM_SCHEMA = "assessment.Form";

/**
 * MDMS create. The MDMS build on every env lacks `/v2/_create/{schemaCode}` (development/modules/assessment/
 * 11-mdms-create-fix-options.md), so create goes to `/v2/_create` with the schema code in the body. When MDMS is
 * fixed, change this to `/egov-mdms-service/v2/_create/${ASSESSMENT_FORM_SCHEMA}`.
 */
export const MDMS_CREATE_URL = "/egov-mdms-service/v2/_create";
const MDMS_SEARCH_URL = "/egov-mdms-service/v2/_search";
const MDMS_UPDATE_URL = `/egov-mdms-service/v2/_update/${ASSESSMENT_FORM_SCHEMA}`;

export interface AssessmentFormResponse {
  AssessmentForms: AssessmentForm[];
}

export interface AssessmentFormKey {
  formCode: string;
  version: number;
}

interface MdmsResponse {
  mdms?: FormRecord[];
}

const userUuid = (user?: AuthUser | null) => user?.uuid;

async function searchRecords(formCodes: string[] | undefined, accessToken?: string, user?: AuthUser | null): Promise<FormRecord[]> {
  const { data } = await apiClient.post<MdmsResponse>(MDMS_SEARCH_URL, {
    RequestInfo: createRequestInfo(accessToken, user),
    MdmsCriteria: {
      tenantId: tenantId(),
      schemaCode: ASSESSMENT_FORM_SCHEMA,
      isActive: true,
      limit: 500,
      offset: 0,
      ...(formCodes ? { uniqueIdentifiers: formCodes } : {}),
    },
  });
  return data.mdms ?? [];
}

async function getRecord(formCode: string, accessToken?: string, user?: AuthUser | null): Promise<FormRecord> {
  const record = (await searchRecords([formCode], accessToken, user))[0];
  if (!record) throw new Error("ASSESSMENT_FORM_NOT_FOUND");
  return record;
}

/** The saved record from the response, or what was sent when MDMS answers without it. */
const savedRecord = (data: MdmsResponse, sent: FormRecord): FormRecord => data.mdms?.[0] ?? sent;

async function createRecord(data: FormRecordData, accessToken?: string, user?: AuthUser | null): Promise<FormRecord> {
  const sent: FormRecord = { tenantId: tenantId(), schemaCode: ASSESSMENT_FORM_SCHEMA, data, isActive: true };
  const response = await apiClient.post<MdmsResponse>(MDMS_CREATE_URL, { RequestInfo: createRequestInfo(accessToken, user), Mdms: sent });
  return savedRecord(response.data, sent);
}

async function updateRecord(record: FormRecord, accessToken?: string, user?: AuthUser | null): Promise<FormRecord> {
  const response = await apiClient.post<MdmsResponse>(MDMS_UPDATE_URL, { RequestInfo: createRequestInfo(accessToken, user), Mdms: record });
  return savedRecord(response.data, record);
}

function viewOrThrow(view: AssessmentForm | null): AssessmentForm {
  if (!view) throw new Error("ASSESSMENT_FORM_NOT_FOUND");
  return view;
}

/** Every active form record (the list builds one row per record). */
export async function searchAssessmentFormRecords(accessToken?: string, user?: AuthUser | null): Promise<FormRecord[]> {
  return searchRecords(undefined, accessToken, user);
}

/** The published default form, which new forms start from. */
export async function getDefaultAssessmentForm(accessToken?: string, user?: AuthUser | null): Promise<AssessmentForm> {
  const record = (await searchRecords(undefined, accessToken, user)).find((item) => item.data.isDefault);
  return viewOrThrow(record ? publishedView(record) : null);
}

/** One version of a form: the published version or the draft. */
export async function getAssessmentForm(key: AssessmentFormKey, accessToken?: string, user?: AuthUser | null): Promise<AssessmentFormResponse> {
  return { AssessmentForms: [viewOrThrow(viewOf(await getRecord(key.formCode, accessToken, user), key.version))] };
}

/** A new form or a duplicate: a new record whose content is all in its draft (version 1). */
export async function createAssessmentForm(form: AssessmentForm, accessToken?: string, user?: AuthUser | null): Promise<AssessmentFormResponse> {
  const record = await createRecord(newRecordData(form, Date.now(), userUuid(user)), accessToken, user);
  return { AssessmentForms: [viewOrThrow(draftView(record))] };
}

/** "Edit" on a published form: starts the draft of the next version (or returns the one already started). */
export async function startAssessmentFormVersion(formCode: string, accessToken?: string, user?: AuthUser | null): Promise<AssessmentFormResponse> {
  const record = await getRecord(formCode, accessToken, user);
  if (record.data.isDefault) throw new Error("ASSESSMENT_DEFAULT_FORM_READ_ONLY");
  if (record.data.draft) return { AssessmentForms: [viewOrThrow(draftView(record))] };
  const saved = await updateRecord({ ...record, data: withNewVersionDraft(record.data, Date.now(), userUuid(user)) }, accessToken, user);
  return { AssessmentForms: [viewOrThrow(draftView(saved))] };
}

/**
 * The record to save a draft into. Refuses (`ASSESSMENT_FORM_CHANGED_ELSEWHERE`) when someone else saved the draft
 * after this page loaded it: MDMS update has no version check, so the last save would otherwise win silently.
 * A search may lag behind the last save (UAT shows updates after ~15 s), so an older draft, or no draft yet right
 * after "Edit", is not a clash.
 */
async function recordForDraft(form: AssessmentForm, accessToken?: string, user?: AuthUser | null): Promise<FormRecord> {
  const record = await getRecord(form.formCode, accessToken, user);
  const { draft } = record.data;
  if (!draft) {
    if (form.version !== record.data.version + 1) throw new Error("ASSESSMENT_FORM_PUBLISHED_READ_ONLY");
    return { ...record, data: withNewVersionDraft(record.data, form.lastModifiedTime, userUuid(user)) };
  }
  if (draft.version !== form.version) throw new Error("ASSESSMENT_FORM_PUBLISHED_READ_ONLY");
  if (draft.lastModifiedTime > form.lastModifiedTime) throw new Error("ASSESSMENT_FORM_CHANGED_ELSEWHERE");
  return record;
}

/** "Save draft". */
export async function updateAssessmentForm(form: AssessmentForm, accessToken?: string, user?: AuthUser | null): Promise<AssessmentFormResponse> {
  const record = await recordForDraft(form, accessToken, user);
  const saved = await updateRecord({ ...record, data: withSavedDraft(record.data, form, Date.now(), userUuid(user)) }, accessToken, user);
  return { AssessmentForms: [viewOrThrow(draftView(saved))] };
}

/**
 * "Publish": saves the edits and makes the draft the published version in one update, so it never publishes an
 * older draft that a lagging search returned. The caller runs the publish checks first.
 */
export async function publishAssessmentForm(form: AssessmentForm, accessToken?: string, user?: AuthUser | null): Promise<AssessmentFormResponse> {
  const record = await recordForDraft(form, accessToken, user);
  const now = Date.now();
  const data = withPublishedDraft(withSavedDraft(record.data, form, now, userUuid(user)), now, userUuid(user));
  const saved = await updateRecord({ ...record, data }, accessToken, user);
  return { AssessmentForms: [viewOrThrow(publishedView(saved))] };
}

/** "Discard draft": a never-published form is deactivated; a published one keeps its published version. */
export async function discardAssessmentForm(key: AssessmentFormKey, accessToken?: string, user?: AuthUser | null): Promise<AssessmentFormResponse> {
  const record = await getRecord(key.formCode, accessToken, user);
  if (record.data.draft?.version !== key.version) throw new Error("ASSESSMENT_FORM_NOT_A_DRAFT");
  const discarded = viewOrThrow(draftView(record));
  await updateRecord(discardedRecord(record), accessToken, user);
  return { AssessmentForms: [discarded] };
}
