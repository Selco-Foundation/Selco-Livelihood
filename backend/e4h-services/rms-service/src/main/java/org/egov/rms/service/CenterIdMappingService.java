package org.egov.rms.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.CenterIdToHfrIdMapping;
import org.egov.rms.model.CenterMappingResponse;
import org.egov.rms.model.MappingSearchRequest;
import org.egov.rms.model.MappingSearchResponse;
import org.egov.rms.model.MappingSyncSummary;
import org.egov.rms.repository.CenterIdMappingRepository;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.egov.rms.service.RestTemplateSslUtils.restTemplateAcceptingAllCerts;

@Slf4j
@Service
@RequiredArgsConstructor
public class CenterIdMappingService {

    private final CenterIdMappingRepository mappingRepository;
    private final LivelihoodFacilityMatcher facilityMatcher;
    private final RMSConfiguration config;
    private final RestTemplate restTemplate;

    /**
     * Syncs device mappings from the RMS vendor's get_center_details (updated weekly by the vendor), and matches
     * each device to a livelihood end user site: by MIS id (end_user_id, else HFRID, against
     * additionalDetails.misId) and, when no facility has it, by end_user_phone (against the facility PoC phone).
     * Every device is stored with the vendor's ids as received; mis_id is set only on a MIS id match.
     */
    public MappingSyncSummary syncMappingsFromApi() {
        log.info("Starting Center ID mapping sync from RMS API");
        MappingSyncSummary summary = new MappingSyncSummary();

        CenterMappingResponse response;
        try {
            response = fetchMappingsFromApi();
        } catch (Exception e) {
            log.error("Error during mapping sync from API", e);
            summary.setError("Could not read devices from the RMS API: " + e.getMessage());
            return summary;
        }
        if (response == null || response.getList() == null || response.getList().isEmpty()) {
            log.warn("No mapping data received from RMS API");
            return summary;
        }

        for (CenterMappingResponse.CenterMapping mappingData : response.getList()) {
            String centerId = mappingData.getCenterId();
            if (centerId == null || centerId.isEmpty()) {
                continue;
            }
            summary.setDevices(summary.getDevices() + 1);
            Optional<CenterIdToHfrIdMapping> existing = mappingRepository.findByCenterId(centerId);

            String misId = LivelihoodFacilityMatcher.misIdOf(mappingData.getEndUserId(), mappingData.getHfrid());
            String phone = LivelihoodFacilityMatcher.normalizePhone(mappingData.getEndUserPhone());
            LivelihoodFacilityMatcher.Match match = matchOrKeepPrevious(centerId, misId, phone, existing, summary);

            CenterIdToHfrIdMapping mapping = CenterIdToHfrIdMapping.builder()
                    .id(UUID.randomUUID().toString())
                    .centerId(centerId)
                    .deviceId(centerId)
                    .deviceInstanceId(centerId)
                    .hfrId(trimToNull(mappingData.getHfrid()))
                    .ninId(trimToNull(mappingData.getNin()))
                    .endUserId(trimToNull(mappingData.getEndUserId()))
                    .endUserPhone(trimToNull(mappingData.getEndUserPhone()))
                    .facilityName(mappingData.getHealthCenterName() != null
                            ? mappingData.getHealthCenterName() : mappingData.getEndUserName())
                    .misId(matchedMisId(match, misId))
                    .facilityId(match.facilityId())
                    .matchStatus(match.status() != null ? match.status().name() : null)
                    .matchedAt(Instant.now())
                    .isActive(true)
                    .lastSyncTime(Instant.now())
                    .lastValidatedAt(Instant.now())
                    .build();
            mappingRepository.saveOrUpdateMapping(mapping);

            if (existing.isPresent()) {
                summary.setUpdated(summary.getUpdated() + 1);
            } else {
                summary.setCreated(summary.getCreated() + 1);
            }
        }

        log.info("Mapping sync completed: {}", summary);
        return summary;
    }

    /**
     * Matches the device to a facility by MIS id, then phone. When the lookup itself fails (facility-service down),
     * the device keeps its previous match rather than losing it until the next weekly run.
     */
    private LivelihoodFacilityMatcher.Match matchOrKeepPrevious(String centerId, String misId, String phone,
                                                                Optional<CenterIdToHfrIdMapping> existing,
                                                                MappingSyncSummary summary) {
        try {
            LivelihoodFacilityMatcher.Match match = facilityMatcher.match(misId, phone);
            summary.count(match.status());
            if (match.status() != CenterIdToHfrIdMapping.MatchStatus.MATCHED) {
                log.info("RMS_MAPPING_{} centerId={} misId={}", match.status(), centerId, misId);
            }
            return match;
        } catch (Exception e) {
            summary.setErrors(summary.getErrors() + 1);
            log.error("Facility lookup failed for centerId={}; keeping its previous match", centerId, e);
            return existing
                    .map(previous -> new LivelihoodFacilityMatcher.Match(
                            parseStatus(previous.getMatchStatus()), previous.getFacilityId()))
                    .orElse(new LivelihoodFacilityMatcher.Match(null, null));
        }
    }

    /** The MIS id to store as mis_id: only a facility matched by it has it. */
    private static String matchedMisId(LivelihoodFacilityMatcher.Match match, String misId) {
        return match.status() == CenterIdToHfrIdMapping.MatchStatus.MATCHED ? misId : null;
    }

