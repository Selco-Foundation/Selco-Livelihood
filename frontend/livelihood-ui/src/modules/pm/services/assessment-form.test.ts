import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeMdmsForms } from "@/test/fake-mdms-forms";
import { SAMPLE_ASSESSMENT_FORMS } from "../constants/assessment-forms/sample-forms";
import { buildFormCopy } from "../utils/assessment-form";
import {
  MDMS_CREATE_URL,
  createAssessmentForm,
  discardAssessmentForm,
  getAssessmentForm,
  getDefaultAssessmentForm,
  publishAssessmentForm,
  searchAssessmentFormRecords,
  startAssessmentFormVersion,
  updateAssessmentForm,
} from "./assessment-form";

const DEFAULT_KEY = { formCode: "LIVELIHOOD_SITE_ASSESSMENT", version: 3 };
const DRAFT_KEY = { formCode: "LIVELIHOOD_SITE_ASSESSMENT_KA_PILOT", version: 4 };
const QUICK = "AGRI_PROCESSING_QUICK_ASSESSMENT";
const user = { uuid: "pm-1" };

let mdms: ReturnType<typeof installFakeMdmsForms>;

beforeEach(() => {
  mdms = installFakeMdmsForms(SAMPLE_ASSESSMENT_FORMS);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("assessment forms in MDMS", () => {
  it("searches the active assessment.Form records with the token", async () => {
    const records = await searchAssessmentFormRecords("token-1", user);
    expect(records.map((record) => record.data.formCode)).toEqual([DEFAULT_KEY.formCode, DRAFT_KEY.formCode, QUICK]);
    const [url, body] = mdms.post.mock.calls[0] as [string, { RequestInfo: { authToken: string }; MdmsCriteria: Record<string, unknown> }];
    expect(url).toBe("/egov-mdms-service/v2/_search");
    expect(body.RequestInfo.authToken).toBe("token-1");
    expect(body.MdmsCriteria).toMatchObject({ schemaCode: "assessment.Form", isActive: true });
  });

  it("reads the published version or the draft by version, and the default form", async () => {
    expect((await getAssessmentForm(DEFAULT_KEY)).AssessmentForms[0]).toMatchObject({ status: "PUBLISHED", version: 3 });
    expect((await getAssessmentForm(DRAFT_KEY)).AssessmentForms[0]).toMatchObject({ status: "DRAFT", version: 4 });
    await expect(getAssessmentForm({ ...DEFAULT_KEY, version: 2 })).rejects.toThrow("ASSESSMENT_FORM_NOT_FOUND");
    expect((await getDefaultAssessmentForm()).formCode).toBe(DEFAULT_KEY.formCode);
  });

  it("creates a duplicate as a new unpublished record through the create workaround", async () => {
    const source = (await getAssessmentForm(DEFAULT_KEY)).AssessmentForms[0];
    const copy = buildFormCopy(source, "My copy");
    const created = (await createAssessmentForm(copy, "token-1", user)).AssessmentForms[0];

    expect(created).toMatchObject({ formCode: copy.formCode, name: "My copy", status: "DRAFT", version: 1, base: { formCode: DEFAULT_KEY.formCode, version: 3 } });
    expect(mdms.post.mock.calls.at(-1)?.[0]).toBe(MDMS_CREATE_URL);
    expect(mdms.records.get(copy.formCode)?.data).toMatchObject({ status: "DRAFT", version: 0, sections: [], draft: { version: 1, lastModifiedBy: "pm-1" } });
  });

  it("edits a published form as the next version in the same record, keeping the published one", async () => {
    const draft = (await startAssessmentFormVersion(QUICK, "token-1", user)).AssessmentForms[0];
    expect(draft).toMatchObject({ formCode: QUICK, status: "DRAFT", version: 2 });
    expect(mdms.records.size).toBe(3);
    expect((await getAssessmentForm({ formCode: QUICK, version: 1 })).AssessmentForms[0].status).toBe("PUBLISHED");

    // A second Edit opens the same draft.
    expect((await startAssessmentFormVersion(QUICK)).AssessmentForms[0].lastModifiedTime).toBe(draft.lastModifiedTime);

    const saved = (await updateAssessmentForm({ ...draft, name: "Quick v2" })).AssessmentForms[0];
    const published = (await publishAssessmentForm({ ...saved, name: "Quick v2 final" }, "token-1", user)).AssessmentForms[0];
    expect(published).toMatchObject({ status: "PUBLISHED", version: 2, name: "Quick v2 final" });
    expect(mdms.records.get(QUICK)?.data).toMatchObject({ version: 2, draft: null, publishedBy: "pm-1" });
    await expect(getAssessmentForm({ formCode: QUICK, version: 1 })).rejects.toThrow("ASSESSMENT_FORM_NOT_FOUND");
  });

  it("never edits the default form in place", async () => {
    await expect(startAssessmentFormVersion(DEFAULT_KEY.formCode)).rejects.toThrow("ASSESSMENT_DEFAULT_FORM_READ_ONLY");
  });

  it("refuses to save over a draft someone else saved later, and to save a published version", async () => {
    const draft = (await getAssessmentForm(DRAFT_KEY)).AssessmentForms[0];
    await updateAssessmentForm({ ...draft, name: "Saved elsewhere" });
    await expect(updateAssessmentForm({ ...draft, name: "Mine" })).rejects.toThrow("ASSESSMENT_FORM_CHANGED_ELSEWHERE");

    const published = (await getAssessmentForm(DEFAULT_KEY)).AssessmentForms[0];
    await expect(updateAssessmentForm({ ...published, name: "x" })).rejects.toThrow("ASSESSMENT_FORM_PUBLISHED_READ_ONLY");
  });

  it("saves into a draft that a lagging search does not show yet (right after Edit)", async () => {
    const draft = (await startAssessmentFormVersion(QUICK)).AssessmentForms[0];
    const record = mdms.records.get(QUICK)!;
    mdms.records.set(QUICK, { ...record, data: { ...record.data, draft: null } });

    const saved = (await updateAssessmentForm({ ...draft, name: "Saved anyway" })).AssessmentForms[0];
    expect(saved).toMatchObject({ version: 2, name: "Saved anyway" });
  });

  it("publishes a draft once", async () => {
    const draft = (await getAssessmentForm(DRAFT_KEY)).AssessmentForms[0];
    expect((await publishAssessmentForm(draft)).AssessmentForms[0]).toMatchObject({ status: "PUBLISHED", version: 4 });
    await expect(publishAssessmentForm(draft)).rejects.toThrow("ASSESSMENT_FORM_PUBLISHED_READ_ONLY");
  });

  it("discards an unpublished form by deactivating it, and a new version by dropping the draft", async () => {
    await expect(discardAssessmentForm(DEFAULT_KEY)).rejects.toThrow("ASSESSMENT_FORM_NOT_A_DRAFT");

    await discardAssessmentForm(DRAFT_KEY);
    expect(mdms.records.get(DRAFT_KEY.formCode)?.isActive).toBe(false);
    await expect(getAssessmentForm(DRAFT_KEY)).rejects.toThrow("ASSESSMENT_FORM_NOT_FOUND");

    await startAssessmentFormVersion(QUICK);
    await discardAssessmentForm({ formCode: QUICK, version: 2 });
    expect(mdms.records.get(QUICK)).toMatchObject({ isActive: true, data: { version: 1, draft: null } });
  });
});
