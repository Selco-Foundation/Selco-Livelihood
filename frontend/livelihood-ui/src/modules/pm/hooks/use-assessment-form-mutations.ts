import { useAuthStore } from "@/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  type AssessmentFormKey,
  createAssessmentForm,
  discardAssessmentForm,
  getAssessmentForm,
  publishAssessmentForm,
  searchAssessmentForms,
  updateAssessmentForm,
} from "../services/assessment-form";
import type { AssessmentForm } from "../types/assessment-form";
import { buildFormCopy, buildNewForm, validateForPublish } from "../utils/assessment-form";
import { pmKeys } from "./query-keys";

function useAuth() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  return { accessToken: accessToken ?? undefined, user };
}

/** Refreshes the forms list and every form read after any change. */
function useInvalidateForms() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: pmKeys.assessmentForms() });
}

/** "+ Create new form": a near-blank draft v1 built from the default form's fixed parts. */
export function useCreateAssessmentForm() {
  const { accessToken, user } = useAuth();
  const invalidate = useInvalidateForms();
  return useMutation({
    mutationFn: async (texts: Parameters<typeof buildNewForm>[1]) => {
      const { AssessmentForms } = await searchAssessmentForms(accessToken, user);
      const defaultForm = AssessmentForms.find((form) => form.isDefault);
      if (!defaultForm) throw new Error("ASSESSMENT_DEFAULT_FORM_MISSING");
      const response = await createAssessmentForm(buildNewForm(defaultForm, texts), accessToken, user);
      return response.AssessmentForms[0];
    },
    onSuccess: invalidate,
  });
}

/** "Customise a copy": a draft with version + 1 that points back to the source form. */
export function useCopyAssessmentForm() {
  const { accessToken, user } = useAuth();
  const invalidate = useInvalidateForms();
  return useMutation({
    mutationFn: async (input: { source: AssessmentFormKey; copySuffix: string }) => {
      const source = (await getAssessmentForm(input.source, accessToken, user)).AssessmentForms[0];
      const response = await createAssessmentForm(buildFormCopy(source, `${source.name} ${input.copySuffix}`), accessToken, user);
      return response.AssessmentForms[0];
    },
    onSuccess: invalidate,
  });
}

/** "Save draft". */
export function useSaveAssessmentFormDraft() {
  const { accessToken, user } = useAuth();
  const invalidate = useInvalidateForms();
  return useMutation({
    mutationFn: async (form: AssessmentForm) => (await updateAssessmentForm(form, accessToken, user)).AssessmentForms[0],
    onSuccess: invalidate,
  });
}

/**
 * "Publish": saves the latest edits, then publishes. Refuses (`ASSESSMENT_FORM_PUBLISH_CHECKS`)
 * when the publish checks fail; the builder runs the same checks first to point at the problem.
 */
export function usePublishAssessmentForm() {
  const { accessToken, user } = useAuth();
  const invalidate = useInvalidateForms();
  return useMutation({
    mutationFn: async (form: AssessmentForm) => {
      if (validateForPublish(form).length > 0) throw new Error("ASSESSMENT_FORM_PUBLISH_CHECKS");
      await updateAssessmentForm(form, accessToken, user);
      return (await publishAssessmentForm(form, accessToken, user)).AssessmentForms[0];
    },
    onSuccess: invalidate,
  });
}

/** "Discard draft". */
export function useDiscardAssessmentFormDraft() {
  const { accessToken, user } = useAuth();
  const invalidate = useInvalidateForms();
  return useMutation({
    mutationFn: async (key: AssessmentFormKey) => (await discardAssessmentForm(key, accessToken, user)).AssessmentForms[0],
    onSuccess: invalidate,
  });
}