    /** A stored match status, or null for one this version doesn't know (e.g. an older NO_MOBILE). */
    private static CenterIdToHfrIdMapping.MatchStatus parseStatus(String status) {
        try {
            return status != null ? CenterIdToHfrIdMapping.MatchStatus.valueOf(status) : null;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    /** Vendor ids are kept as received (e.g. "na"), only trimmed. */
    private static String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    /**
     * Fetches mappings from RMS mapping API
     */
    CenterMappingResponse fetchMappingsFromApi() throws Exception {
        RestTemplate rt = restTemplateAcceptingAllCerts();
        String url = config.getRmsApiBaseUrl() + config.getCenterMappingsEndpoint();
        
        HttpHeaders headers = new HttpHeaders();
        headers.set("Content-Type", "application/json");
        headers.set("Accept", "application/json");
        headers.set("Access-Token", config.getRmsApiAccessToken());
        
        HttpEntity<String> entity = new HttpEntity<>("", headers);
        
        int maxAttempts = config.getRetryMaxAttempts();
        long backoffDelay = config.getRetryBackoffDelay();
        int attempts = 0;
        
        while (attempts < maxAttempts) {
            try {
                log.debug("Calling RMS mapping API: {} (attempt {})", url, attempts + 1);
                
                ResponseEntity<CenterMappingResponse> response = rt.exchange(
                        url, HttpMethod.POST, entity, CenterMappingResponse.class);
                
                if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                    return response.getBody();
                }
            } catch (RestClientException e) {
                attempts++;
                if (attempts >= maxAttempts) {
                    log.error("Failed to call RMS mapping API after {} attempts: {}", maxAttempts, e.getMessage());
                    throw e;
                }
                
                log.warn("RMS mapping API call failed (attempt {}), retrying after {}ms: {}", 
                        attempts, backoffDelay, e.getMessage());
                
                try {
                    Thread.sleep(backoffDelay);
                    backoffDelay *= 2; // Exponential backoff
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    throw new RuntimeException("Interrupted during retry", ie);
                }
            }
        }
        
        return null;
    }

    /**
     * Re-checks mappings not validated for {@code daysOld} days: each device is matched again by its MIS id and
     * phone, which catches an end user site that was removed or a MIS id or phone that changed.
     */
    public MappingSyncSummary validateMappings(int daysOld) {
        log.info("Validating mappings older than {} days", daysOld);
        MappingSyncSummary summary = new MappingSyncSummary();

        for (CenterIdToHfrIdMapping mapping : mappingRepository.findMappingsNeedingValidation(daysOld)) {
            summary.setDevices(summary.getDevices() + 1);
            try {
                String misId = LivelihoodFacilityMatcher.misIdOf(mapping.getEndUserId(), mapping.getHfrId());
                String phone = LivelihoodFacilityMatcher.normalizePhone(mapping.getEndUserPhone());
                LivelihoodFacilityMatcher.Match match = facilityMatcher.match(misId, phone);
                summary.count(match.status());
                mappingRepository.updateFacilityMatch(mapping.getCenterId(),
                        matchedMisId(match, misId), match.facilityId(), match.status().name());
                if (match.facilityId() == null) {
                    log.warn("RMS_MAPPING_{} on validation centerId={} previousFacilityId={}",
                            match.status(), mapping.getCenterId(), mapping.getFacilityId());
                }
            } catch (Exception e) {
                summary.setErrors(summary.getErrors() + 1);
                log.error("Error validating mapping for centerId: {}", mapping.getCenterId(), e);
            }
        }

        log.info("Mapping validation completed: {}", summary);
        return summary;
    }

    /** Devices and their facility match, e.g. the NO_MATCH and MULTIPLE_MATCH ones someone has to fix. */
    public MappingSearchResponse searchMappings(MappingSearchRequest request) {
        MappingSearchRequest.Criteria criteria = request != null && request.getMappingSearch() != null
                ? request.getMappingSearch() : new MappingSearchRequest.Criteria();
        List<String> statuses = criteria.getMatchStatus() == null ? List.of() : criteria.getMatchStatus();
        for (String status : statuses) {
            try {
                CenterIdToHfrIdMapping.MatchStatus.valueOf(status);
            } catch (IllegalArgumentException e) {
                throw new IllegalArgumentException("Unknown matchStatus: " + status);
            }
        }
        int offset = criteria.getOffset() == null ? 0 : Math.max(0, criteria.getOffset());
        int limit = criteria.getLimit() == null ? 50 : Math.min(Math.max(1, criteria.getLimit()), 500);

        List<MappingSearchResponse.Item> items = mappingRepository.searchMappings(statuses, offset, limit).stream()
                .map(mapping -> MappingSearchResponse.Item.builder()
                        .centerId(mapping.getCenterId())
                        .vendorSiteName(mapping.getFacilityName())
                        .vendorMisId(mapping.getHfrId())
                        .vendorEndUserId(mapping.getEndUserId())
                        .vendorEndUserPhone(mapping.getEndUserPhone())
                        .misId(mapping.getMisId())
                        .facilityId(mapping.getFacilityId())
                        .matchStatus(mapping.getMatchStatus())
                        .matchedAt(mapping.getMatchedAt())
                        .lastSyncTime(mapping.getLastSyncTime())
                        .build())
                .toList();
        return MappingSearchResponse.builder()
                .totalCount(mappingRepository.countMappings(statuses))
                .mappings(items)
                .build();
    }
}
