package org.egov.rms.model;

import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

/** What one daily RMS run did: rules met, tickets raised, and why the others weren't. */
@Data
@NoArgsConstructor
public class LivelihoodRmsRunResult {

    /** Rules met by a device. */
    private int findings;
    private int ticketsCreated;
    /** Not raised on purpose: paused end user, or an RMS ticket already open (SPL-02 / SPL-04). */
    private int skipped;
    /** Rules met by devices not matched to an end user site (see /mapping/_search). */
    private int unmatchedDevices;
    private int failed;
    /** Elmeasure calls that failed; their rules were not evaluated this run. */
    private List<String> elmeasureErrors = new ArrayList<>();
    private List<LivelihoodTicketResult> results = new ArrayList<>();
}
