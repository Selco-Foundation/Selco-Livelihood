import type { AssessmentForm } from "../../types/assessment-form";
import { DEFAULT_ASSESSMENT_FORM } from "./default-form";

/** Sample forms for the static version, the same as the client's prototype. */

function withQuestionsOff(form: AssessmentForm, isOff: (questionId: string) => boolean): AssessmentForm["sections"] {
  return structuredClone(form.sections).map((section) => ({
    ...section,
    questions: section.questions.map((question) => (isOff(question.id) ? { ...question, shown: false } : question)),
  }));
}

/** Draft copy for the Karnataka pilot: productivity and challenge questions switched off. */
const KARNATAKA_PILOT: AssessmentForm = {
  formCode: "LIVELIHOOD_SITE_ASSESSMENT_KA_PILOT",
  version: 4,
  status: "DRAFT",
  isDefault: false,
  name: "Livelihood site assessment (Karnataka pilot)",
  description: "Shorter version for the Karnataka pilot.",
  base: { formCode: DEFAULT_ASSESSMENT_FORM.formCode, version: DEFAULT_ASSESSMENT_FORM.version, name: DEFAULT_ASSESSMENT_FORM.name },
  usedInPlans: 0,
  lastModifiedTime: 1797915600000, // 2026-12-22 10:30 IST, sample
  sections: withQuestionsOff(DEFAULT_ASSESSMENT_FORM, (id) => ["F1", "F2", "G2", "G3"].includes(id)),
};

/** Published quick form: every productivity (F*) and resilience (G*) question switched off. */
const AGRI_PROCESSING_QUICK: AssessmentForm = {
  formCode: "AGRI_PROCESSING_QUICK_ASSESSMENT",
  version: 1,
  status: "PUBLISHED",
  isDefault: false,
  name: "Agri-processing quick assessment",
  description: "For agri-processing units: skips the productivity and resilience questions.",
  usedInPlans: 1,
  lastModifiedTime: 1797310800000, // 2026-12-15 10:30 IST, sample
  sections: withQuestionsOff(DEFAULT_ASSESSMENT_FORM, (id) => /^[FG]\d/.test(id)),
};

/** What the static store starts with. */
export const SAMPLE_ASSESSMENT_FORMS: readonly AssessmentForm[] = [DEFAULT_ASSESSMENT_FORM, KARNATAKA_PILOT, AGRI_PROCESSING_QUICK];

/** localStorage key of the static store (decision 1a: edits survive a reload). */
export const ASSESSMENT_FORMS_STORAGE_KEY = "livelihood-ui:pm:assessment-forms:v1";
