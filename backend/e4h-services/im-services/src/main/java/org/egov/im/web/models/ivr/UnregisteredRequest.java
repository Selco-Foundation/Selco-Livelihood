package org.egov.im.web.models.ivr;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.egov.im.web.models.AuditDetails;

/**
 * A call to the IVR from a number that is not registered as a Livelihood end user:
 * where the caller is (from their PIN code), what they need (recording + transcript),
 * and how far the IVR got processing it.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UnregisteredRequest {

    @JsonProperty("id")
    private String id;

    @JsonProperty("tenantId")
    @Size(max = 64)
    private String tenantId;

    /** Plivo call UUID; one row per call. */
    @JsonProperty("callId")
    @Size(max = 128)
    private String callId;

    /** Caller ID, stored as 10 digits. */
    @JsonProperty("phoneNumber")
    private String phoneNumber;

    /** Number the caller typed in after saying they know SELCO; stored as 10 digits. */
    @JsonProperty("enteredPhoneNumber")
    private String enteredPhoneNumber;

    @JsonProperty("knowsSelco")
    private Boolean knowsSelco;

    @JsonProperty("language")
    @Size(max = 16)
    private String language;

    @JsonProperty("pincode")
    @Size(max = 16)
    private String pincode;

    @JsonProperty("state")
    @Size(max = 128)
    private String state;

    @JsonProperty("district")
    @Size(max = 128)
    private String district;

    /** Raw postal API response, kept for the team to check the location. */
    @JsonProperty("postalResponse")
    private JsonNode postalResponse;

    /** egov-filestore id of the caller's recording. */
    @JsonProperty("recordingFileStoreId")
    @Size(max = 128)
    private String recordingFileStoreId;

    @JsonProperty("transcriptOriginal")
    private String transcriptOriginal;

    @JsonProperty("transcriptEnglish")
    private String transcriptEnglish;

    /** PROCESSING, COMPLETED or FAILED. */
    @JsonProperty("status")
    private String status;

    @JsonProperty("failureReason")
    private String failureReason;

    @JsonProperty("auditDetails")
    private AuditDetails auditDetails;
}
