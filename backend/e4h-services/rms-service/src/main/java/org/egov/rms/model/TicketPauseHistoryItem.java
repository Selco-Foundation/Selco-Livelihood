package org.egov.rms.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** One change to a facility's RMS auto-ticket pause. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TicketPauseHistoryItem {

    public static final String STATUS_PAUSED = "PAUSED";
    public static final String STATUS_ACTIVE = "ACTIVE";
    public static final String ACTION_AUTO_RESUME = "AUTO_RESUME";

    @JsonProperty("id")
    private String id;

    @JsonProperty("tenantId")
    private String tenantId;

    @JsonProperty("facilityId")
    private String facilityId;

    @JsonProperty("facilityName")
    private String facilityName;

    @JsonProperty("boundaryCode")
    private String boundaryCode;

    /** PAUSE, RESUME or AUTO_RESUME (pause expired). */
    @JsonProperty("action")
    private String action;

    @JsonProperty("oldStatus")
    private String oldStatus;

    @JsonProperty("newStatus")
    private String newStatus;

    @JsonProperty("oldPausedUntil")
    private Instant oldPausedUntil;

    @JsonProperty("newPausedUntil")
    private Instant newPausedUntil;

    @JsonProperty("reason")
    private String reason;

    @JsonProperty("changedBy")
    private String changedBy;

    @JsonProperty("changedByName")
    private String changedByName;

    @JsonProperty("changedAt")
    private Instant changedAt;
}
