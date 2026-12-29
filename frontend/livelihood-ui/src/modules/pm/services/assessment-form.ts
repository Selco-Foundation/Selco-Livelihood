import type { AuthUser } from "@/shared/stores/auth-store";
import { ASSESSMENT_FORMS_STORAGE_KEY, SAMPLE_ASSESSMENT_FORMS } from "../constants/assessment-forms/sample-forms";
import type { AssessmentForm } from "../types/assessment-form";

/**
 * Assessment forms: the backend does not exist yet (forms in MDMS or an assessment service, see
 * development/modules/assessment/06-form-storage-draft.md). Until it does, every function below
 * reads and writes a static store kept in the browser's localStorage, seeded with the sample forms,
 * so drafts survive a reload. Each function marks its swap-over point: replace the body with the
 * real `apiClient` call and keep the signature and the response shape.
 *
 * The store enforces the same rules the real service must: published forms are never changed in
 * place, only drafts can be saved or discarded, and the default form is never deleted.
 */

export interface AssessmentFormResponse {
  AssessmentForms: AssessmentForm[];
}

export interface AssessmentFormKey {
  formCode: string;
  version: number;
}

function readStore(): AssessmentForm[] {
  const raw = globalThis.localStorage?.getItem(ASSESSMENT_FORMS_STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as AssessmentForm[];
    } catch {
      // A broken entry falls back to the sample forms below.
    }
  }
  return structuredClone([...SAMPLE_ASSESSMENT_FORMS]);
}

function writeStore(forms: AssessmentForm[]): void {
  globalThis.localStorage?.setItem(ASSESSMENT_FORMS_STORAGE_KEY, JSON.stringify(forms));
}

const sameKey = (form: AssessmentForm, key: AssessmentFormKey) => form.formCode === key.formCode && form.version === key.version;

function findOrThrow(forms: AssessmentForm[], key: AssessmentFormKey): AssessmentForm {
  const form = forms.find((item) => sameKey(item, key));
  if (!form) throw new Error("ASSESSMENT_FORM_NOT_FOUND");
  return form;
}

/** Future: `POST /assessment/v1/form/_search` (or MDMS `assessment.Form` search). */
export async function searchAssessmentForms(
  _accessToken?: string,
  _user?: AuthUser | null,
): Promise<AssessmentFormResponse> {
  return { AssessmentForms: readStore() };
}

/** Future: `POST /assessment/v1/form/_search` with `{ formCode, version }`. */
export async function getAssessmentForm(
  key: AssessmentFormKey,
  _accessToken?: string,
  _user?: AuthUser | null,
): Promise<AssessmentFormResponse> {
  return { AssessmentForms: [findOrThrow(readStore(), key)] };
}

/** Future: `POST /assessment/v1/form/_create`. Creates a draft (a new form or a copy). */
export async function createAssessmentForm(
  form: AssessmentForm,
  _accessToken?: string,
  _user?: AuthUser | null,
): Promise<AssessmentFormResponse> {
  const forms = readStore();
  if (forms.some((item) => sameKey(item, form))) throw new Error("ASSESSMENT_FORM_EXISTS");
  const created: AssessmentForm = { ...form, status: "DRAFT", isDefault: false, lastModifiedTime: Date.now() };
  writeStore([...forms, created]);
  return { AssessmentForms: [created] };
}

/** Future: `POST /assessment/v1/form/_update`. Saves a draft; published forms are read-only. */
export async function updateAssessmentForm(
  form: AssessmentForm,
  _accessToken?: string,
  _user?: AuthUser | null,
): Promise<AssessmentFormResponse> {
  const forms = readStore();
  const current = findOrThrow(forms, form);
  if (current.status !== "DRAFT") throw new Error("ASSESSMENT_FORM_PUBLISHED_READ_ONLY");
  const saved: AssessmentForm = { ...form, status: "DRAFT", isDefault: false, lastModifiedTime: Date.now() };
  writeStore(forms.map((item) => (sameKey(item, form) ? saved : item)));
  return { AssessmentForms: [saved] };
}

/** Future: `POST /assessment/v1/form/_publish`. The caller runs the publish checks first. */
export async function publishAssessmentForm(
  key: AssessmentFormKey,
  _accessToken?: string,
  _user?: AuthUser | null,
): Promise<AssessmentFormResponse> {
  const forms = readStore();
  const current = findOrThrow(forms, key);
  if (current.status !== "DRAFT") throw new Error("ASSESSMENT_FORM_ALREADY_PUBLISHED");
  const published: AssessmentForm = { ...current, status: "PUBLISHED", lastModifiedTime: Date.now() };
  writeStore(forms.map((item) => (sameKey(item, key) ? published : item)));
  return { AssessmentForms: [published] };
}

/** Future: `POST /assessment/v1/form/_discard`. Deletes a draft; published forms are never deleted. */
export async function discardAssessmentForm(
  key: AssessmentFormKey,
  _accessToken?: string,
  _user?: AuthUser | null,
): Promise<AssessmentFormResponse> {
  const forms = readStore();
  const current = findOrThrow(forms, key);
  if (current.status !== "DRAFT" || current.isDefault) throw new Error("ASSESSMENT_FORM_NOT_A_DRAFT");
  writeStore(forms.filter((item) => !sameKey(item, key)));
  return { AssessmentForms: [current] };
}
