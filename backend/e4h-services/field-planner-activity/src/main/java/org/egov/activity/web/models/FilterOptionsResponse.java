package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

import java.util.List;

/** The choices for the installation list's District, Block and Asset filters, from the caller's own rows. */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class FilterOptionsResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    private List<Place> districts;

    private List<Place> blocks;

    private List<AssetOption> assets;

    /** A district, or a block with its district. Send {@code code} back as districtCodes / blockCodes. */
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

    /** Send {@code name} back as assetNames. */
    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    @Builder
    public static class AssetOption {

        private String name;

        private String componentType;
    }
}
