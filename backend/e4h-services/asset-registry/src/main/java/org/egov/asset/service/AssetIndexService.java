package org.egov.asset.service;

import lombok.extern.slf4j.Slf4j;
import org.egov.asset.config.Configuration;
import org.egov.asset.kafka.Producer;
import org.egov.asset.mapper.AssetRowMapper;
import org.egov.asset.util.FacilityUtil;
import org.egov.asset.util.VendorUtil;
import org.egov.asset.web.models.Asset;
import org.egov.asset.web.models.AssetIndex;
import org.egov.asset.web.models.AssetReindexRequest;
import org.egov.asset.web.models.AssetReindexResponse;
import org.egov.asset.web.models.AssetVendor;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.util.CollectionUtils;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Builds the asset index: one document per top-level asset with its end user (facility) and the
 * vendor mapped to the asset, pushed to {@code asset.index.topic} for egov-indexer.
 *
 * <p>egov-indexer replaces the whole document, so a batch whose facility or vendor lookup fails is
 * not published at all, rather than overwriting good end-user / vendor fields with blanks.
 */
@Service
@Slf4j
public class AssetIndexService {

    static final int BATCH_SIZE = 100;
    static final String MESSAGE_KEY = "assets";

    private final JdbcTemplate jdbcTemplate;
    private final AssetRowMapper assetRowMapper;
    private final FacilityUtil facilityUtil;
    private final VendorUtil vendorUtil;
    private final Producer producer;
    private final Configuration configuration;
    private final AssetLocalizationService assetLocalizationService;

    public AssetIndexService(JdbcTemplate jdbcTemplate, AssetRowMapper assetRowMapper, FacilityUtil facilityUtil,
                             VendorUtil vendorUtil, Producer producer, Configuration configuration,
                             AssetLocalizationService assetLocalizationService) {
        this.jdbcTemplate = jdbcTemplate;
        this.assetRowMapper = assetRowMapper;
        this.facilityUtil = facilityUtil;
        this.vendorUtil = vendorUtil;
        this.producer = producer;
        this.configuration = configuration;
        this.assetLocalizationService = assetLocalizationService;
    }

    /**
     * Write-path hook: indexes the top-level assets among {@code assets} off the request thread.
     * Units are skipped. Failures are logged and never reach the API caller.
     */
    @Async("assetIndexExecutor")
    public void indexAsync(List<Asset> assets, RequestInfo requestInfo) {
        if (!configuration.isAssetIndexEnabled() || CollectionUtils.isEmpty(assets)) {
            return;
        }
        List<Asset> topLevel = assets.stream()
                .filter(Objects::nonNull)
                .filter(asset -> isBlank(asset.getParentId()))
                .collect(Collectors.toList());
        if (topLevel.isEmpty()) {
            return;
        }
        try {
            publish(topLevel, requestInfo);
        } catch (Exception e) {
            log.error("Asset index push failed for assetIds={}; run /v1/asset/_reindex-index to repair",
                    topLevel.stream().map(Asset::getAssetId).collect(Collectors.toList()), e);
        }
    }

    /** Rebuilds the documents of every top-level asset matching the request's filters, in batches. */
    public AssetReindexResponse reindex(AssetReindexRequest request) {
        if (!configuration.isAssetIndexEnabled()) {
            throw new CustomException("ASSET_INDEX_DISABLED", "Asset index is disabled. Set asset.index.enabled=true to run.");
        }
        String tenantId = request.getTenantId();
        RequestInfo requestInfo = request.getRequestInfo();

        Set<String> vendorIds = null;
        if (!CollectionUtils.isEmpty(request.getOrganisationIds())) {
            vendorIds = vendorUtil.findVendorIdsForOrganisations(requestInfo, tenantId, request.getOrganisationIds());
        }

        AssetReindexResponse response = AssetReindexResponse.builder().build();
        int offset = 0;
        while (true) {
            List<Asset> page = searchTopLevelAssets(tenantId, emptyToNull(request.getAssetIds()),
                    emptyToNull(request.getFacilityIds()), vendorIds, BATCH_SIZE, offset);
            if (page.isEmpty()) {
                break;
            }
            response.setScanned(response.getScanned() + page.size());
            try {
                publish(page, requestInfo);
                response.setReindexed(response.getReindexed() + page.size());
            } catch (Exception e) {
                response.setFailed(response.getFailed() + page.size());
                String message = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
                response.getErrors().add("assets " + page.get(0).getAssetId() + ".." + page.get(page.size() - 1).getAssetId()
                        + ": " + message);
                log.error("Asset reindex batch at offset {} failed for tenant {}", offset, tenantId, e);
            }
            if (page.size() < BATCH_SIZE) {
                break;
            }
            offset += BATCH_SIZE;
        }

        log.info("Asset reindex complete: tenantId={}, scanned={}, reindexed={}, failed={}",
                tenantId, response.getScanned(), response.getReindexed(), response.getFailed());
        return response;
    }

