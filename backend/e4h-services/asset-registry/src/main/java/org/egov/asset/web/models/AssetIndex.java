package org.egov.asset.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Elasticsearch document for one top-level asset (parent_id IS NULL), published to
 * {@code asset.index.topic} and written by egov-indexer with {@code assetId} as the document id.
 * Units (Solar PANEL / BATTERY / INVERTER) are not indexed.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AssetIndex {

    @JsonProperty("assetId")
    private String assetId;

    @JsonProperty("tenantId")
    private String tenantId;

    @JsonProperty("name")
    private String name;

    @JsonProperty("system")
    private String system;

    @JsonProperty("assetTypeId")
    private String assetTypeId;

    @JsonProperty("brandId")
    private String brandId;

    @JsonProperty("modelNumber")
    private String modelNumber;

    @JsonProperty("serialNumber")
    private String serialNumber;

    @JsonProperty("itemCode")
    private String itemCode;

    @JsonProperty("wfStatus")
    private String wfStatus;

    @JsonProperty("isActive")
    private Boolean isActive;

    @JsonProperty("isOperational")
    private Boolean isOperational;

    @JsonProperty("isOnmReady")
    private Boolean isOnmReady;

    /** Epoch millis. */
    @JsonProperty("warrantyStartDate")
    private Long warrantyStartDate;

    @JsonProperty("warrantyDuration")
    private Integer warrantyDuration;

    /** Epoch millis. */
    @JsonProperty("warrantyEndDate")
    private Long warrantyEndDate;

    @JsonProperty("boundaryCode")
    private String boundaryCode;

    @JsonProperty("createdBy")
    private String createdBy;

    @JsonProperty("createdTime")
    private Long createdTime;

    @JsonProperty("lastModifiedTime")
    private Long lastModifiedTime;

    @JsonProperty("endUser")
    private EndUser endUser;

    @JsonProperty("location")
    private Location location;

    @JsonProperty("vendor")
    private Vendor vendor;

    /** When this document was built, epoch millis. */
    @JsonProperty("syncedTime")
    private Long syncedTime;

    /** End user = the facility record the asset is installed at (asset.facility_id). */
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EndUser {

        @JsonProperty("facilityId")
        private String facilityId;

        @JsonProperty("name")
        private String name;

        @JsonProperty("endUserType")
        private String endUserType;

        @JsonProperty("endUserUuid")
        private String endUserUuid;

        @JsonProperty("pocName")
        private String pocName;

        @JsonProperty("pocUserName")
        private String pocUserName;

        @JsonProperty("pocPhone")
        private String pocPhone;

        @JsonProperty("pocEmail")
        private String pocEmail;

        @JsonProperty("facilityCategory")
        private String facilityCategory;

        @JsonProperty("facilityStatus")
        private String facilityStatus;

        @JsonProperty("isActive")
        private Boolean isActive;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Location {

        @JsonProperty("stateCode")
        private String stateCode;

        @JsonProperty("districtCode")
        private String districtCode;

        @JsonProperty("blockCode")
        private String blockCode;

        /** "latitude,longitude" from the end user's address, for an ES geo_point. */
        @JsonProperty("geoPoint")
        private String geoPoint;
    }

    /** The vendor mapped to the asset itself (asset.vendor_id), not the facility's mappedVendorName. */
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Vendor {

        /** Raw asset.vendor_id: a vendor user UUID or an organisation id. */
        @JsonProperty("vendorId")
        private String vendorId;

        @JsonProperty("isMapped")
        private Boolean isMapped;

        @JsonProperty("userId")
        private String userId;

        @JsonProperty("userName")
        private String userName;

        @JsonProperty("name")
        private String name;

        @JsonProperty("mobileNumber")
        private String mobileNumber;

        @JsonProperty("organisationId")
        private String organisationId;

        @JsonProperty("organisationName")
        private String organisationName;

        @JsonProperty("orgNumber")
        private String orgNumber;
    }
}
