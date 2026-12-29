import { useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { DEFAULT_FORM_CONFIG } from "../constants/assessment-forms/form-config";
import { fetchAssessmentFormConfig } from "../services/assessment-form-config";
import type { AssessmentFormConfig } from "../types/assessment-form";
import { pmKeys } from "./query-keys";

/** Builder settings from MDMS, read once per hour; the built-in defaults until they arrive. */
export function useAssessmentFormConfig(): AssessmentFormConfig {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const { data } = useQuery({
    queryKey: pmKeys.assessmentFormConfig(),
    enabled: Boolean(accessToken),
    staleTime: 60 * 60 * 1000,
    queryFn: () => fetchAssessmentFormConfig(accessToken ?? undefined, user),
  });
  return data ?? DEFAULT_FORM_CONFIG;
}
