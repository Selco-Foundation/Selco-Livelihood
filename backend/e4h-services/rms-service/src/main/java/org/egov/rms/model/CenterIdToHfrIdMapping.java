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

    /** Livelihood: the MIS id (from HFRID) of the facility the device matched; null when there is no match. */
    @JsonProperty("misId")
    private String misId;

    /** Livelihood: the end user site (facility) the device was matched to by MIS id. */
    @JsonProperty("facilityId")
    private String facilityId;

    /** Why the device has, or has no, facility: see {@link MatchStatus}. */
    @JsonProperty("matchStatus")
    private String matchStatus;

    @JsonProperty("matchedAt")
    private Instant matchedAt;

    /** Outcome of matching a device to a livelihood facility by MIS id (sent by the vendor in HFRID). */
    public enum MatchStatus {
        /** Exactly one facility has the MIS id. */
        MATCHED,
        /** No facility has the MIS id. */
        NO_MATCH,
        /** More than one facility has it; needs a manual decision. */
        MULTIPLE_MATCH,
        /** The vendor sent no usable MIS id (HFRID blank or "na"). */
        NO_MIS_ID
    }
}

