import { format } from "date-fns";
import type {
  RawUnregisteredRequest,
  UnregisteredCaller,
  UnregisteredRequestFilters,
  UnregisteredRequestSearchCriteria,
} from "../types/unregistered-request";

function text(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function toUnregisteredCaller(raw: RawUnregisteredRequest): UnregisteredCaller {
  const transcriptOriginal = text(raw.transcriptOriginal);
  const transcriptEnglish = text(raw.transcriptEnglish);
  return {
    id: raw.id ?? raw.callId ?? "",
    callId: raw.callId ?? "",
    phoneNumber: raw.phoneNumber ?? "",
    enteredPhoneNumber: text(raw.enteredPhoneNumber),
    knowsSelco: raw.knowsSelco ?? undefined,
    language: text(raw.language),
    pincode: text(raw.pincode),
    state: text(raw.state),
    district: text(raw.district),
    recordingFileStoreId: text(raw.recordingFileStoreId),
    transcriptOriginal,
    transcriptEnglish,
    query: transcriptEnglish ?? transcriptOriginal,
    status: raw.status ?? "",
    failureReason: text(raw.failureReason),
    receivedAt: raw.auditDetails?.createdTime,
  };
}

/** Only the filters that are filled in go to the backend. */
export function toUnregisteredRequestCriteria(
  tenantId: string,
  filters: UnregisteredRequestFilters,
): UnregisteredRequestSearchCriteria {
  const criteria: UnregisteredRequestSearchCriteria = { tenantId };
  const phoneNumber = text(filters.phoneNumber);
  const state = text(filters.state);
  const district = text(filters.district);
  if (phoneNumber) criteria.phoneNumber = phoneNumber;
  if (state) criteria.state = state;
  if (district) criteria.district = district;
  if (filters.status) criteria.status = filters.status;
  return criteria;
}

/** "27 Nov 2026, 12:16". */
export function formatReceivedAt(epochMs: number | undefined): string {
  return epochMs ? format(new Date(epochMs), "dd MMM yyyy, HH:mm") : "-";
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  kn: "Kannada",
  ta: "Tamil",
  te: "Telugu",
  ml: "Malayalam",
  mr: "Marathi",
  bn: "Bengali",
  gu: "Gujarati",
  od: "Odia",
  or: "Odia",
  pa: "Punjabi",
  as: "Assamese",
};

/** The IVR sends a language code such as "en" or "kn-IN"; show its name, or the code if it is unknown. */
export function languageName(code: string | undefined): string {
  if (!code) {
    return "-";
  }
  return LANGUAGE_NAMES[code.slice(0, 2).toLowerCase()] ?? code;
}
