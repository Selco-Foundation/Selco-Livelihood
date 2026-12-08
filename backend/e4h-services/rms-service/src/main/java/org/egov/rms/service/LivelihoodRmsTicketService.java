package org.egov.rms.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.IMServiceRequest;
import org.egov.rms.model.LivelihoodTicketResult;
import org.egov.rms.model.RmsAlertOutcome;
import org.egov.rms.model.RmsFinding;
import org.egov.rms.repository.RmsAlertRepository;
import org.egov.rms.repository.RmsTicketRepository;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Raises one RMS ticket in im-services for a rule met by an end user's device (PRD / story #278):
 * <ol>
 *   <li>no ticket while the Program PoC has paused RMS auto-generation for the end user (SPL-04);</li>
 *   <li>when the duplicate check is on (rms.livelihood.dedup.enabled), no ticket while the end user already has an
 *       open RMS ticket, and one per end user per run (SPL-02); an open non-RMS solar ticket never blocks (SPL-01);</li>
 *   <li>a Solar System ticket on the matching sub-asset (PANEL / INVERTER / BATTERY) with the rule's issue sub
 *       type; im-services tags it RMS, assigns the vendor and sends the SMS;</li>
 *   <li>the rule, its triggering values and the evaluation time are recorded (audit), and every rule met is
 *       saved with its outcome, ticket or not (rms_livelihood_alert).</li>
 * </ol>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LivelihoodRmsTicketService {

    static final String ENTRY_CHANNEL_RMS = "RMS";

    private final RMSConfiguration config;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final TicketPauseService ticketPauseService;
    private final RmsTicketRepository ticketRepository;
    private final RmsAlertRepository alertRepository;

    /**
     * @param facilityId      the end user site the device belongs to
     * @param assetId         the sub-asset to raise on; looked up from the facility when null
     * @param mobileNumber    the end user's mobile, checked by im-services when given
     * @param raisedThisRun   end users that got an RMS ticket earlier in this run (one per end user)
     */
    public LivelihoodTicketResult raise(RmsFinding finding, String facilityId, String assetId, String mobileNumber,
                                        RequestInfo requestInfo, Set<String> raisedThisRun) {
        Instant evaluatedAt = Instant.now();
        LivelihoodTicketResult result = raiseTicket(finding, facilityId, assetId, mobileNumber, evaluatedAt,
                requestInfo, raisedThisRun);
        recordAlert(finding, result, evaluatedAt);
        return result;
    }

    private LivelihoodTicketResult raiseTicket(RmsFinding finding, String facilityId, String assetId,
                                               String mobileNumber, Instant evaluatedAt, RequestInfo requestInfo,
                                               Set<String> raisedThisRun) {
        LivelihoodTicketResult.LivelihoodTicketResultBuilder result = LivelihoodTicketResult.builder()
                .centerId(finding.getCenterId())
                .facilityId(facilityId)
                .assetId(assetId)
                .subAssetType(finding.getSubAssetType())
                .issueSubType(finding.getIssueSubType());

        if (ticketPauseService.isFacilityPaused(facilityId, Instant.now())) {
            log.info("RMS_TICKET_SKIPPED_PAUSED facilityId={} subType={}", facilityId, finding.getIssueSubType());
            return result.skipped(true).outcome(RmsAlertOutcome.SKIPPED_PAUSED)
                    .error("RMS auto-generation is disabled for this end user").build();
        }
        boolean dedup = Boolean.TRUE.equals(config.getLivelihoodDedupEnabled());
        if (dedup && raisedThisRun.contains(facilityId)) {
            return result.skipped(true).outcome(RmsAlertOutcome.SKIPPED_RAISED_THIS_RUN)
                    .error("An RMS ticket was raised for this end user in this run").build();
        }

        try {
            String openTicket = dedup ? findOpenRmsTicket(facilityId, requestInfo) : null;
            if (openTicket != null) {
                log.info("RMS_TICKET_SKIPPED_OPEN facilityId={} openTicket={} subType={}",
                        facilityId, openTicket, finding.getIssueSubType());
                return result.skipped(true).outcome(RmsAlertOutcome.SKIPPED_OPEN_TICKET)
                        .error("RMS ticket " + openTicket + " is still open for this end user").build();
            }

            String subAssetId = StringUtils.hasText(assetId)
                    ? assetId.trim() : findSubAssetId(requestInfo, facilityId, finding.getSubAssetType());
            if (subAssetId == null) {
                return result.outcome(RmsAlertOutcome.NO_SUB_ASSET)
                        .error("No " + finding.getSubAssetType() + " sub-asset found for end user site " + facilityId)
                        .build();
            }
            result.assetId(subAssetId);

            String ticketId = createTicket(buildTicketRequest(finding, facilityId, subAssetId, mobileNumber,
                    evaluatedAt, requestInfo));
            raisedThisRun.add(facilityId);
            record(finding, facilityId, subAssetId, evaluatedAt, ticketId);
            log.info("RMS_TICKET_CREATED ticketId={} facilityId={} assetId={} subType={}",
                    ticketId, facilityId, subAssetId, finding.getIssueSubType());
            return result.ticketId(ticketId).outcome(RmsAlertOutcome.TICKET_CREATED).build();
        } catch (HttpStatusCodeException e) {
            log.error("RMS_TICKET_FAILED facilityId={} subType={} status={} body={}",
                    facilityId, finding.getIssueSubType(), e.getStatusCode(), e.getResponseBodyAsString());
            return result.outcome(RmsAlertOutcome.FAILED).error(e.getStatusCode() + " " + e.getResponseBodyAsString())
                    .build();
        } catch (Exception e) {
            log.error("RMS_TICKET_FAILED facilityId={} subType={}", facilityId, finding.getIssueSubType(), e);
            return result.outcome(RmsAlertOutcome.FAILED).error(e.getMessage()).build();
        }
    }

    /**
     * The end user's RMS ticket that is still open, or null. Tickets im-services reports closed are marked closed
     * so they aren't checked again; a ticket whose status can't be read counts as open, to never raise a duplicate.
     */
    String findOpenRmsTicket(String facilityId, RequestInfo requestInfo) {
        for (String ticketId : ticketRepository.findOpenTicketIds(facilityId)) {
            String status;
            try {
                status = fetchTicketStatus(ticketId, requestInfo);
            } catch (Exception e) {
                log.warn("Could not read status of RMS ticket {}; treating it as open", ticketId, e);
                return ticketId;
            }
            if (isClosed(status)) {
                ticketRepository.markClosed(ticketId);
            } else {
                return ticketId;
            }
        }
        return null;
    }

    /**
     * An RMS ticket no longer blocks a new one once the vendor has resolved it (RESOLVED) or it is closed
     * (CLOSED_AFTER_RESOLUTION / CLOSED_AFTER_DECLINE).
     */
    public static boolean isClosed(String applicationStatus) {
        return applicationStatus != null
                && (applicationStatus.equals("RESOLVED") || applicationStatus.startsWith("CLOSED"));
    }

    @SuppressWarnings("unchecked")
    private String fetchTicketStatus(String ticketId, RequestInfo requestInfo) {
        String url = UriComponentsBuilder.fromHttpUrl(config.getImServiceBaseUrl() + config.getImServiceSearchEndpoint())
                .queryParam("tenantId", config.getLivelihoodTenantId())
                .queryParam("incidentId", ticketId)
                .toUriString();
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<Map<String, Object>> response = restTemplate.exchange(url, HttpMethod.POST,
                new HttpEntity<>(Map.of("RequestInfo", requestInfo), headers),
                new ParameterizedTypeReference<Map<String, Object>>() {});
        Object wrappers = response.getBody() != null ? response.getBody().get("IncidentWrappers") : null;
        if (wrappers instanceof List<?> list && !list.isEmpty() && list.get(0) instanceof Map<?, ?> wrapper
                && wrapper.get("incident") instanceof Map<?, ?> incident) {
            Object status = incident.get("applicationStatus");
            return status != null ? status.toString() : null;
        }
        throw new IllegalStateException("Ticket " + ticketId + " not found in im-services");
    }

    IMServiceRequest buildTicketRequest(RmsFinding finding, String facilityId, String assetId, String mobileNumber,
                                        Instant ruleFiredAt, RequestInfo requestInfo) {
        // Kept short: im-services limits additionalDetail to 600 characters. The full readings go to the audit table.
        Map<String, Object> additionalDetail = new LinkedHashMap<>();
        additionalDetail.put("rmsRule", finding.getSubAssetType() + "/" + finding.getIssueSubType());
        additionalDetail.put("rmsRuleFiredAt", ruleFiredAt.toString());
        if (StringUtils.hasText(finding.getLastSyncTime())) {
            additionalDetail.put("rmsLastSyncTime", finding.getLastSyncTime());
        }
        if (StringUtils.hasText(finding.getCenterId())) {
            additionalDetail.put("rmsDeviceId", finding.getCenterId());
        }

        StringBuilder comments = new StringBuilder("Auto-generated from RMS\nRule Fired At: ").append(ruleFiredAt);
        if (StringUtils.hasText(finding.getLastSyncTime())) {
            comments.append("\nLast Sync Time: ").append(finding.getLastSyncTime());
        }

        IMServiceRequest.Incident incident = IMServiceRequest.Incident.builder()
                .tenantId(config.getLivelihoodTenantId())
                .facilityId(facilityId)
                .assetId(assetId)
                .incidentType(config.getLivelihoodIssueTypeCode())
                .incidentSubType(finding.getIssueSubType())
                .entryChannel(ENTRY_CHANNEL_RMS)
                .comments(comments.toString())
                .additionalDetail(additionalDetail)
                // Without a mobile number im-services raises the ticket for the facility's end user;
                // with one, it also checks the number belongs to that end user.
                .reporter(IMServiceRequest.User.builder()
                        .mobileNumber(StringUtils.hasText(mobileNumber) ? mobileNumber.trim() : null)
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

    /**
     * Saves the rule met and what came of it (rms_livelihood_alert), whether or not a ticket was raised. A failed
     * save is logged and never stops the run.
     */
    public void recordAlert(RmsFinding finding, LivelihoodTicketResult result, Instant evaluatedAt) {
        try {
            alertRepository.insert(RmsAlertRepository.RmsAlertRecord.builder()
                    .tenantId(config.getLivelihoodTenantId())
                    .centerId(finding.getCenterId())
                    .facilityId(result.getFacilityId())
                    .assetId(result.getAssetId())
                    .subAssetType(finding.getSubAssetType())
                    .issueSubType(finding.getIssueSubType())
                    .triggerValues(finding.getTriggerValues() != null
                            ? objectMapper.writeValueAsString(finding.getTriggerValues()) : null)
                    .lastSyncTime(finding.getLastSyncTime())
                    .evaluatedAt(evaluatedAt)
                    .outcome(result.getOutcome() != null ? result.getOutcome().name() : RmsAlertOutcome.FAILED.name())
                    .ticketId(result.getTicketId())
                    .detail(result.getError())
                    .build());
        } catch (Exception e) {
            log.error("RMS_ALERT_RECORD_FAILED centerId={} rule={}/{}", finding.getCenterId(),
                    finding.getSubAssetType(), finding.getIssueSubType(), e);
        }
    }

    private void record(RmsFinding finding, String facilityId, String assetId, Instant evaluatedAt, String ticketId) {
        try {
            ticketRepository.insert(RmsTicketRepository.RmsTicketRecord.builder()
                    .tenantId(config.getLivelihoodTenantId())
                    .facilityId(facilityId)
                    .centerId(finding.getCenterId())
                    .assetId(assetId)
                    .subAssetType(finding.getSubAssetType())
                    .issueSubType(finding.getIssueSubType())
                    .triggerValues(finding.getTriggerValues() != null
                            ? objectMapper.writeValueAsString(finding.getTriggerValues()) : null)
                    .lastSyncTime(finding.getLastSyncTime())
                    .evaluatedAt(evaluatedAt)
                    .ticketId(ticketId)
                    .build());
        } catch (Exception e) {
            // The ticket exists; losing its audit row must not fail the run, but it does weaken SPL-02.
            log.error("RMS_TICKET_AUDIT_FAILED ticketId={} facilityId={}", ticketId, facilityId, e);
        }
    }

    private String createTicket(IMServiceRequest request) {
        String url = config.getImServiceBaseUrl() + config.getImServiceCreateEndpoint();
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        // Read as a map: only the incident id is needed from the livelihood response.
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

    /**
     * RequestInfo of the livelihood SYSTEM_USER account, looked up in egov-user by user name and tenant
     * (rms.livelihood.system.user.username / rms.livelihood.tenant.id).
     */
    @SuppressWarnings("unchecked")
    public RequestInfo systemRequestInfo() {
        String tenantId = config.getLivelihoodTenantId();
        String userName = config.getLivelihoodSystemUserName();

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("RequestInfo", RequestInfo.builder().apiId("Rainmaker").ver("1.0")
                .ts(System.currentTimeMillis()).msgId("rms-livelihood").build());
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
        log.info("RMS system user uuid={} userName={} roles={}",
                user.getUuid(), user.getUserName(), roles.stream().map(Role::getCode).toList());

        return RequestInfo.builder()
                .apiId("Rainmaker")
                .ver("1.0")
                .ts(System.currentTimeMillis())
                .msgId("rms-livelihood")
                .authToken(config.getLivelihoodSystemUserAuthToken())
                .userInfo(user)
                .build();
    }
}
