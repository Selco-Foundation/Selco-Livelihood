package org.egov.amc.web.models;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

import java.util.List;

/** District and block choices for the AMC visit list filters, from the caller's own visits. */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class VisitFilterOptionsResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    private List<Place> districts;

    private List<Place> blocks;

    /** A district, or a block with its district. Send {@code code} back as searchCriteria.districts / blocks. */
    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public static class Place {

        private String code;

        private String name;

        private String districtCode;
    }
}
