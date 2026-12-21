package org.egov.asset.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

import java.util.ArrayList;
import java.util.List;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class AssetReindexResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    /** Top-level assets matched by the filters. */
    @JsonProperty("scanned")
    private int scanned;

    @JsonProperty("reindexed")
    private int reindexed;

    @JsonProperty("failed")
    private int failed;

    @JsonProperty("errors")
    @Builder.Default
    private List<String> errors = new ArrayList<>();
}
