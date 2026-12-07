package org.egov.rms.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Response to a pause/resume request for several facilities (PauseFacilities): one result per facility. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TicketPauseBulkResponse {

    @JsonProperty("success")
    private boolean success;

    @JsonProperty("results")
    private List<TicketPauseResponse> results;

    @JsonProperty("error")
    private TicketPauseResponse.ErrorPayload error;

    public static TicketPauseBulkResponse error(String code, String message) {
        return TicketPauseBulkResponse.builder()
                .success(false)
                .error(TicketPauseResponse.ErrorPayload.builder().code(code).message(message).build())
                .build();
    }
}
