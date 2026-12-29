import { useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { searchAssessmentFormRecords } from "../services/assessment-form";
import type { AssessmentFormSummary } from "../types/assessment-form";
import { sortFormSummaries } from "../utils/assessment-form";
import { recordSummary } from "../utils/assessment-form-record";
import { pmKeys } from "./query-keys";

/** Rows of the Assessment forms list, one per form: default form first, then the most recently changed. */
export function useAssessmentForms() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: pmKeys.assessmentFormList(),
    enabled: Boolean(accessToken),
    queryFn: async () => {
      const records = await searchAssessmentFormRecords(accessToken ?? undefined, user);
      return sortFormSummaries(records.map(recordSummary).filter((row): row is AssessmentFormSummary => row !== null));
    },
  });
}
