package org.egov.rms.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.FacilityDetails;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class FacilityServiceClient {

    private final RMSConfiguration config;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    /**
     * A livelihood facility (end user site) by its id, or null when there is none. Unlike the hfrId lookup this
     * does not filter on facility status: the caller only needs the facility's name and boundary.
     */
    @SuppressWarnings("unchecked")
    public FacilityDetails getFacilityById(String facilityId) {
        if (facilityId == null || facilityId.trim().isEmpty()) {
            return null;
        }
        String url = UriComponentsBuilder
                .fromHttpUrl(config.getFacilityServiceBaseUrl() + config.getFacilityServiceSearchEndpoint())
                .queryParam("tenantId", config.getLivelihoodTenantId())
                .queryParam("facilityId", facilityId.trim())
                .toUriString();
        HttpHeaders headers = new HttpHeaders();
        headers.set("Accept", "application/json");
        ResponseEntity<Map> response = restTemplate.exchange(url, HttpMethod.GET, new HttpEntity<>(headers), Map.class);
        Map<String, Object> body = response.getBody();
        List<Map<String, Object>> facilities = body != null ? (List<Map<String, Object>>) body.get("facilities") : null;
        if (facilities == null || facilities.isEmpty()) {
            return null;
        }
        Map<String, Object> facility = facilities.get(0);
        return FacilityDetails.builder()
                .facilityId((String) facility.get("facility_id"))
                .facilityName((String) facility.get("facility_name"))
                .tenantId((String) facility.get("tenant_id"))
                .boundaryCode((String) facility.get("boundaryCode"))
                .build();
    }

    /** Livelihood facilities (end user sites) whose additionalDetails.misId is the given MIS id. */
    public List<FacilityDetails> searchFacilitiesByMisId(String misId) {
        return bulkSearch("misIds", misId);
    }

    /** Livelihood facilities whose PoC phone is the given mobile (facility-service encrypts it before comparing). */
    public List<FacilityDetails> searchFacilitiesByPhone(String mobileNumber) {
        return bulkSearch("facilityPocPhones", mobileNumber);
    }

    @SuppressWarnings("unchecked")
    private List<FacilityDetails> bulkSearch(String criteriaField, String value) {
        Map<String, Object> criteria = new LinkedHashMap<>();
        criteria.put("tenantIds", List.of(config.getLivelihoodTenantId()));
        criteria.put(criteriaField, List.of(value));
        criteria.put("limit", 10);
        criteria.put("offset", 0);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("RequestInfo", Map.of("apiId", "Rainmaker", "ver", "1.0", "msgId", "rms-mapping-sync"));
        body.put("Facility", criteria);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<Map> response = restTemplate.exchange(
                config.getFacilityServiceBaseUrl() + config.getFacilityServiceBulkSearchEndpoint(),
                HttpMethod.POST, new HttpEntity<>(body, headers), Map.class);
        List<Map<String, Object>> facilities = response.getBody() != null
                ? (List<Map<String, Object>>) response.getBody().get("facilities") : null;
        if (facilities == null) {
            return List.of();
        }
        return facilities.stream()
                .map(facility -> FacilityDetails.builder()
                        .facilityId((String) facility.get("facility_id"))
                        .facilityName((String) facility.get("facility_name"))
                        .tenantId((String) facility.get("tenant_id"))
                        .boundaryCode((String) facility.get("boundaryCode"))
                        .build())
                .filter(details -> details.getFacilityId() != null)
                .toList();
    }
}
