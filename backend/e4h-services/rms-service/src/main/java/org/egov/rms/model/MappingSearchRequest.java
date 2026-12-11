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
public class MappingSearchRequest {

    @JsonProperty("RequestInfo")
    private RequestInfo requestInfo;

    @JsonProperty("MappingSearch")
    private Criteria mappingSearch;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Criteria {
        /** MATCHED, MATCHED_BY_PHONE, NO_MATCH, MULTIPLE_MATCH and/or NO_MIS_ID; empty for every device. */
        @JsonProperty("matchStatus")
        private List<String> matchStatus;

        @JsonProperty("offset")
        private Integer offset;

        @JsonProperty("limit")
        private Integer limit;
    }
}
