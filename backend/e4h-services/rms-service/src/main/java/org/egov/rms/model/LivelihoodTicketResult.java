package org.egov.rms.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Outcome of one livelihood test-flow entry: the ticket raised, or why none was. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LivelihoodTicketResult {

    private String facilityId;

    private String assetId;

    private String subAssetType;

    private String issueSubType;

    private String ticketId;

    /** True when no ticket was raised on purpose (RMS auto-generation paused for the end user); error says why. */
    private boolean skipped;

    private String error;
}
