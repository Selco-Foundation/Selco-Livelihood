package org.egov.rms.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;
import lombok.NoArgsConstructor;

/** What a device mapping sync or validation did, including how devices matched livelihood facilities. */
@Data
@NoArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class MappingSyncSummary {

    /** Devices received from the RMS vendor (sync) or checked (validation). */
    private int devices;
    private int created;
    private int updated;
    private int matched;
    private int matchedByPhone;
    private int noMatch;
    private int multipleMatch;
    private int noMisId;
    /** Devices whose facility lookup failed; their previous match is kept. */
    private int errors;
    /** Set when the whole run failed (e.g. the vendor API is down). */
    private String error;

    public void count(CenterIdToHfrIdMapping.MatchStatus status) {
        switch (status) {
            case MATCHED -> matched++;
            case MATCHED_BY_PHONE -> matchedByPhone++;
            case NO_MATCH -> noMatch++;
            case MULTIPLE_MATCH -> multipleMatch++;
            case NO_MIS_ID -> noMisId++;
        }
    }
}
