import { employeeHomePath, isProjectManager, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Button, TopBar } from "@/ui";
import { FilePlus } from "lucide-react";
import { AssessmentFormsTable } from "../../components/assessment-form/AssessmentFormsTable";
import { useAssessmentForms } from "../../hooks/use-assessment-forms";
import { useFormLifecycle } from "../../hooks/use-form-lifecycle";

/** PM > Assessment Forms: the forms assessors fill on their phone, picked when creating a plan. */
export function AssessmentFormsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const { data, isLoading } = useAssessmentForms();
  const { createForm, copyForm, isCreating, isCopying } = useFormLifecycle();

  if (!isProjectManager(user?.roles)) {
    return null;
  }

  const title = translateOr(t, "ES_PM_ASSESSMENT_FORMS", "Assessment Forms");

  return (
    <div className="space-y-6">
      <TopBar
        title={title}
        description={translateOr(
          t,
          "ES_PM_ASSESSMENT_FORMS_DESCRIPTION",
          "The forms assessors fill on their phone. You pick one when you create an assessment plan. Published forms can be copied and customised.",
        )}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: title },
        ]}
        actions={
          <Button disabled={isCreating} onClick={createForm}>
            <FilePlus />
            {translateOr(t, "ES_PM_ASSESSMENT_CREATE_FORM", "Create new form")}
          </Button>
        }
      />
      <AssessmentFormsTable forms={data ?? []} isLoading={isLoading} onCopy={copyForm} copyDisabled={isCopying} />
    </div>
  );
}
