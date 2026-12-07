package org.egov.rms.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.Alert;
import org.egov.rms.model.IMServiceRequest;
import org.egov.rms.model.LivelihoodTestAlert;
import org.egov.rms.model.LivelihoodTicketResult;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.Resource;
import org.springframework.core.io.ResourceLoader;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Livelihood RMS test flow: raises a livelihood ticket for every entry of a fixed file of end users and alerts,
 * instead of reading the RMS vendor API. No dedup and no allowlist guards, and nothing is written to active_alerts;
 * end users whose RMS auto-generation the Program PoC has paused are skipped.
 * <p>
 * Each ticket is a Solar System ticket on a sub-asset (the PANEL/BATTERY/INVERTER unit of the end user's SOLAR
 * asset) with the alert's issue sub type; im-services validates both, matches the mobile number to the end user,
 * auto-assigns the vendor and sends the RMS SMS.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LivelihoodRmsTestFlowService {

    static final String ENTRY_CHANNEL_RMS = "RMS";

    private final RMSConfiguration config;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final ResourceLoader resourceLoader;
    private final TicketPauseService ticketPauseService;

    public List<LivelihoodTicketResult> run() {
        List<LivelihoodTestAlert> entries = loadEntries();
        log.info("LIVELIHOOD_RMS_TEST_FLOW start entries={} file={}", entries.size(), config.getLivelihoodTestFlowFile());

        RequestInfo requestInfo = systemRequestInfo();
        List<LivelihoodTicketResult> results = new ArrayList<>();
        for (LivelihoodTestAlert entry : entries) {
            results.add(process(entry, requestInfo));
        }

        long created = results.stream().filter(r -> r.getTicketId() != null).count();
        long skipped = results.stream().filter(LivelihoodTicketResult::isSkipped).count();
        log.info("LIVELIHOOD_RMS_TEST_FLOW done entries={} created={} skipped={} failed={}",
                results.size(), created, skipped, results.size() - created - skipped);
        return results;
    }

    LivelihoodTicketResult process(LivelihoodTestAlert entry, RequestInfo requestInfo) {
        LivelihoodTicketResult.LivelihoodTicketResultBuilder result = LivelihoodTicketResult.builder()
                .facilityId(entry.getFacilityId())
                .assetId(entry.getAssetId());

        String[] mapping = subAssetAndIssueSubType(entry.getAlertType(), entry.getAlertSubType());
        if (mapping == null) {
            return result.error("Alert " + entry.getAlertType() + "/" + entry.getAlertSubType()
                    + " does not raise a livelihood ticket").build();
        }
        String subAssetType = mapping[0];
        String issueSubType = mapping[1];
        result.subAssetType(subAssetType).issueSubType(issueSubType);

        if (!StringUtils.hasText(entry.getFacilityId())) {
            return result.error("facilityId is required").build();
        }
        // The Program PoC has disabled RMS auto-generation for this end user: raise nothing until it is enabled.
        if (ticketPauseService.isFacilityPaused(entry.getFacilityId().trim(), Instant.now())) {
            log.info("LIVELIHOOD_RMS_TICKET_SKIPPED_PAUSED facilityId={} subType={}", entry.getFacilityId(), issueSubType);
            return result.skipped(true).error("RMS auto-generation is disabled for this end user").build();
        }

        try {
            String assetId = StringUtils.hasText(entry.getAssetId())
                    ? entry.getAssetId().trim()
                    : findSubAssetId(requestInfo, entry.getFacilityId().trim(), subAssetType);
            if (assetId == null) {
                return result.error("No " + subAssetType + " sub-asset found for facility " + entry.getFacilityId())
                        .build();
            }
            result.assetId(assetId);

            IMServiceRequest request = buildTicketRequest(entry, assetId, issueSubType, requestInfo);
            String ticketId = createTicket(request);
            log.info("LIVELIHOOD_RMS_TICKET_CREATED ticketId={} facilityId={} assetId={} subType={}",
                    ticketId, entry.getFacilityId(), assetId, issueSubType);
            return result.ticketId(ticketId).build();
        } catch (HttpStatusCodeException e) {
            log.error("LIVELIHOOD_RMS_TICKET_FAILED facilityId={} subType={} status={} body={}",
                    entry.getFacilityId(), issueSubType, e.getStatusCode(), e.getResponseBodyAsString());
            return result.error(e.getStatusCode() + " " + e.getResponseBodyAsString()).build();
        } catch (Exception e) {
            log.error("LIVELIHOOD_RMS_TICKET_FAILED facilityId={} subType={}", entry.getFacilityId(), issueSubType, e);
            return result.error(e.getMessage()).build();
        }
    }

    /**
     * The sub-asset type and issue sub type (MDMS Incident.IssueSubTypes code) an alert raises a ticket for,
     * or null when the alert is not one of the four livelihood RMS rules.
     */
    static String[] subAssetAndIssueSubType(Alert.AlertType type, Alert.AlertSubType subType) {
        if (type == null || subType == null) {
            return null;
        }
        return switch (subType) {
            case LOW_GENERATION -> type == Alert.AlertType.PANEL ? new String[]{"PANEL", "LOW_GENERATION"} : null;
            case SHUTDOWN -> type == Alert.AlertType.INVERTER ? new String[]{"INVERTER", "SHUTDOWN"} : null;
            case BURNT_DISCONNECTED -> type == Alert.AlertType.BATTERY ? new String[]{"BATTERY", "DISCONNECTED"} : null;
            case DEEP_DISCHARGING, OVERCHARGING ->
                    type == Alert.AlertType.BATTERY ? new String[]{"BATTERY", "NO_CHARGING"} : null;
            default -> null;
        };
    }

    IMServiceRequest buildTicketRequest(LivelihoodTestAlert entry, String assetId, String issueSubType,
                                        RequestInfo requestInfo) {
        String ruleFiredAt = Instant.now().toString();

        Map<String, Object> additionalDetail = new LinkedHashMap<>();
        additionalDetail.put("rmsAlertType", String.valueOf(entry.getAlertType()));
        additionalDetail.put("rmsAlertSubType", String.valueOf(entry.getAlertSubType()));
        additionalDetail.put("rmsRuleFiredAt", ruleFiredAt);
        if (StringUtils.hasText(entry.getLastSyncTime())) {
            additionalDetail.put("rmsLastSyncTime", entry.getLastSyncTime());
        }
        if (StringUtils.hasText(entry.getDeviceId())) {
            additionalDetail.put("rmsDeviceId", entry.getDeviceId());
        }

        StringBuilder comments = new StringBuilder("Auto-generated from RMS\nRule Fired At: ").append(ruleFiredAt);
        if (StringUtils.hasText(entry.getLastSyncTime())) {
            comments.append("\nLast Sync Time: ").append(entry.getLastSyncTime());
        }

        IMServiceRequest.Incident incident = IMServiceRequest.Incident.builder()
                .tenantId(config.getLivelihoodTenantId())
                .facilityId(entry.getFacilityId().trim())
                .assetId(assetId)
                .incidentType(config.getLivelihoodIssueTypeCode())
                .incidentSubType(issueSubType)
                .entryChannel(ENTRY_CHANNEL_RMS)
                .comments(comments.toString())
                .additionalDetail(additionalDetail)
                // Without a mobile number im-services raises the ticket for the facility's end user;
                // with one, it also checks the number belongs to that end user.
                .reporter(IMServiceRequest.User.builder()
                        .mobileNumber(StringUtils.hasText(entry.getMobileNumber()) ? entry.getMobileNumber().trim() : null)
                        .tenantId(config.getLivelihoodTenantId())
                        .build())
                .build();

        // No action: im-services sets AUTO_ASSIGN for the SYSTEM_USER and assigns the asset's vendor.
        IMServiceRequest.Workflow workflow = IMServiceRequest.Workflow.builder()
                .comments(comments.toString())
                .build();

        return IMServiceRequest.builder()
                .requestInfo(requestInfo)
                .incident(incident)
                .workflow(workflow)
                .build();
    }

    private String createTicket(IMServiceRequest request) {
        String url = config.getImServiceBaseUrl() + config.getImServiceCreateEndpoint();
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        // Read as a map: only the incident id is needed, and the livelihood response carries more
        // (e.g. processHistory) than IMServiceResponse models.
        ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                url, HttpMethod.POST, new HttpEntity<>(request, headers),
                new ParameterizedTypeReference<Map<String, Object>>() {});

        Map<String, Object> body = response.getBody();
        Object wrappers = body != null ? body.get("IncidentWrappers") : null;
        if (wrappers instanceof List<?> list && !list.isEmpty() && list.get(0) instanceof Map<?, ?> wrapper
                && wrapper.get("incident") instanceof Map<?, ?> incident && incident.get("incidentId") != null) {
            return String.valueOf(incident.get("incidentId"));
        }
        throw new IllegalStateException("im-services response has no incident id");
    }

    /** The facility's unit (an asset with a parent) of the given type, e.g. its BATTERY. */
    private String findSubAssetId(RequestInfo requestInfo, String facilityId, String subAssetType) {
        Map<String, Object> criteria = new LinkedHashMap<>();
        criteria.put("tenantId", config.getLivelihoodTenantId());
        criteria.put("facilityID", facilityId);
        criteria.put("assetType", List.of(subAssetType));
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("RequestInfo", requestInfo);
        body.put("criteria", criteria);

        String url = config.getAssetRegistryHost() + config.getAssetRegistrySearchPath() + "?limit=50&offset=0";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        // asset-registry search returns a bare JSON array of assets.
        ResponseEntity<List<Map<String, Object>>> response = restTemplate.exchange(
                url, HttpMethod.POST, new HttpEntity<>(body, headers),
                new ParameterizedTypeReference<List<Map<String, Object>>>() {});
        List<Map<String, Object>> assets = response.getBody();
        if (assets == null) {
            return null;
        }
        for (Map<String, Object> asset : assets) {
            Object parentId = asset.get("parentId");
            Object type = asset.get("assetTypeID");
            if (parentId != null && StringUtils.hasText(parentId.toString())
                    && type != null && subAssetType.equalsIgnoreCase(type.toString().trim())) {
                return String.valueOf(asset.get("assetId"));
            }
        }
        return null;
    }

    private List<LivelihoodTestAlert> loadEntries() {
        Resource resource = resourceLoader.getResource(config.getLivelihoodTestFlowFile());
        try (InputStream in = resource.getInputStream()) {
            List<LivelihoodTestAlert> entries = objectMapper.readValue(in, new TypeReference<List<LivelihoodTestAlert>>() {});
            return entries != null ? entries : List.of();
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read livelihood RMS test file " + config.getLivelihoodTestFlowFile(), e);
        }
    }

    /**
     * RequestInfo of the livelihood SYSTEM_USER account, looked up in egov-user by user name and tenant
     * (rms.livelihood.system.user.username / rms.livelihood.tenant.id).
     */
    @SuppressWarnings("unchecked")
    RequestInfo systemRequestInfo() {
        String tenantId = config.getLivelihoodTenantId();
        String userName = config.getLivelihoodSystemUserName();

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("RequestInfo", RequestInfo.builder().apiId("Rainmaker").ver("1.0")
                .ts(System.currentTimeMillis()).msgId("rms-livelihood-test-flow").build());
        body.put("tenantId", tenantId);
        body.put("userName", userName);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<Map> response = restTemplate.exchange(config.getUserHost() + config.getUserSearchEndpoint(),
                HttpMethod.POST, new HttpEntity<>(body, headers), Map.class);

        Object users = response.getBody() != null ? response.getBody().get("user") : null;
        if (!(users instanceof List<?> list) || list.isEmpty() || !(list.get(0) instanceof Map<?, ?> found)) {
            throw new IllegalStateException("System user " + userName + " not found on tenant " + tenantId);
        }

        List<Role> roles = new ArrayList<>();
        if (found.get("roles") instanceof List<?> foundRoles) {
            for (Object r : foundRoles) {
                if (r instanceof Map<?, ?> role && role.get("code") != null) {
                    roles.add(Role.builder()
                            .code(String.valueOf(role.get("code")))
                            .name(role.get("name") != null ? String.valueOf(role.get("name")) : null)
                            .tenantId(role.get("tenantId") != null ? String.valueOf(role.get("tenantId")) : tenantId)
                            .build());
                }
            }
        }
        // im-services raises RMS tickets only for a SYSTEM_USER caller.
        if (roles.stream().noneMatch(role -> "SYSTEM_USER".equalsIgnoreCase(role.getCode()))) {
            throw new IllegalStateException("User " + userName + " does not have the SYSTEM_USER role on " + tenantId);
        }

        User user = User.builder()
                .id(found.get("id") instanceof Number id ? id.longValue() : null)
                .uuid((String) found.get("uuid"))
                .userName((String) found.get("userName"))
                .name((String) found.get("name"))
                .mobileNumber((String) found.get("mobileNumber"))
                .type((String) found.get("type"))
                .tenantId((String) found.get("tenantId"))
                .roles(roles)
                .build();
        log.info("LIVELIHOOD_RMS_TEST_FLOW system user uuid={} userName={} roles={}",
                user.getUuid(), user.getUserName(), roles.stream().map(Role::getCode).toList());

        return RequestInfo.builder()
                .apiId("Rainmaker")
                .ver("1.0")
                .ts(System.currentTimeMillis())
                .msgId("rms-livelihood-test-flow")
                .authToken(config.getLivelihoodSystemUserAuthToken())
                .userInfo(user)
                .build();
    }
}
