package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

import java.util.List;

/** One page of the installation list grouped by centre, with the totals for the whole search. */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class CentreSearchResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    /** Centres matching the search. */
    private int totalCount;

    /** Assets matching the search (the tab's asset count). */
    private int assetTotal;

    private List<Centre> centres;
}