    /** Resolves end users and vendors for the assets in one call each and pushes one message per tenant. */
    void publish(List<Asset> assets, RequestInfo requestInfo) {
        Map<String, List<Asset>> byTenant = assets.stream()
                .collect(Collectors.groupingBy(Asset::getTenantId, LinkedHashMap::new, Collectors.toList()));

        for (Map.Entry<String, List<Asset>> entry : byTenant.entrySet()) {
            String tenantId = entry.getKey();
            List<Asset> tenantAssets = entry.getValue();

            Set<String> facilityIds = tenantAssets.stream().map(Asset::getFacilityID)
                    .filter(id -> !isBlank(id)).map(String::trim).collect(Collectors.toCollection(LinkedHashSet::new));
            Set<String> vendorIds = tenantAssets.stream().map(Asset::getVendorId)
                    .filter(id -> !isBlank(id)).map(String::trim).collect(Collectors.toCollection(LinkedHashSet::new));

            Map<String, Map<String, Object>> facilities = facilityUtil.searchFacilitiesWithBoundary(requestInfo, tenantId, facilityIds);
            Map<String, AssetVendor> vendors = vendorUtil.resolveVendorsById(requestInfo, tenantId, vendorIds);
            Set<String> boundaryCodes = new LinkedHashSet<>();
            facilities.values().forEach(facility -> {
                AssetIndex.Boundary codes = boundaryCodes(facility);
                Collections.addAll(boundaryCodes, codes.getStateCode(), codes.getDistrictCode(), codes.getBlockCode());
            });
            boundaryCodes.remove(null);
            Map<String, String> labels = assetLocalizationService.resolveBoundaryLabels(requestInfo, boundaryCodes);

            long now = System.currentTimeMillis();
            List<AssetIndex> documents = tenantAssets.stream()
                    .map(asset -> toIndex(asset,
                            isBlank(asset.getFacilityID()) ? null : facilities.get(asset.getFacilityID().trim()),
                            isBlank(asset.getVendorId()) ? null : vendors.get(asset.getVendorId().trim()),
                            labels, now))
                    .collect(Collectors.toList());

            producer.push(configuration.getAssetIndexTopic(), Map.of(MESSAGE_KEY, documents));
            log.info("Pushed {} asset index document(s) for tenant {}", documents.size(), tenantId);
        }
    }

    /**
     * @param labels boundary code -> display label, from {@link AssetLocalizationService#resolveBoundaryLabels}
     */
    static AssetIndex toIndex(Asset asset, Map<String, Object> facility, AssetVendor vendor,
                              Map<String, String> labels, long syncedTime) {
        AssetIndex.AssetIndexBuilder builder = AssetIndex.builder()
                .assetId(asset.getAssetId())
                .tenantId(asset.getTenantId())
                .name(asset.getName())
                .system(asset.getSystem())
                .assetTypeId(asset.getAssetTypeID())
                .brandId(asset.getBrandID())
                .modelNumber(asset.getModelNumber())
                .serialNumber(asset.getSerialNumber())
                .itemCode(asset.getItemCode())
                .wfStatus(asset.getWfStatus())
                .isActive(asset.getIsActive())
                .isOperational(asset.getIsOperational())
                .isOnmReady(asset.getIsOnmReady())
                .warrantyStartDate(asset.getWarrantyStartDate() != null ? asset.getWarrantyStartDate().getTime() : null)
                .warrantyDuration(asset.getWarrantyDuration())
                .warrantyEndDate(asset.getWarrantyEndDate() != null ? asset.getWarrantyEndDate().getTime() : null)
                .boundaryCode(asset.getBoundaryCode())
                .facilityId(asset.getFacilityID())
                .syncedTime(syncedTime);

        if (asset.getAuditDetails() != null) {
            builder.createdBy(asset.getAuditDetails().getCreatedBy())
                    .createdTime(asset.getAuditDetails().getCreatedTime())
                    .lastModifiedTime(asset.getAuditDetails().getLastModifiedTime());
        }

        AssetIndex.EndUser.EndUserBuilder endUser = AssetIndex.EndUser.builder().facilityId(asset.getFacilityID());
        if (facility != null) {
            endUser.name(string(facility, "facility_name", "facilityName"))
                    .endUserType(string(facility, "endUserType", "end_user_type"))
                    .endUserUuid(string(facility, "end_user_uuid", "endUserUuid"))
                    .pocName(string(facility, "facility_poc_name", "facilityPocName"))
                    .pocUserName(string(facility, "facility_poc_username", "facilityPocUsername"))
                    .pocPhone(string(facility, "facility_poc_phone", "facilityPocPhone"))
                    .pocEmail(string(facility, "facility_poc_email", "facilityPocEmail"))
                    .facilityCategory(string(facility, "facility_category", "facilityCategory"))
                    .facilityStatus(string(facility, "facility_status", "facilityStatus"))
                    .isActive(bool(facility.get("isActive")));

            AssetIndex.Boundary boundary = boundaryCodes(facility);
            Map<String, String> boundaryLabels = labels == null ? Map.of() : labels;
            builder.boundary(boundary)
                    .state(label(boundary.getStateCode(), boundaryLabels))
                    .district(label(boundary.getDistrictCode(), boundaryLabels))
                    .block(label(boundary.getBlockCode(), boundaryLabels));

            Map<?, ?> address = facility.get("address") instanceof Map<?, ?> m ? m : null;
            if (address != null) {
                String latitude = string(address, "latitude");
                String longitude = string(address, "longitude");
                if (latitude != null && longitude != null) {
                    builder.geoPoint(latitude + "," + longitude);
                }
            }
        }
        builder.endUser(endUser.build());

        AssetIndex.Vendor.VendorBuilder vendorDoc = AssetIndex.Vendor.builder()
                .vendorId(asset.getVendorId())
                .isMapped(!isBlank(asset.getVendorId()));
        if (vendor != null) {
            vendorDoc.userId(vendor.getUserId())
                    .userName(vendor.getUserName())
                    .name(vendor.getName())
                    .mobileNumber(vendor.getMobileNumber())
                    .organisationId(vendor.getOrganisationId())
                    .organisationName(vendor.getOrganisationName())
                    .orgNumber(vendor.getOrgNumber());
            // Same meaning as the facility index: the vendor user's display and login names. A vendorId
            // that is an organisation id has no user, so its organisation name stands in.
            builder.mappedVendorName(firstNonBlank(vendor.getName(), vendor.getOrganisationName()))
                    .mappedVendorUserName(vendor.getUserName());
        }
        builder.vendor(vendorDoc.build());

        return builder.build();
    }

