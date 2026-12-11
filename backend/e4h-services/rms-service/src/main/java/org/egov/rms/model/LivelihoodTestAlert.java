package org.egov.rms.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * One entry of the livelihood RMS test file: an end user and an RMS alert to raise a ticket for.
 * Stands in for what the RMS vendor API will return once the real flow is wired.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class LivelihoodTestAlert {

    /** End user's mobile number; im-services checks it is the facility's registered end user. */
    private String mobileNumber;

    /** The end user's facility; when absent, the one `deviceId` was matched to by the mapping sync. */
    private String facilityId;

    /** Optional: the sub-asset (PANEL/BATTERY/INVERTER unit). Resolved from the facility's assets when absent. */
    private String assetId;

    private Alert.AlertType alertType;

    private Alert.AlertSubType alertSubType;

    /** When the device last synced with RMS (ISO-8601), shown in the ticket comments. */
    private String lastSyncTime;

    private String deviceId;
}
