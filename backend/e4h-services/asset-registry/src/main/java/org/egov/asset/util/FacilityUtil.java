package org.egov.asset.util;

import lombok.extern.slf4j.Slf4j;
import org.egov.asset.config.Configuration;
import org.egov.asset.repository.ServiceRequestRepository;
import org.egov.asset.web.models.ActivityFacilitySearchCriteria;
import org.egov.asset.web.models.ActivityFacilitySearchRequest;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
@Slf4j
public class FacilityUtil {
    private final RestTemplate restTemplate;

    private final Configuration configuration;
    private final ServiceRequestRepository serviceRequestRepository;

    @Autowired
    public FacilityUtil(RestTemplate restTemplate, Configuration configuration, ServiceRequestRepository serviceRequestRepository) {
        this.restTemplate = restTemplate;
        this.configuration = configuration;
        this.serviceRequestRepository = serviceRequestRepository;
    }

    public List<Object> searchFacility(String tenantId, String facilityId) {
        if (tenantId == null || tenantId.isEmpty()) {
            throw new CustomException(ErrorConstants.FACILITY_SEARCH_REQUIRED_PARAMS_CODE, ErrorConstants.FACILITY_SEARCH_REQUIRED_PARAMS_MSG);
        }
        String url = prepareFacilityRequest(tenantId, facilityId);
        ResponseEntity<Map<String,Object>> response = null;
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.set("Accept", "application/json");

            HttpEntity<?> entity = new HttpEntity<>(headers);
            response = restTemplate.exchange(url, HttpMethod.GET, entity, new ParameterizedTypeReference<Map<String,Object>>() {
            });

            return Collections.singletonList(response.getBody().get("facilities"));
        } catch (Exception e) {
            log.error("Exception while fetching from facility: ", e);
            throw new CustomException(ErrorConstants.FACILITY_SERVICE_ERROR_CODE, ErrorConstants.FACILITY_SERVICE_ERROR_MSG);
        }
    }


    /**
     * Facilities by id from {@code _bulk-search-with-boundary}, which also returns the boundary
     * hierarchy (boundary.state / district / block codes) and the decrypted POC phone. Raw JSON maps
     * keyed by facility id; throws on a failed call so the caller can count it as failed.
     */
    @SuppressWarnings("unchecked")
    public Map<String, Map<String, Object>> searchFacilitiesWithBoundary(RequestInfo requestInfo, String tenantId,
                                                                         Collection<String> facilityIds) {
        Map<String, Map<String, Object>> byId = new HashMap<>();
        if (facilityIds == null || facilityIds.isEmpty()) {
            return byId;
        }
        Map<String, Object> criteria = new HashMap<>();
        criteria.put("tenantIds", List.of(tenantId));
        criteria.put("facilityIds", new ArrayList<>(facilityIds));
        criteria.put("limit", facilityIds.size());
        criteria.put("offset", 0);
        Map<String, Object> body = new HashMap<>();
        body.put("RequestInfo", requestInfo);
        body.put("Facility", criteria);

        StringBuilder url = new StringBuilder(configuration.getFacilityHost())
                .append(configuration.getFacilityBulkSearchWithBoundaryPath());
        Map<String, Object> response = serviceRequestRepository.fetchResult(url, body, Map.class);
        Object facilities = response == null ? null : response.get("facilities");
        if (facilities instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> facility) {
                    String id = firstString(facility, "facility_id", "facilityId");
                    if (id != null) {
                        byId.put(id, (Map<String, Object>) facility);
                    }
                }
            }
        }
        return byId;
    }

    private String prepareFacilityRequest(String tenantId, String facilityId) {
        String url = configuration.getFacilityHost() + configuration.getFacilitySearchPath();
        UriComponentsBuilder builder = UriComponentsBuilder.fromHttpUrl(url)
                .queryParam("tenantId", tenantId);

        if (facilityId != null && !facilityId.isEmpty()) {
            builder.queryParam("facilityId", facilityId);
        }
        return builder.toUriString();
    }

    public List<Object> getActivityFacilityById(RequestInfo request, String activityFacilityId, String tenantId) {
        ActivityFacilitySearchCriteria searchCriteria = ActivityFacilitySearchCriteria.builder().ids(List.of(activityFacilityId)).tenantId(tenantId).build();
        ActivityFacilitySearchRequest fieldPlanRequest = ActivityFacilitySearchRequest.builder().requestInfo(request).criteria(searchCriteria).build();
        String url = configuration.getActivityFacilityHost() + configuration.getActivityFacilitySearchPath()+ "?tenantId="+tenantId+"&offset=0&limit=100";
        Map<String,Object> response = serviceRequestRepository.fetchResult(new StringBuilder(url), fieldPlanRequest, Map.class);

        return Collections.singletonList(response.get("facility"));
    }

    /**
     * Resolves facility-level boundary code from facility-registry search (same source as facility.boundaryCode).
     */
    public String resolveFacilityBoundaryCode(String tenantId, String facilityId) {
        Map<String, String> details = resolveFacilityDetails(tenantId, facilityId);
        return details != null ? details.get("boundaryCode") : null;
    }

    /**
     * Loads facility registry fields needed for QR login: boundary, POC phone, facility id.
     *
     * @return map with keys boundaryCode, facilityPocPhone, facilityId, endUserUuid — or null if not found
     */
    @SuppressWarnings("unchecked")
    public Map<String, String> resolveFacilityDetails(String tenantId, String facilityId) {
        List<Object> searchResult = searchFacility(tenantId, facilityId);
        if (searchResult.isEmpty() || searchResult.get(0) == null) {
            return null;
        }
        Object facilitiesObj = searchResult.get(0);
        if (!(facilitiesObj instanceof List<?> facilities) || facilities.isEmpty()) {
            return null;
        }
        Object facility = facilities.get(0);
        if (!(facility instanceof Map<?, ?> facilityMap)) {
            return null;
        }

        Map<String, String> details = new java.util.HashMap<>();
        details.put("facilityId", firstString(facilityMap, "facility_id", "facilityId"));
        details.put("boundaryCode", firstString(facilityMap, "boundaryCode", "boundary_code"));
        details.put("facilityPocPhone", firstString(facilityMap, "facility_poc_phone", "facilityPocPhone"));
        details.put("endUserUuid", firstString(facilityMap, "end_user_uuid", "endUserUuid", "user_id", "userId"));
        return details;
    }

    private String firstString(Map<?, ?> map, String... keys) {
        for (String key : keys) {
            Object value = map.get(key);
            if (value != null && !String.valueOf(value).isBlank()) {
                return String.valueOf(value).trim();
            }
        }
        return null;
    }

    /**
     * Asset boundary follows the same pattern as facility: {@code {facilityBoundaryCode}_{assetId}}.
     */
    public String buildAssetBoundaryCode(String facilityBoundaryCode, String assetId) {
        if (facilityBoundaryCode == null || facilityBoundaryCode.isBlank()
                || assetId == null || assetId.isBlank()) {
            return null;
        }
        return facilityBoundaryCode.trim() + "_" + assetId.trim();
    }
}
