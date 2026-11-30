/** One row from `/im-services/v2/ivr/unregistered/_search`, as the backend sends it. */
export interface RawUnregisteredRequest {
  id?: string;
  tenantId?: string;
  callId?: string;
  phoneNumber?: string;
  enteredPhoneNumber?: string | null;
  knowsSelco?: boolean | null;
  language?: string | null;
  pincode?: string | null;
  state?: string | null;
  district?: string | null;
  postalResponse?: unknown;
  recordingFileStoreId?: string | null;
  transcriptOriginal?: string | null;
  transcriptEnglish?: string | null;
  status?: string;
  failureReason?: string | null;
  auditDetails?: {
    createdBy?: string;
    createdTime?: number;
    lastModifiedBy?: string;
    lastModifiedTime?: number;
  };
}

export interface UnregisteredRequestSearchResponse {
  UnregisteredRequests?: RawUnregisteredRequest[];
  totalCount?: number;
}

/** Query parameters of the search, besides paging. */
export interface UnregisteredRequestSearchCriteria {
  tenantId: string;
  phoneNumber?: string;
  state?: string;
  district?: string;
  status?: string;
}

export type UnregisteredRequestStatus = "PROCESSING" | "COMPLETED" | "FAILED";

/** Filters typed on the Unregistered Users screen; empty strings mean "any". */
export interface UnregisteredRequestFilters {
  phoneNumber: string;
  state: string;
  district: string;
  status: "" | UnregisteredRequestStatus;
}

export const EMPTY_UNREGISTERED_REQUEST_FILTERS: UnregisteredRequestFilters = {
  phoneNumber: "",
  state: "",
  district: "",
  status: "",
};

/** A call from an unregistered number, shaped for the screen. */
export interface UnregisteredCaller {
  id: string;
  callId: string;
  phoneNumber: string;
  enteredPhoneNumber?: string;
  knowsSelco?: boolean;
  language?: string;
  pincode?: string;
  state?: string;
  district?: string;
  recordingFileStoreId?: string;
  transcriptOriginal?: string;
  transcriptEnglish?: string;
  /** The query to show in the list: the English transcript, else the original. */
  query?: string;
  status: string;
  failureReason?: string;
  receivedAt?: number;
}
