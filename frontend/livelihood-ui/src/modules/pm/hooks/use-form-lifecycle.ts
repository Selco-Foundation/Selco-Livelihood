import { extractApiErrorMessage, translateOr, useTranslate } from "@/shared";
import { toast } from "@/ui";
import { useNavigate } from "@tanstack/react-router";
import type { AssessmentFormKey } from "../services/assessment-form";
import type { AssessmentForm } from "../types/assessment-form";
import { pmAssessmentFormPath, pmAssessmentFormsPath } from "../utils/paths";
import {
  useCopyAssessmentForm,
  useCreateAssessmentForm,
  useDiscardAssessmentFormDraft,
  useEditAssessmentForm,
  usePublishAssessmentForm,
} from "./use-assessment-form-mutations";

/**
 * Create, duplicate, edit (start the next version), publish and discard with their toasts and where the page goes next, so the list
 * page and the form page behave the same.
 */
export function useFormLifecycle() {
  const { t } = useTranslate();
  const tr = (key: string, fallback: string) => translateOr(t, key, fallback);
  const navigate = useNavigate();
  const create = useCreateAssessmentForm();
  const copy = useCopyAssessmentForm();
  const edit = useEditAssessmentForm();
  const publish = usePublishAssessmentForm();
  const discard = useDiscardAssessmentFormDraft();

  const failed = (title: string) => (error: unknown) =>
    toast.error(title, { description: extractApiErrorMessage(error) ?? tr("ES_SOMETHING_WRONG", "Something went wrong. Please try again.") });
  const open = (form: AssessmentForm) =>
    navigate({ to: pmAssessmentFormPath(), search: { formCode: form.formCode, version: form.version } });

  return {
    createForm: () =>
      create.mutate(
        {
          name: tr("ES_PM_ASSESSMENT_NEW_FORM_NAME", "New assessment form"),
          description: tr("ES_PM_ASSESSMENT_NEW_FORM_DESCRIPTION", "Started from the fixed parts of the livelihood form."),
          firstSectionTitle: tr("ES_PM_ASSESSMENT_NEW_SECTION_TITLE", "Livelihood profile"),
        },
        {
          onSuccess: (form) => {
            toast.success(tr("ES_PM_ASSESSMENT_FORM_CREATED", "New form created. Add sections and questions, then publish."));
            open(form);
          },
          onError: failed(tr("ES_PM_ASSESSMENT_CREATE_FAILED", "Could not create the form")),
        },
      ),
    copyForm: (source: AssessmentFormKey) =>
      copy.mutate(
        { source: { formCode: source.formCode, version: source.version }, copySuffix: tr("ES_PM_ASSESSMENT_COPY_SUFFIX", "(copy)") },
        {
          onSuccess: (form) => {
            toast.success(tr("ES_PM_ASSESSMENT_COPY_CREATED", "Copy created. Click any question to edit it."));
            open(form);
          },
          onError: failed(tr("ES_PM_ASSESSMENT_COPY_FAILED", "Could not copy the form")),
        },
      ),
    /** Opens the draft of the form's next version, starting it when there is none yet. */
    editForm: (formCode: string) =>
      edit.mutate(formCode, {
        onSuccess: (draft) => open(draft),
        onError: failed(tr("ES_PM_ASSESSMENT_EDIT_FAILED", "Could not start editing the form")),
      }),
    publishForm: (form: AssessmentForm, onDone: () => void) =>
      publish.mutate(form, {
        onSuccess: (published) => {
          toast.success(`${tr("ES_PM_ASSESSMENT_PUBLISHED_AS", "Form published as")} v${published.version}`);
          onDone();
        },
        onError: (error) => {
          onDone();
          failed(tr("ES_PM_ASSESSMENT_PUBLISH_FAILED", "Could not publish the form"))(error);
        },
      }),
    /** `onFailed` runs only when the discard fails (the page then warns again before leaving). */
    discardForm: (form: AssessmentForm, onDone: () => void, onFailed?: () => void) =>
      discard.mutate(form, {
        onSuccess: () => {
          toast.success(`${tr("ES_PM_ASSESSMENT_DISCARDED", "Discarded")} "${form.name}"`);
          onDone();
          navigate({ to: pmAssessmentFormsPath() });
        },
        onError: (error) => {
          onDone();
          onFailed?.();
          failed(tr("ES_PM_ASSESSMENT_DISCARD_FAILED", "Could not discard the draft"))(error);
        },
      }),
    isCreating: create.isPending,
    isCopying: copy.isPending,
    isStartingEdit: edit.isPending,
    isPublishing: publish.isPending,
    isDiscarding: discard.isPending,
  };
}
