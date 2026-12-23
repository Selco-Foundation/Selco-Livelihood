import { employeeHomePath, isProjectManager, translateOr, useAuthStore, useTranslate } from "@/shared";
import { TopBar } from "@/ui";
import { AssessmentFormsTable } from "../../components/assessment-form/AssessmentFormsTable";
import { useAssessmentForms } from "../../hooks/use-assessment-forms";

/** PM > Assessment Forms: the forms assessors fill on their phone, picked when creating a plan. */
export function AssessmentFormsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const { data, isLoading } = useAssessmentForms();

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
      />
      <AssessmentFormsTable forms={data ?? []} isLoading={isLoading} />
    </div>
  );
}
