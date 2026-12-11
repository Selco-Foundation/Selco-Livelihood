package org.egov.rms.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.request.RequestInfo;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TicketPauseManageRequest {

    public enum Action {
        PAUSE,
        RESUME
    }

    @JsonProperty("RequestInfo")
    private RequestInfo requestInfo;

    @JsonProperty("PauseFacility")
    private TicketPausePayload ticketPause;

    /** Several facilities at once; all are validated before any is changed. Used instead of PauseFacility. */
    @JsonProperty("PauseFacilities")
    private List<TicketPausePayload> ticketPauses;
}