    /** Top-level assets (parent_id IS NULL) of a tenant, optionally narrowed by asset, facility and vendor ids. */
    List<Asset> searchTopLevelAssets(String tenantId, List<String> assetIds, List<String> facilityIds,
                                     Collection<String> vendorIds, int limit, int offset) {
        StringBuilder query = new StringBuilder("SELECT * FROM asset WHERE tenant_id = ? AND parent_id IS NULL");
        List<Object> params = new ArrayList<>();
        params.add(tenantId);
        appendIn(query, params, "asset_id", assetIds);
        appendIn(query, params, "facility_id", facilityIds);
        appendIn(query, params, "vendor_id", vendorIds);
        query.append(" ORDER BY asset_id LIMIT ? OFFSET ?");
        params.add(limit);
        params.add(offset);
        return jdbcTemplate.query(query.toString(), params.toArray(), assetRowMapper.rowMapper);
    }

    /** A null filter is not applied; an empty one (e.g. an organisation with no users) is, and matches nothing. */
    private static void appendIn(StringBuilder query, List<Object> params, String column, Collection<String> values) {
        if (values == null) {
            return;
        }
        if (values.isEmpty()) {
            query.append(" AND 1=0");
            return;
        }
        query.append(" AND ").append(column).append(" IN (")
                .append(String.join(",", Collections.nCopies(values.size(), "?"))).append(")");
        params.addAll(values);
    }

    /**
     * Facility boundary codes from _bulk-search-with-boundary (boundary.state / district / block). The country
     * is the state code's parent segment (INDIA_KARNATAKA -> INDIA), as boundary codes nest parent_child.
     */
    static AssetIndex.Boundary boundaryCodes(Map<String, Object> facility) {
        Map<?, ?> boundary = facility != null && facility.get("boundary") instanceof Map<?, ?> m ? m : Map.of();
        String stateCode = string(boundary, "state");
        String countryCode = stateCode != null && stateCode.lastIndexOf('_') > 0
                ? stateCode.substring(0, stateCode.lastIndexOf('_')) : null;
        return AssetIndex.Boundary.builder()
                .countryCode(countryCode)
                .stateCode(stateCode)
                .districtCode(string(boundary, "district"))
                .blockCode(string(boundary, "block"))
                .build();
    }

    private static String label(String code, Map<String, String> labels) {
        if (code == null) {
            return null;
        }
        String label = labels.get(code);
        return label != null ? label : code.substring(code.lastIndexOf('_') + 1);
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) {
            if (!isBlank(value)) {
                return value;
            }
        }
        return null;
    }

    private static String string(Map<?, ?> map, String... keys) {
        for (String key : keys) {
            Object value = map.get(key);
            if (value != null && !String.valueOf(value).isBlank()) {
                return String.valueOf(value).trim();
            }
        }
        return null;
    }

    private static Boolean bool(Object value) {
        if (value == null) {
            return null;
        }
        return value instanceof Boolean b ? b : Boolean.valueOf(String.valueOf(value));
    }

    private static List<String> emptyToNull(List<String> values) {
        return CollectionUtils.isEmpty(values) ? null : values;
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
