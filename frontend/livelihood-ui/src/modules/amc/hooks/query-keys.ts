import type { AmcReportSearchCriteria } from "../types/amc-report";
import type { AmcProjectSearchCriteria } from "../services/amc-visits";

export const amcKeys = {
  all: ["amc"] as const,
  reports: () => [...amcKeys.all, "report"] as const,
  reportList: (criteria: AmcReportSearchCriteria) => [...amcKeys.reports(), "list", criteria] as const,
  reportCount: () => [...amcKeys.reports(), "count"] as const,
  report: (reportId: string | undefined) => [...amcKeys.reports(), reportId] as const,
  files: (fileStoreIds: string[]) => [...amcKeys.all, "files", fileStoreIds] as const,
  projects: (criteria: AmcProjectSearchCriteria) => [...amcKeys.all, "project", criteria] as const,
  project: (projectId: string | undefined) => [...amcKeys.all, "project", projectId] as const,
  vendorOptions: () => [...amcKeys.all, "vendor-options"] as const,
  rejectionReasons: () => [...amcKeys.all, "rejection-reasons"] as const,
};
