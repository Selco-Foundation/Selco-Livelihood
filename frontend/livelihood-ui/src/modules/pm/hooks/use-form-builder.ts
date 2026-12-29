import { extractApiErrorMessage, translateOr, useTranslate } from "@/shared";
import { toast } from "@/ui";
import { useEffect, useReducer } from "react";
import type { AssessmentForm, AssessmentFormConfig } from "../types/assessment-form";
import { builderReducer, initBuilder } from "../utils/form-builder";
import { useSaveAssessmentFormDraft } from "./use-assessment-form-mutations";

/** The draft being edited on the form page, and "Save draft". `config` (MDMS) may arrive after the form. */
export function useFormBuilder(form: AssessmentForm, config: AssessmentFormConfig) {
  const { t } = useTranslate();
  const [state, dispatch] = useReducer(builderReducer, form, (loaded) => initBuilder(loaded, config));
  useEffect(() => {
    dispatch({ type: "config", config });
  }, [config]);
  const saveDraft = useSaveAssessmentFormDraft();

  const save = () => {
    const submitted = state.form;
    saveDraft.mutate(submitted, {
      onSuccess: (saved) => {
        dispatch({ type: "saved", form: saved, submitted });
        toast.success(translateOr(t, "ES_PM_ASSESSMENT_DRAFT_SAVED", "Draft saved"));
      },
      onError: (error) =>
        toast.error(translateOr(t, "ES_PM_ASSESSMENT_SAVE_FAILED", "Could not save the draft"), {
          description: extractApiErrorMessage(error) ?? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again."),
        }),
    });
  };

  return { state, dispatch, save, isSaving: saveDraft.isPending };
}
