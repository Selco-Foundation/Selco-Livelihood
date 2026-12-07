package org.egov.rms.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CenterIdToHfrIdMapping {

    @JsonProperty("id")
    private String id;

    @JsonProperty("centerId")
    private String centerId;

    @JsonProperty("deviceId")
    private String deviceId;

    @JsonProperty("deviceInstanceId")
    private String deviceInstanceId;

    @JsonProperty("hfrId")
    private String hfrId;

    @JsonProperty("ninId")
    private String ninId;

    @JsonProperty("facilityName")
    private String facilityName;

    @JsonProperty("isActive")
    private Boolean isActive;

    @JsonProperty("lastSyncTime")
    private Instant lastSyncTime;

    @JsonProperty("lastValidatedAt")
    private Instant lastValidatedAt;

    @JsonProperty("createdAt")
    private Instant createdAt;

    @JsonProperty("updatedAt")
    private Instant updatedAt;

    /** Livelihood: the end user's mobile number from the RMS vendor, normalised to its last 10 digits. */
    @JsonProperty("mobileNumber")
    private String mobileNumber;

    /** Livelihood: the end user site (facility) the device was matched to by mobile number. */
    @JsonProperty("facilityId")
    private String facilityId;

    /** Why the device has, or has no, facility: see {@link MatchStatus}. */
    @JsonProperty("matchStatus")
    private String matchStatus;

    @JsonProperty("matchedAt")
    private Instant matchedAt;

    /** Outcome of matching a device to a livelihood facility by the end user's mobile number. */
    public enum MatchStatus {
        /** Exactly one facility has the mobile number. */
        MATCHED,
        /** No facility has the mobile number. */
        NO_MATCH,
        /** More than one facility has it (e.g. one end user with two sites); needs a manual decision. */
        MULTIPLE_MATCH,
        /** The vendor sent no usable mobile number. */
        NO_MOBILE
    }
}

