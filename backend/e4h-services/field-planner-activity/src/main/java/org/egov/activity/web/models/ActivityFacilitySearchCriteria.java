package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.validation.annotation.Validated;

import java.util.List;


/**
 * Encapsulates all parameters for building a project search query.
 */
@Validated
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class ActivityFacilitySearchCriteria {

    @JsonProperty("ids")
    private @Valid List<String> ids = null;

    @JsonProperty("fieldPlanIds")
    private @Valid List<String> fieldPlanId = null;

    @JsonProperty("facilityIds")
    private @Valid List<String> facilityId = null;

    @JsonProperty("activityIds")
    private @Valid List<String> activityId = null;

    @JsonProperty("activityCodes")
    private @Valid List<String> activityCodes = null;

    @JsonProperty("statuses")
    private @Valid List<String> statuses = null;

    /** Asset type of the split component row, e.g. MACHINE / SOLAR (facility_activities.component_type). */
    @JsonProperty("componentTypes")
    private @Valid List<String> componentTypes = null;

    @JsonProperty("assignedToMe")
    private String assignedToMe = null;

    @JsonProperty("assignedUserId")
    private String assignedUserId = null;

    @JsonProperty("facilityName")
    private @Valid String facilityName = null;

    @JsonProperty("boundaryCodes")
    private @Valid List<String> boundaryCodes = null;

    /**
     * Sort direction for created_time: ASC (oldest first) or DESC (newest first).
     * Defaults to DESC when not specified.
     */
    @JsonProperty("sort_direction")
    private String sortDirection = null;

    /** Case-insensitive part of the end user (= centre) name or of the address, or the end user's phone. */
    @JsonProperty("searchText")
    private String searchText;

    /** Set by the service, never by clients: searchText as a stored (encrypted) phone, when it is a phone. */
    @JsonIgnore
    private String searchPhoneCipher;

    /** District boundary codes, e.g. INDIA_KARNATAKA_MYSURU; matches every facility under them. */
    @JsonProperty("districtCodes")
    private @Valid List<String> districtCodes;

    /** Block boundary codes, e.g. INDIA_KARNATAKA_MYSURU_HUNSUR; matches every facility under them. */
    @JsonProperty("blockCodes")
    private @Valid List<String> blockCodes;

    /** Asset names as stored on the BOM (billOfMaterial.name), e.g. "Solar". */
    @JsonProperty("assetNames")
    private @Valid List<String> assetNames;

    /** Start Date (scheduledAt) window, epoch millis, both ends included. */
    @JsonProperty("startDateFrom")
    private Long startDateFrom;

    @JsonProperty("startDateTo")
    private Long startDateTo;

    /** LAST_MODIFIED (default), START_DATE, NAME or PLACE; direction from sort_direction. */
    @JsonProperty("sortBy")
    private String sortBy;

    private String tenantId;

    private boolean isActive;

    private boolean isCountQuery;
}
