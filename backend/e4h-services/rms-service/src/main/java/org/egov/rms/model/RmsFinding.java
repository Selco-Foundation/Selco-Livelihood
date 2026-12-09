package org.egov.rms.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

/** One RMS rule met by one device: the ticket it should raise and the values that triggered it. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RmsFinding {

    /** Elmeasure device (center) id. */
    private String centerId;

    /** The sub-asset the ticket is raised on: PANEL, INVERTER or BATTERY. */
    private String subAssetType;

    /** MDMS Incident.IssueSubTypes code: LOW_GENERATION, SHUTDOWN, DISCONNECTED or NO_CHARGING. */
    private String issueSubType;

    /** When the device last synced with Elmeasure, as Elmeasure reports it (may be null). */
    private String lastSyncTime;

    /** The readings that met the rule, kept on the ticket and in the audit record. */
    private Map<String, Object> triggerValues;
}
