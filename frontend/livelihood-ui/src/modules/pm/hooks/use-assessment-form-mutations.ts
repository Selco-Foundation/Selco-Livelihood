import { useAuthStore } from "@/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  type AssessmentFormKey,
  createAssessmentForm,
  discardAssessmentForm,
  getAssessmentForm,
  getDefaultAssessmentForm,
  publishAssessmentForm,
  startAssessmentFormVersion,
  updateAssessmentForm,
} from "../services/assessment-form";
import { DEFAULT_FORM_CONFIG } from "../constants/assessment-forms/form-config";
import type { AssessmentForm, AssessmentFormConfig } from "../types/assessment-form";
import { buildFormCopy, buildNewForm, validateForPublish } from "../utils/assessment-form";
import { pmKeys } from "./query-keys";

function useAuth() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  return { accessToken: accessToken ?? undefined, user };
}

/**
 * After a change: the saved version goes straight into the cache (MDMS search can lag behind a save), and the
 * list is read again.
 */
function useStoreSaved() {
  const queryClient = useQueryClient();
  return (form: AssessmentForm) => {
    queryClient.setQueryData(pmKeys.assessmentForm(form.formCode, form.version), form);
    return queryClient.invalidateQueries({ queryKey: pmKeys.assessmentFormList() });
  };
}

/** "+ Create new form": a near-blank draft v1 built from the default form's fixed parts. */
export function useCreateAssessmentForm() {
  const { accessToken, user } = useAuth();
  const storeSaved = useStoreSaved();
  return useMutation({
    mutationFn: async (texts: Parameters<typeof buildNewForm>[1]) => {
      const defaultForm = await getDefaultAssessmentForm(accessToken, user);
      return (await createAssessmentForm(buildNewForm(defaultForm, texts), accessToken, user)).AssessmentForms[0];
    },
    onSuccess: storeSaved,
  });
}

/** "Duplicate": a new form (new form code, draft v1) that starts from the source version. */
export function useCopyAssessmentForm() {
  const { accessToken, user } = useAuth();
  const storeSaved = useStoreSaved();
  return useMutation({
    mutationFn: async (input: { source: AssessmentFormKey; copySuffix: string }) => {
      const source = (await getAssessmentForm(input.source, accessToken, user)).AssessmentForms[0];
      return (await createAssessmentForm(buildFormCopy(source, `${source.name} ${input.copySuffix}`), accessToken, user)).AssessmentForms[0];
    },
    onSuccess: storeSaved,
  });
}

/** "Edit" on a published form: the draft of its next version (started now, or the one already in progress). */
export function useEditAssessmentForm() {
  const { accessToken, user } = useAuth();
  const storeSaved = useStoreSaved();
  return useMutation({
    mutationFn: async (formCode: string) => (await startAssessmentFormVersion(formCode, accessToken, user)).AssessmentForms[0],
    onSuccess: storeSaved,
  });
}

/** "Save draft". */
export function useSaveAssessmentFormDraft() {
  const { accessToken, user } = useAuth();
  const storeSaved = useStoreSaved();
  return useMutation({
    mutationFn: async (form: AssessmentForm) => (await updateAssessmentForm(form, accessToken, user)).AssessmentForms[0],
    onSuccess: storeSaved,
  });
}

/**
 * "Publish": saves the latest edits and publishes them in one update. Refuses (`ASSESSMENT_FORM_PUBLISH_CHECKS`)
 * when the publish checks fail; the builder runs the same checks first to point at the problem.
 */
export function usePublishAssessmentForm() {
  const { accessToken, user } = useAuth();
  const storeSaved = useStoreSaved();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (form: AssessmentForm) => {
      const config = queryClient.getQueryData<AssessmentFormConfig>(pmKeys.assessmentFormConfig()) ?? DEFAULT_FORM_CONFIG;
      if (validateForPublish(form, config).length > 0) throw new Error("ASSESSMENT_FORM_PUBLISH_CHECKS");
      return (await publishAssessmentForm(form, accessToken, user)).AssessmentForms[0];
    },
    // The published version has the draft's version number, so it replaces the draft at the same address.
    onSuccess: storeSaved,
  });
}

/** "Discard draft". */
export function useDiscardAssessmentFormDraft() {
  const { accessToken, user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (key: AssessmentFormKey) => (await discardAssessmentForm(key, accessToken, user)).AssessmentForms[0],
    onSuccess: (_discarded, key) => {
      queryClient.removeQueries({ queryKey: pmKeys.assessmentForm(key.formCode, key.version), exact: true });
      return queryClient.invalidateQueries({ queryKey: pmKeys.assessmentFormList() });
    },
  });
}
