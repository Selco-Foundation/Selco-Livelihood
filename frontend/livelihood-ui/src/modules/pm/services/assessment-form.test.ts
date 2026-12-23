import { beforeEach, describe, expect, it } from "vitest";
import { ASSESSMENT_FORMS_STORAGE_KEY } from "../constants/assessment-forms/sample-forms";
import { buildFormCopy } from "../utils/assessment-form";
import {
  createAssessmentForm,
  discardAssessmentForm,
  getAssessmentForm,
  publishAssessmentForm,
  searchAssessmentForms,
  updateAssessmentForm,
} from "./assessment-form";

const DEFAULT_KEY = { formCode: "LIVELIHOOD_SITE_ASSESSMENT", version: 3 };
const DRAFT_KEY = { formCode: "LIVELIHOOD_SITE_ASSESSMENT_KA_PILOT", version: 4 };

beforeEach(() => {
  localStorage.removeItem(ASSESSMENT_FORMS_STORAGE_KEY);
});

describe("static assessment form store", () => {
  it("starts with the three sample forms", async () => {
    const { AssessmentForms } = await searchAssessmentForms();
    expect(AssessmentForms.map((f) => [f.formCode, f.version, f.status])).toEqual([
      ["LIVELIHOOD_SITE_ASSESSMENT", 3, "PUBLISHED"],
      ["LIVELIHOOD_SITE_ASSESSMENT_KA_PILOT", 4, "DRAFT"],
      ["AGRI_PROCESSING_QUICK_ASSESSMENT", 1, "PUBLISHED"],
    ]);
  });

  it("keeps a created copy across reads (localStorage)", async () => {
    const source = (await getAssessmentForm(DEFAULT_KEY)).AssessmentForms[0];
    const copy = buildFormCopy(source, "My copy");
    await createAssessmentForm(copy);
    const again = await getAssessmentForm(copy);
    expect(again.AssessmentForms[0]).toMatchObject({ name: "My copy", status: "DRAFT", version: 4 });
    expect((await searchAssessmentForms()).AssessmentForms).toHaveLength(4);
  });

  it("saves a draft but refuses to change a published form", async () => {
    const draft = (await getAssessmentForm(DRAFT_KEY)).AssessmentForms[0];
    await updateAssessmentForm({ ...draft, name: "Renamed" });
    expect((await getAssessmentForm(DRAFT_KEY)).AssessmentForms[0].name).toBe("Renamed");

    const published = (await getAssessmentForm(DEFAULT_KEY)).AssessmentForms[0];
    await expect(updateAssessmentForm({ ...published, name: "x" })).rejects.toThrow("ASSESSMENT_FORM_PUBLISHED_READ_ONLY");
  });

  it("publishes a draft once", async () => {
    const published = await publishAssessmentForm(DRAFT_KEY);
    expect(published.AssessmentForms[0].status).toBe("PUBLISHED");
    await expect(publishAssessmentForm(DRAFT_KEY)).rejects.toThrow("ASSESSMENT_FORM_ALREADY_PUBLISHED");
  });

  it("discards drafts only", async () => {
    await expect(discardAssessmentForm(DEFAULT_KEY)).rejects.toThrow("ASSESSMENT_FORM_NOT_A_DRAFT");
    await discardAssessmentForm(DRAFT_KEY);
    await expect(getAssessmentForm(DRAFT_KEY)).rejects.toThrow("ASSESSMENT_FORM_NOT_FOUND");
  });

  it("falls back to the samples when the stored value is broken", async () => {
    localStorage.setItem(ASSESSMENT_FORMS_STORAGE_KEY, "{not json");
    expect((await searchAssessmentForms()).AssessmentForms).toHaveLength(3);
  });
});
