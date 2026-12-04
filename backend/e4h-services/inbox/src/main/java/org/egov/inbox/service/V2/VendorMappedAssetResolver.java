package org.egov.inbox.service.V2;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.common.contract.request.RequestInfo;
import org.egov.inbox.config.InboxConfiguration;
import org.egov.inbox.repository.ServiceRequestRepository;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Component;
import org.springframework.util.CollectionUtils;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Resolves asset IDs mapped to a Livelihood vendor user via vendor-registry + asset-registry.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class VendorMappedAssetResolver {

    private static final int ASSET_PAGE_SIZE = 200;

    private final InboxConfiguration config;
    private final ServiceRequestRepository serviceRequestRepository;
    private final ObjectMapper objectMapper;

    public List<String> resolveMappedAssetIds(RequestInfo requestInfo, String tenantId, String userUuid) {
        if (requestInfo == null || StringUtils.isBlank(tenantId) || StringUtils.isBlank(userUuid)) {
            return Collections.emptyList();
        }
        Set<String> vendorKeys = resolveVendorOrgKeys(requestInfo, tenantId, userUuid.trim());
        Set<String> assetIds = searchAssetIdsByVendorKeys(requestInfo, tenantId, vendorKeys);
        log.info("Resolved {} mapped asset(s) for vendor user={} tenantId={}", assetIds.size(), userUuid, tenantId);
        return new ArrayList<>(assetIds);
    }

    /**
     * Name of the vendor organisation the user belongs to, or null when the user is not an org
     * member. Throws when vendor-registry fails, so the caller can tell a failure from "no org".
     */
    public String resolveOrganisationName(RequestInfo requestInfo, String tenantId, String userUuid) {
        if (requestInfo == null || StringUtils.isBlank(tenantId) || StringUtils.isBlank(userUuid)
                || StringUtils.isBlank(config.getVendorHost())) {
            return null;
        }
        List<String> organisationIds = findOrganisationIdsByUserUuid(requestInfo, tenantId, userUuid.trim());
        if (organisationIds.isEmpty()) {
            return null;
        }
        Object name = findOrganisationById(requestInfo, tenantId, organisationIds.get(0)).get("name");
        return name != null ? StringUtils.trimToNull(name.toString()) : null;
    }

    private Set<String> resolveVendorOrgKeys(RequestInfo requestInfo, String tenantId, String userUuid) {
        Set<String> keys = new LinkedHashSet<>();
        keys.add(userUuid);

        if (StringUtils.isBlank(config.getVendorHost())) {
            log.warn("egov.vendor.host is not configured; vendor inbox scoped only by user uuid");
            return keys;
        }

        List<String> organisationIds = findOrganisationIdsByUserUuid(requestInfo, tenantId, userUuid);
        keys.addAll(organisationIds);
        for (String organisationId : organisationIds) {
            String code = findOrganisationCodeById(requestInfo, tenantId, organisationId);
            if (StringUtils.isNotBlank(code)) {
                keys.add(code.trim());
            }
        }
        return keys;
    }

    private List<String> findOrganisationIdsByUserUuid(RequestInfo requestInfo, String tenantId, String userUuid) {
        String uri = UriComponentsBuilder
                .fromUriString(config.getVendorHost() + config.getVendorOrganisationUserSearchPath())
                .queryParam("limit", 50)
                .queryParam("offset", 0)
                .queryParam("tenantId", tenantId)
                .toUriString();

        Map<String, Object> criteria = new HashMap<>();
        criteria.put("tenantId", tenantId);
        criteria.put("userIds", Collections.singletonList(userUuid));

        Map<String, Object> body = new HashMap<>();
        body.put("RequestInfo", requestInfo);
        body.put("OrgUser", criteria);

        Map<String, Object> response = castToMap(serviceRequestRepository.fetchResult(new StringBuilder(uri), body));
        List<Map<String, Object>> orgUsers = castToListOfMaps(response.get("OrgUsers"));
        if (CollectionUtils.isEmpty(orgUsers)) {
            return Collections.emptyList();
        }

        List<String> organisationIds = new ArrayList<>();
        for (Map<String, Object> orgUser : orgUsers) {
            if (Boolean.TRUE.equals(orgUser.get("isDeleted"))) {
                continue;
            }
            Object organisationId = orgUser.get("organizationId");
            if (organisationId != null && StringUtils.isNotBlank(organisationId.toString())) {
                organisationIds.add(organisationId.toString());
            }
        }
        return organisationIds;
    }

    private String findOrganisationCodeById(RequestInfo requestInfo, String tenantId, String organisationId) {
        Object code = findOrganisationById(requestInfo, tenantId, organisationId).get("code");
        return code != null ? code.toString() : null;
    }

    private Map<String, Object> findOrganisationById(RequestInfo requestInfo, String tenantId, String organisationId) {
        String uri = config.getVendorHost() + config.getVendorOrganisationSearchPath();

        Map<String, Object> searchCriteria = new HashMap<>();
        searchCriteria.put("tenantId", tenantId);
        searchCriteria.put("id", organisationId);

        Map<String, Object> pagination = new HashMap<>();
        pagination.put("limit", 1);
        pagination.put("offset", 0);

        Map<String, Object> body = new HashMap<>();
        body.put("RequestInfo", requestInfo);
        body.put("SearchCriteria", searchCriteria);
        body.put("Pagination", pagination);

        Map<String, Object> response = castToMap(serviceRequestRepository.fetchResult(new StringBuilder(uri), body));
        List<Map<String, Object>> organisations = castToListOfMaps(response.get("organisations"));
        if (CollectionUtils.isEmpty(organisations)) {
            return Collections.emptyMap();
        }
        return organisations.get(0);
    }

    /**
     * Asset ids for the given asset types. Lets the inbox filter tickets by asset type using the
     * incident's indexed assetId, with asset-registry staying the source of truth for the type.
     */
    public List<String> resolveAssetIdsByTypes(RequestInfo requestInfo, String tenantId, List<String> assetTypes) {
        if (requestInfo == null || StringUtils.isBlank(tenantId) || CollectionUtils.isEmpty(assetTypes)) {
            return Collections.emptyList();
        }
        Map<String, Object> criteria = new HashMap<>();
        criteria.put("tenantId", tenantId);
        criteria.put("assetType", assetTypes);
        return new ArrayList<>(collectAssetIds(requestInfo, criteria));
    }

    private Set<String> searchAssetIdsByVendorKeys(RequestInfo requestInfo, String tenantId, Set<String> vendorKeys) {
        Set<String> assetIds = new LinkedHashSet<>();
        if (CollectionUtils.isEmpty(vendorKeys) || StringUtils.isBlank(config.getAssetHost())) {
            return assetIds;
        }

        for (String vendorKey : vendorKeys) {
            if (StringUtils.isBlank(vendorKey)) {
                continue;
            }
            Map<String, Object> criteria = new HashMap<>();
            criteria.put("tenantId", tenantId);
            criteria.put("vendorId", vendorKey.trim());
            assetIds.addAll(collectAssetIds(requestInfo, criteria));
        }
        return assetIds;
    }

    private Set<String> collectAssetIds(RequestInfo requestInfo, Map<String, Object> criteria) {
        Set<String> assetIds = new LinkedHashSet<>();
        // asset-registry hides units (PANEL/BATTERY/INVERTER of a SOLAR asset) from end users, POCs and
        // vendors, but tickets can be raised on a unit (e.g. RMS), so take each asset's units too.
        Map<String, Object> withChildren = new HashMap<>(criteria);
        withChildren.put("includeChildren", Boolean.TRUE);
        int offset = 0;
        while (true) {
            List<Map<String, Object>> page = searchAssetsPage(requestInfo, withChildren, offset);
            if (CollectionUtils.isEmpty(page)) {
                break;
            }
            for (Map<String, Object> asset : page) {
                addAssetId(assetIds, asset);
                for (Map<String, Object> child : castToListOfMaps(asset.get("children"))) {
                    addAssetId(assetIds, child);
                }
            }
            if (page.size() < ASSET_PAGE_SIZE) {
                break;
            }
            offset += ASSET_PAGE_SIZE;
        }
        return assetIds;
    }

    private static void addAssetId(Set<String> assetIds, Map<String, Object> asset) {
        Object assetId = asset != null ? asset.get("assetId") : null;
        if (assetId != null && StringUtils.isNotBlank(assetId.toString())) {
            assetIds.add(assetId.toString().trim());
        }
    }

    private List<Map<String, Object>> searchAssetsPage(
            RequestInfo requestInfo, Map<String, Object> criteria, int offset) {
        String uri = UriComponentsBuilder
                .fromUriString(config.getAssetHost() + config.getAssetSearchPath())
                .queryParam("limit", ASSET_PAGE_SIZE)
                .queryParam("offset", offset)
                .toUriString();

        Map<String, Object> body = new HashMap<>();
        body.put("RequestInfo", requestInfo);
        body.put("criteria", criteria);

        try {
            // asset-registry returns a bare JSON array (not a Map wrapper)
            List response = serviceRequestRepository.fetchListResult(new StringBuilder(uri), body);
            return castToListOfMaps(response);
        } catch (CustomException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to search assets for criteria={} uri={}", criteria, uri, e);
            throw new CustomException("ASSET_REGISTRY_ERROR",
                    "Failed to search assets: " + e.getMessage());
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> castToMap(Object value) {
        if (value == null) {
            return Collections.emptyMap();
        }
        return objectMapper.convertValue(value, Map.class);
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> castToListOfMaps(Object value) {
        if (value == null) {
            return Collections.emptyList();
        }
        return objectMapper.convertValue(value, List.class);
    }
}
