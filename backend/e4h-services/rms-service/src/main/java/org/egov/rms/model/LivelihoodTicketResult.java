package org.egov.rms.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Outcome of one RMS rule met for an end user: the ticket raised, or why none was. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LivelihoodTicketResult {

    /** Elmeasure device the rule was met by, when known. */
    private String centerId;

    private String facilityId;

    private String assetId;

    private String subAssetType;

    private String issueSubType;

    private String ticketId;

    /** True when no ticket was raised on purpose (paused end user, or an RMS ticket already open); error says why. */
    private boolean skipped;

    private RmsAlertOutcome outcome;

    private String error;
}
