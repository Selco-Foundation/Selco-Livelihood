import { useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { searchAssessmentForms } from "../services/assessment-form";
import { sortFormSummaries, toFormSummary } from "../utils/assessment-form";
import { pmKeys } from "./query-keys";

/** Rows of the Assessment forms list: default form first, then the most recently changed. */
export function useAssessmentForms() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: pmKeys.assessmentFormList(),
    enabled: Boolean(accessToken),
    queryFn: async () => {
      const response = await searchAssessmentForms(accessToken ?? undefined, user);
      return sortFormSummaries(response.AssessmentForms.map(toFormSummary));
    },
  });
}
