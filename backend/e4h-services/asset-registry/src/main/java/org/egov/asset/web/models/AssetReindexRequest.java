package org.egov.asset.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.request.RequestInfo;
import org.springframework.validation.annotation.Validated;

import java.util.List;

/**
 * Rebuilds asset index documents. Filters are combined with AND; with none, every top-level asset
 * of the tenant is reindexed (initial backfill). Called by health-facility-registry after an end
 * user changes (facilityIds) and by vendor-registry after an organisation changes (organisationIds).
 */
@Validated
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class AssetReindexRequest {

    @JsonProperty("RequestInfo")
    private RequestInfo requestInfo;

    @JsonProperty("tenantId")
    @NotBlank
    private String tenantId;

    @JsonProperty("assetIds")
    private List<String> assetIds;

    @JsonProperty("facilityIds")
    private List<String> facilityIds;

    /** Assets whose vendor_id is this organisation or one of its users. */
    @JsonProperty("organisationIds")
    private List<String> organisationIds;
}
