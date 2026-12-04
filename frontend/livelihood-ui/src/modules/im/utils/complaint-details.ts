import { translateOr } from "@/shared";
import type { ComplaintDetailsData, ComplaintDetailsRow, Incident, IncidentWorkflow } from "../types/incident-details";
import { TERMINAL_APPLICATION_STATUSES } from "../constants/workflow";
import { formatEpochToDate } from "./date-format";

export function buildComplaintDetailRows(
  incidentId: string,
  incident: Incident,
  t: (key: string) => string,
): ComplaintDetailsRow[] {
  const filedDate = incident.auditDetails?.createdTime;
  const details = incident.additionalDetail;

  return [
    { labelKey: "CS_COMPLAINT_DETAILS_TICKET_NO", value: incidentId },
    {
      labelKey: "CS_COMPLAINT_DETAILS_APPLICATION_STATUS",
      value: `CS_COMMON_${incident.applicationStatus}`,
    },
    // Two-column grid (left, right): Asset | Issue Type, Asset Sub Type | Issue Sub Type, District | Block.
    { labelKey: "CS_ADDCOMPLAINT_ASSET", value: resolveAssetValue(incident) },
    {
      labelKey: "CS_ADDCOMPLAINT_TICKET_TYPE",
      value: `SERVICEDEFS.${incident.incidentType.toUpperCase()}`,
    },
    ...(details?.subAssetType ? buildSubAssetRows(incident, t) : []),
    { labelKey: "CS_ADDCOMPLAINT_DISTRICT", value: incident.district ?? "-" },
    { labelKey: "CS_ADDCOMPLAINT_BLOCK", value: incident.block ?? "-" },
    { labelKey: "CS_COMPLAINT_COMMENTS", value: incident.comments?.length ? incident.comments : "-" },
    {
      labelKey: "CS_COMPLAINT_FILED_DATE",
      value: formatEpochToDate(filedDate),
    },
  ];
}

/**
 * A sub-asset ticket's Asset is its parent (e.g. "Solar"), not the unit the boundary code names;
 * other tickets show the asset via its boundary localization.
 */
function resolveAssetValue(incident: Incident): string {
  const details = incident.additionalDetail;
  if (details?.subAssetType) {
    if (details.parentAssetName) {
      return details.parentAssetName;
    }
    const category = details.assetCategory?.trim();
    if (category) {
      return category.charAt(0).toUpperCase() + category.slice(1).toLowerCase();
    }
  }
  return incident.boundaryCode ? `BOUNDARY_${incident.boundaryCode}` : "-";
}

/** Issue sub type and sub-asset (PANEL / BATTERY / INVERTER) of a ticket raised on a unit of a SOLAR asset. */
function buildSubAssetRows(incident: Incident, t: (key: string) => string): ComplaintDetailsRow[] {
  const details = incident.additionalDetail ?? {};
  const subType = incident.incidentSubType;
  const subAssetType = details.subAssetType ?? "";
  return [
    {
      labelKey: "CS_ADDCOMPLAINT_ASSET_SUBTYPE",
      labelFallback: "Asset Sub Type",
      value: translateOr(t, `ASSET_SUBTYPE.${subAssetType.toUpperCase()}`, details.subAssetName ?? subAssetType),
    },
    {
      labelKey: "CS_ADDCOMPLAINT_ISSUE_SUBTYPE",
      labelFallback: "Issue Sub Type",
      value: subType
        ? translateOr(t, `ISSUE_SUBTYPE.${subType.toUpperCase()}`, details.issueSubTypeName ?? subType)
        : "-",
    },
  ];
}

export function translateDetailValue(
  value: string,
  t: (key: string) => string,
): string {
  return translateOr(t, value, value);
}

export function buildComplaintDetailsData(
  incidentId: string,
  incident: Incident,
  workflow: IncidentWorkflow,
  media: {
    images: string[];
    videos: Array<{ master?: string | null; original?: string | null }>;
    thumbnails: string[];
  },
  t: (key: string) => string,
): ComplaintDetailsData {
  return {
    incidentId,
    tenantId: incident.tenantId,
    rows: buildComplaintDetailRows(incidentId, incident, t),
    incident,
    workflow,
    images: media.images,
    videos: media.videos,
    thumbnails: media.thumbnails,
  };
}

export function isClosedTicket(status?: string): boolean {
  return (TERMINAL_APPLICATION_STATUSES as readonly string[]).includes(status ?? "");
}
