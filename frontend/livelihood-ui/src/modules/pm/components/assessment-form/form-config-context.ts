import { createContext, useContext } from "react";
import { DEFAULT_FORM_CONFIG } from "../../constants/assessment-forms/form-config";
import type { AssessmentFormConfig } from "../../types/assessment-form";

/**
 * Builder settings for the form page's components. The page provides the MDMS settings; anything rendered
 * without a provider (tests, previews) gets the built-in defaults.
 */
export const FormConfigContext = createContext<AssessmentFormConfig>(DEFAULT_FORM_CONFIG);

export const useFormConfig = () => useContext(FormConfigContext);
