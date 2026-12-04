package org.egov.rms.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.rms.config.RMSConfiguration;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * A Livelihood Program PoC is scoped to the states of their active HRMS jurisdictions. Mirrors im-services'
 * LivelihoodPocScopeService: a boundary is in scope when it is one of those states or lies under one.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PocJurisdictionService {

    public static final String ROLE_LIVELIHOOD_POC = "LIVELIHOOD_POC";

    private final RMSConfiguration config;
    private final RestTemplate restTemplate;

    public boolean isPoc(RequestInfo requestInfo) {
        if (requestInfo == null || requestInfo.getUserInfo() == null || requestInfo.getUserInfo().getRoles() == null) {
            return false;
        }
        return requestInfo.getUserInfo().getRoles().stream()
                .map(Role::getCode)
                .anyMatch(ROLE_LIVELIHOOD_POC::equalsIgnoreCase);
    }

    /**
     * State boundary codes (e.g. INDIA_KARNATAKA) of the PoC's active HRMS jurisdictions.
     *
     * @throws PauseAccessDeniedException POC_JURISDICTION_MISSING when the PoC has none
     */
    public List<String> getStateBoundaryCodes(RequestInfo requestInfo) {
        Set<String> states = new LinkedHashSet<>();
        for (String boundary : fetchActiveJurisdictionBoundaries(requestInfo)) {
            String state = toStateBoundaryCode(boundary);
            if (StringUtils.hasText(state)) {
                states.add(state);
            }
        }
        if (states.isEmpty()) {
            throw new PauseAccessDeniedException(PauseAccessDeniedException.POC_JURISDICTION_MISSING,
                    "LIVELIHOOD_POC user has no active state jurisdiction configured in HRMS");
        }
        return new ArrayList<>(states);
    }

    public static boolean isInStates(String boundaryCode, List<String> stateBoundaryCodes) {
        if (!StringUtils.hasText(boundaryCode) || stateBoundaryCodes == null) {
            return false;
        }
        String boundary = boundaryCode.trim().toLowerCase(Locale.ROOT);
        return stateBoundaryCodes.stream()
                .map(state -> state.toLowerCase(Locale.ROOT))
                .anyMatch(state -> boundary.equals(state) || boundary.startsWith(state + "_"));
    }

    /** INDIA_KARNATAKA_KOPPAL_... -> INDIA_KARNATAKA (country + state), as HRMSUtil does in im-services. */
    static String toStateBoundaryCode(String boundaryCode) {
        if (!StringUtils.hasText(boundaryCode)) {
            return null;
        }
        String[] segments = boundaryCode.trim().replace('.', '_').split("_");
        List<String> parts = new ArrayList<>();
        for (String segment : segments) {
            if (StringUtils.hasText(segment)) {
                parts.add(segment);
            }
        }
        return parts.size() >= 2 ? parts.get(0) + "_" + parts.get(1) : String.join("_", parts);
    }

    @SuppressWarnings("unchecked")
    private List<String> fetchActiveJurisdictionBoundaries(RequestInfo requestInfo) {
        if (requestInfo == null || requestInfo.getUserInfo() == null
                || !StringUtils.hasText(requestInfo.getUserInfo().getUuid())) {
            return Collections.emptyList();
        }
        String url = UriComponentsBuilder.fromHttpUrl(config.getHrmsHost() + config.getHrmsSearchEndpoint())
                .queryParam("uuids", requestInfo.getUserInfo().getUuid())
                .queryParam("tenantId", config.getLivelihoodTenantId())
                .queryParam("roles", ROLE_LIVELIHOOD_POC)
                .queryParam("isActive", true)
                .toUriString();
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<Map<String, Object>> response = restTemplate.exchange(url, HttpMethod.POST,
                new HttpEntity<>(Map.of("RequestInfo", requestInfo), headers),
                new ParameterizedTypeReference<Map<String, Object>>() {});

        Object employees = response.getBody() != null ? response.getBody().get("Employees") : null;
        if (!(employees instanceof List<?> list) || list.isEmpty() || !(list.get(0) instanceof Map<?, ?> employee)
                || !(employee.get("jurisdictions") instanceof List<?> jurisdictions)) {
            return Collections.emptyList();
        }
        List<String> boundaries = new ArrayList<>();
        for (Object item : jurisdictions) {
            if (item instanceof Map<?, ?> jurisdiction && !Boolean.FALSE.equals(jurisdiction.get("isActive"))
                    && jurisdiction.get("boundary") != null) {
                boundaries.add(String.valueOf(jurisdiction.get("boundary")).trim());
            }
        }
        log.debug("PoC {} active jurisdictions {}", requestInfo.getUserInfo().getUuid(), boundaries);
        return boundaries;
    }
}
