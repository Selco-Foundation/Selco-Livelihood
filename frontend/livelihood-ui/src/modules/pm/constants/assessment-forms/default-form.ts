import type { AssessmentForm } from "../../types/assessment-form";
// GENERATED data: default-form.json is written by
// development/modules/assessment/scripts/build-default-form.py from the client's engineering sheet
// (Assessment_form_engineering.xlsx). Do not edit the JSON by hand: change the sheet or the script
// and run it again. 10 sections, 62 questions, 186 fixed options, 39 rule conditions.
import defaultForm from "./default-form.json";

/** The default livelihood form. JSON keeps the generated data out of the code (and out of Sonar's duplication count). */
export const DEFAULT_ASSESSMENT_FORM = defaultForm as AssessmentForm;
