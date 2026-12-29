import { useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { getAssessmentForm } from "../services/assessment-form";
import { pmKeys } from "./query-keys";

/** One form version, for the form page (read mode and builder). `null` when it does not exist. */
export function useAssessmentForm(formCode: string | undefined, version: number | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: pmKeys.assessmentForm(formCode, version),
    enabled: Boolean(accessToken && formCode && version),
    queryFn: async () => {
      try {
        const response = await getAssessmentForm({ formCode: formCode!, version: version! }, accessToken ?? undefined, user);
        return response.AssessmentForms[0] ?? null;
      } catch (error) {
        if (error instanceof Error && error.message === "ASSESSMENT_FORM_NOT_FOUND") return null;
        throw error;
      }
    },
  });
}
