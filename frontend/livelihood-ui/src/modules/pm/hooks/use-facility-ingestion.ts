import { useQueryClient } from "@tanstack/react-query";
import { refreshBoundaryHierarchy, translateOr, useAuthStore, useTranslate } from "@/shared";
import {
  createFacilitiesAndUpdateProject,
  downloadFacilityIngestionTemplate,
  validateFacilitiesExcel,
} from "../services/ingestion";
import type { GeographyDetails } from "../types/project";
import { useExcelRoundTrip } from "./use-excel-round-trip";

/** End-user data step: download a facility template, then validate and apply a clean file. */
export function useFacilityIngestion(projectId: string | undefined, geographyDetails: GeographyDetails) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const ready = Boolean(projectId && accessToken);
  const { t } = useTranslate();
  const queryClient = useQueryClient();

  return useExcelRoundTrip({
    download: ready
      ? () => downloadFacilityIngestionTemplate(projectId!, geographyDetails, accessToken ?? undefined, user)
      : null,
    validate: ready ? (file) => validateFacilitiesExcel(file, projectId!, accessToken!, user) : null,
    create: ready
      ? async (validated) => {
          try {
            const file = await createFacilitiesAndUpdateProject(validated, projectId!, accessToken!, user);
            return { result: undefined, file };
          } finally {
            // New end user sites are new Facility boundaries (some may exist even if the call failed).
            refreshBoundaryHierarchy(queryClient);
          }
        }
      : null,
    messages: {
      downloadFailed: translateOr(t, "ES_PM_DOWNLOAD_TEMPLATE_FAILED", "Failed to download the template"),
      uploadFailed: translateOr(t, "ES_PM_FACILITY_INGESTION_FAILED", "Facility ingestion failed"),
    },
  });
}
