import { useAuthStore } from "@/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getAssessmentForm } from "../services/assessment-form";
import type { AssessmentForm } from "../types/assessment-form";
import { pmKeys } from "./query-keys";

/**
 * One form version, for the form page (read mode and builder). `null` when it does not exist.
 * MDMS search can lag behind a save (UAT shows updates after ~15 s), so a refetch never replaces the copy a save
 * put in the cache with an older one, or with "not found" right after a create.
 */
export function useAssessmentForm(formCode: string | undefined, version: number | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const queryKey = pmKeys.assessmentForm(formCode, version);

  return useQuery({
    queryKey,
    enabled: Boolean(accessToken && formCode && version),
    queryFn: async () => {
      const cached = queryClient.getQueryData<AssessmentForm | null>(queryKey) ?? null;
      try {
        const response = await getAssessmentForm({ formCode: formCode!, version: version! }, accessToken ?? undefined, user);
        const fetched = response.AssessmentForms[0] ?? null;
        return cached && fetched && cached.lastModifiedTime > fetched.lastModifiedTime ? cached : fetched;
      } catch (error) {
        if (error instanceof Error && error.message === "ASSESSMENT_FORM_NOT_FOUND") return cached;
        throw error;
      }
    },
  });
}
