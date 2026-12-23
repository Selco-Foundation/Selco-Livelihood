import { refreshBoundaryHierarchy, reloadModule, useAuthStore } from "@/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { uploadBoundaryData } from "../services/ingestion";
import { BOUNDARIES_QUERY_KEY } from "./use-boundaries";

export function useUploadBoundary() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) => uploadBoundaryData(file, accessToken!, user),
    // A workbook with some failed rows still creates the valid ones, so refresh either way.
    onSuccess: async () => {
      void queryClient.invalidateQueries({ queryKey: [BOUNDARIES_QUERY_KEY] });
      refreshBoundaryHierarchy(queryClient);
      await reloadModule("livelihood");
    },
  });
}
