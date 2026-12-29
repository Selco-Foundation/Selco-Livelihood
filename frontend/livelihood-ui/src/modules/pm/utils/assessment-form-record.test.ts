import { describe, expect, it } from "vitest";
import { recordOf } from "@/test/fake-mdms-forms";
import { SAMPLE_ASSESSMENT_FORMS } from "../constants/assessment-forms/sample-forms";
import { discardedRecord, recordSummary, viewOf, withNewVersionDraft, withPublishedDraft } from "./assessment-form-record";

const [defaultForm, pilotDraft, quick] = SAMPLE_ASSESSMENT_FORMS;

describe("assessment.Form records", () => {
  it("lists a published form once, with the version its draft will publish as", () => {
    const record = recordOf(quick);
    expect(recordSummary(record)).toMatchObject({ version: 1, status: "PUBLISHED" });
    expect(recordSummary(record)?.draftVersion).toBeUndefined();

    const editing = { ...record, data: withNewVersionDraft(record.data, 5) };
    expect(recordSummary(editing)).toMatchObject({ version: 1, status: "PUBLISHED", draftVersion: 2 });
  });

  it("lists a never-published form as its draft", () => {
    expect(recordSummary(recordOf(pilotDraft))).toMatchObject({ version: 4, status: "DRAFT" });
  });

  it("keeps the published content untouched while a draft is edited, and replaces it on publish", () => {
    const record = recordOf(quick);
    const data = withNewVersionDraft(record.data, 5, "pm-1");
    data.draft!.name = "Changed";
    expect(viewOf({ ...record, data }, 1)?.name).toBe(quick.name);
    expect(viewOf({ ...record, data }, 2)).toMatchObject({ name: "Changed", status: "DRAFT", lastModifiedTime: 5 });

    const published = withPublishedDraft(data, 9, "pm-1");
    expect(published).toMatchObject({ name: "Changed", version: 2, publishedTime: 9, publishedBy: "pm-1", draft: null });
    expect(viewOf({ ...record, data: published }, 1)).toBeNull();
  });

  it("does not start a second draft over one in progress", () => {
    const data = withNewVersionDraft(recordOf(quick).data, 5);
    expect(withNewVersionDraft(data, 6)).toBe(data);
  });

  it("deactivates a discarded never-published form but keeps a published one", () => {
    expect(discardedRecord(recordOf(pilotDraft)).isActive).toBe(false);
    const record = recordOf(quick);
    const kept = discardedRecord({ ...record, data: withNewVersionDraft(record.data, 5) });
    expect(kept).toMatchObject({ isActive: true, data: { version: 1, draft: null } });
    expect(() => discardedRecord(recordOf(defaultForm))).toThrow("ASSESSMENT_FORM_NOT_A_DRAFT");
  });
});
