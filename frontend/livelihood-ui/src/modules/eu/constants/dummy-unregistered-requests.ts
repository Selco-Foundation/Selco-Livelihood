import type {
  RawUnregisteredRequest,
  UnregisteredRequestSearchCriteria,
  UnregisteredRequestSearchResponse,
} from "../types/unregistered-request";

/**
 * Until `/im-services/v2/ivr/unregistered/_search` is deployed, the Unregistered Users screen shows these rows.
 * Set to false (and delete this file) once the API is live.
 */
export const USE_DUMMY_UNREGISTERED_REQUESTS = true;

/**
 * Rows as the backend will return them. The first is the IVR's test call of 27 Nov 2026, with the phone
 * stored as 10 digits; the others are made up to show a Kannada call, a call still being transcribed and
 * one the IVR could not process. None has a recording yet: put a
 * real DEV fileStoreId in recordingFileStoreId to try the audio player.
 */
export const DUMMY_UNREGISTERED_REQUESTS: RawUnregisteredRequest[] = [
  {
    id: "dummy-16",
    tenantId: "livelihood",
    callId: "0197b1e7-670d-418e-862d-862066f8756a",
    phoneNumber: "7338689003",
    enteredPhoneNumber: null,
    knowsSelco: false,
    language: "en",
    pincode: "686602",
    state: "Kerala",
    district: "Kottayam",
    postalResponse: [
      {
        Status: "Success",
        Message: "Number of pincode(s) found:2",
        PostOffice: [
          { Name: "Kaipuzha", Block: "Kottayam", District: "Kottayam", State: "Kerala", Pincode: "686602" },
          { Name: "Onamthuruthu", Block: "Kottayam", District: "Kottayam", State: "Kerala", Pincode: "686602" },
        ],
      },
    ],
    recordingFileStoreId: null,
    transcriptOriginal: "My name is Bhuvan. My asset is solar inverter. Inverter is not working.",
    transcriptEnglish: "My name is Bhuvan. My asset is solar inverter. Inverter is not working.",
    status: "COMPLETED",
    failureReason: null,
    auditDetails: {
      createdTime: Date.parse("2026-11-27T06:46:58.095Z"),
      lastModifiedTime: Date.parse("2026-11-27T06:47:32.482Z"),
    },
  },
  {
    id: "dummy-15",
    tenantId: "livelihood",
    callId: "dummy-call-15",
    phoneNumber: "9000000001",
    enteredPhoneNumber: "9000000002",
    knowsSelco: true,
    language: "kn",
    pincode: "583231",
    state: "Karnataka",
    district: "Koppal",
    recordingFileStoreId: null,
    transcriptOriginal: "ನಮ್ಮ ಸೋಲಾರ್ ಪಂಪ್ ಎರಡು ದಿನದಿಂದ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ.",
    transcriptEnglish: "Our solar pump has not been working for two days.",
    status: "COMPLETED",
    failureReason: null,
    auditDetails: { createdTime: Date.parse("2026-11-27T05:12:10.000Z") },
  },
  {
    id: "dummy-14",
    tenantId: "livelihood",
    callId: "dummy-call-14",
    phoneNumber: "9000000003",
    enteredPhoneNumber: null,
    knowsSelco: false,
    language: "hi",
    pincode: "854311",
    state: "Bihar",
    district: "Araria",
    recordingFileStoreId: null,
    transcriptOriginal: null,
    transcriptEnglish: null,
    status: "PROCESSING",
    failureReason: null,
    auditDetails: { createdTime: Date.parse("2026-11-26T10:40:00.000Z") },
  },
  {
    id: "dummy-13",
    tenantId: "livelihood",
    callId: "dummy-call-13",
    phoneNumber: "9000000004",
    enteredPhoneNumber: null,
    knowsSelco: false,
    language: "en",
    pincode: null,
    state: null,
    district: null,
    recordingFileStoreId: null,
    transcriptOriginal: null,
    transcriptEnglish: null,
    status: "FAILED",
    failureReason: "Transcription failed: empty recording",
    auditDetails: { createdTime: Date.parse("2026-11-25T08:05:00.000Z") },
  },
];

/** Same as the backend: only digits count, and a full number's +91 or leading 0 is dropped. */
function phoneDigits(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

function containsText(value: string | null | undefined, search: string): boolean {
  return (value ?? "").toLowerCase().includes(search.trim().toLowerCase());
}

/** Filters (partial matches) and pages the dummy rows the way the backend search does. */
export function searchDummyUnregisteredRequests(
  criteria: UnregisteredRequestSearchCriteria,
  page: { limit: number; offset: number },
): UnregisteredRequestSearchResponse {
  const phone = criteria.phoneNumber ? phoneDigits(criteria.phoneNumber) : "";
  const matches = DUMMY_UNREGISTERED_REQUESTS.filter(
    (row) =>
      (!phone || (row.phoneNumber ?? "").includes(phone) || (row.enteredPhoneNumber ?? "").includes(phone)) &&
      (!criteria.state || containsText(row.state, criteria.state)) &&
      (!criteria.district || containsText(row.district, criteria.district)),
  ).sort((a, b) => (b.auditDetails?.createdTime ?? 0) - (a.auditDetails?.createdTime ?? 0));

  return {
    UnregisteredRequests: matches.slice(page.offset, page.offset + page.limit),
    totalCount: matches.length,
  };
}
