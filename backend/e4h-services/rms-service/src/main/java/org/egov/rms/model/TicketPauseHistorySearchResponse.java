package org.egov.rms.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TicketPauseHistorySearchResponse {

    @JsonProperty("success")
    private boolean success;

    @JsonProperty("totalCount")
    private long totalCount;

    @JsonProperty("history")
    private List<TicketPauseHistoryItem> history;

    @JsonProperty("error")
    private TicketPauseResponse.ErrorPayload error;

    public static TicketPauseHistorySearchResponse success(long totalCount, List<TicketPauseHistoryItem> history) {
        return TicketPauseHistorySearchResponse.builder().success(true).totalCount(totalCount).history(history).build();
    }

    public static TicketPauseHistorySearchResponse error(String code, String message) {
        return TicketPauseHistorySearchResponse.builder()
                .success(false)
                .error(TicketPauseResponse.ErrorPayload.builder().code(code).message(message).build())
                .build();
    }
}
