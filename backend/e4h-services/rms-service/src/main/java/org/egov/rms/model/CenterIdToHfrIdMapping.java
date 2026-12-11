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

    /** Livelihood: the end_user_id the RMS vendor sent, as received. */
    @JsonProperty("endUserId")
    private String endUserId;

    /** Livelihood: the end_user_phone the RMS vendor sent, as received. */
    @JsonProperty("endUserPhone")
    private String endUserPhone;

    /** Livelihood: the MIS id of the facility the device matched by MIS id; null otherwise. */
    @JsonProperty("misId")
    private String misId;

    /** Livelihood: the end user site (facility) the device was matched to, by MIS id or phone. */
    @JsonProperty("facilityId")
    private String facilityId;

    /** Why the device has, or has no, facility: see {@link MatchStatus}. */
    @JsonProperty("matchStatus")
    private String matchStatus;

    @JsonProperty("matchedAt")
    private Instant matchedAt;

    /**
     * Outcome of matching a device to a livelihood facility: by MIS id (end_user_id, else HFRID) and, when no
     * facility has it, by the end user's phone.
     */
    public enum MatchStatus {
        /** Exactly one facility has the MIS id. */
        MATCHED,
        /** No facility has the MIS id, and exactly one has the end user's phone as PoC phone. */
        MATCHED_BY_PHONE,
        /** Neither the MIS id nor the phone matches a facility. */
        NO_MATCH,
        /** More than one facility has the MIS id (or, failing that, the phone); needs a manual decision. */
        MULTIPLE_MATCH,
        /** The vendor sent no usable MIS id, and the phone (if any) matches nothing. */
        NO_MIS_ID
    }
}

