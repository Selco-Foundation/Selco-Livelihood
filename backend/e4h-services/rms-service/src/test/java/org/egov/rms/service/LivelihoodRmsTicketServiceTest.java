package org.egov.rms.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.IMServiceRequest;
import org.egov.rms.model.LivelihoodTicketResult;
import org.egov.rms.model.RmsFinding;
import org.egov.rms.repository.RmsAlertRepository;
import org.egov.rms.repository.RmsTicketRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

public class LivelihoodRmsTicketServiceTest {

    private static final String IM = "http://im";

    private RMSConfiguration config;
    private RestTemplate restTemplate;
    private TicketPauseService pauseService;
    private RmsTicketRepository ticketRepository;
    private RmsAlertRepository alertRepository;
    private LivelihoodRmsTicketService service;

    private final RmsFinding finding = RmsFinding.builder().centerId("DEV-1").subAssetType("BATTERY")
            .issueSubType("NO_CHARGING").lastSyncTime("2026-12-07T10:00:00+05:30")
            .triggerValues(Map.of("elmeasureFlag", "deepDischarge")).build();

    @BeforeEach
    public void setUp() {
        config = new RMSConfiguration();
        config.setLivelihoodTenantId("livelihood");
        config.setLivelihoodIssueTypeCode("SolarNotWorking");
        config.setImServiceBaseUrl(IM);
        config.setImServiceCreateEndpoint("/im-services/v2/request/_create");
        config.setImServiceSearchEndpoint("/im-services/v2/request/_search");
        config.setUserHost("http://user");
        config.setUserSearchEndpoint("/user/_search");
        config.setLivelihoodSystemUserName("rms_user");
        config.setLivelihoodDedupEnabled(true);
        restTemplate = mock(RestTemplate.class);
        pauseService = mock(TicketPauseService.class);
        ticketRepository = mock(RmsTicketRepository.class);
        alertRepository = mock(RmsAlertRepository.class);
        service = new LivelihoodRmsTicketService(config, restTemplate, new ObjectMapper(), pauseService, ticketRepository,
                alertRepository);
        when(ticketRepository.findOpenTicketIds(anyString())).thenReturn(List.of());
    }

    @Test
    public void raisesTheTicketOnTheSubAssetAndRecordsTheRule() {
        stubCreate("KA-0300");

        LivelihoodTicketResult result = service.raise(finding, "FAC-1", "AST-BAT-1", null, new RequestInfo(), new HashSet<>());

        assertEquals("KA-0300", result.getTicketId());
        RmsAlertRepository.RmsAlertRecord alert = recordedAlert();
        assertEquals("TICKET_CREATED", alert.getOutcome());
        assertEquals("KA-0300", alert.getTicketId());
        assertEquals("DEV-1", alert.getCenterId());
        ArgumentCaptor<RmsTicketRepository.RmsTicketRecord> record = ArgumentCaptor.forClass(RmsTicketRepository.RmsTicketRecord.class);
        verify(ticketRepository).insert(record.capture());
        assertEquals("FAC-1", record.getValue().getFacilityId());
        assertEquals("NO_CHARGING", record.getValue().getIssueSubType());
        assertTrue(record.getValue().getTriggerValues().contains("deepDischarge"));
    }

    @Test
    public void noTicketWhileThePocHasPausedTheEndUser() {
        when(pauseService.isFacilityPaused(eq("FAC-1"), any())).thenReturn(true);

        LivelihoodTicketResult result = service.raise(finding, "FAC-1", "AST-BAT-1", null, new RequestInfo(), new HashSet<>());

        assertTrue(result.isSkipped());
        verifyNoInteractions(restTemplate);
        assertEquals("SKIPPED_PAUSED", recordedAlert().getOutcome());
    }

    @Test
    public void noSecondRmsTicketWhileOneIsOpen() {
        when(ticketRepository.findOpenTicketIds("FAC-1")).thenReturn(List.of("KA-0200"));
        stubStatus("KA-0200", "PENDING_FOR_RESOLUTION");

        LivelihoodTicketResult result = service.raise(finding, "FAC-1", "AST-BAT-1", null, new RequestInfo(), new HashSet<>());

        assertTrue(result.isSkipped());
        assertTrue(result.getError().contains("KA-0200"));
        verify(ticketRepository, never()).insert(any());
        RmsAlertRepository.RmsAlertRecord alert = recordedAlert();
        assertEquals("SKIPPED_OPEN_TICKET", alert.getOutcome());
        assertTrue(alert.getDetail().contains("KA-0200"));
        assertTrue(alert.getTriggerValues().contains("deepDischarge"));
    }

    @Test
    public void aResolvedRmsTicketFreesTheEndUserForANewOne() {
        when(ticketRepository.findOpenTicketIds("FAC-1")).thenReturn(List.of("KA-0200"));
        stubStatus("KA-0200", "RESOLVED");
        stubCreate("KA-0301");

        LivelihoodTicketResult result = service.raise(finding, "FAC-1", "AST-BAT-1", null, new RequestInfo(), new HashSet<>());

        verify(ticketRepository).markClosed("KA-0200");
        assertEquals("KA-0301", result.getTicketId());
    }

    @Test
    public void onlyOneRmsTicketPerEndUserInARun() {
        Set<String> raised = new HashSet<>(Set.of("FAC-1"));

        LivelihoodTicketResult result = service.raise(finding, "FAC-1", "AST-BAT-1", null, new RequestInfo(), raised);

        assertTrue(result.isSkipped());
        verifyNoInteractions(restTemplate);
    }

    @Test
    public void withTheDuplicateCheckOffAnOpenRmsTicketDoesNotBlock() {
        config.setLivelihoodDedupEnabled(false);
        stubCreate("KA-0304");

        LivelihoodTicketResult result = service.raise(finding, "FAC-1", "AST-BAT-1", null, new RequestInfo(),
                new HashSet<>(Set.of("FAC-1")));

        assertEquals("KA-0304", result.getTicketId());
        verify(ticketRepository, never()).findOpenTicketIds(anyString());
    }

    @Test
    public void ticketCarriesTheRmsCommentAndAShortAdditionalDetail() {
        IMServiceRequest request = service.buildTicketRequest(finding, "FAC-1", "AST-BAT-1", null,
                Instant.parse("2026-12-08T00:30:00Z"), new RequestInfo());

        IMServiceRequest.Incident incident = request.getIncident();
        assertEquals("SolarNotWorking", incident.getIncidentType());
        assertEquals("NO_CHARGING", incident.getIncidentSubType());
        assertEquals("RMS", incident.getEntryChannel());
        assertEquals("AST-BAT-1", incident.getAssetId());
        assertEquals("Auto-generated from RMS\nRule Fired At: 2026-12-08T00:30:00Z\nLast Sync Time: 2026-12-07T10:00:00+05:30",
                incident.getComments());
        assertTrue(incident.getAdditionalDetail().toString().length() < 600, "im-services limit");
        assertNull(incident.getReporter().getMobileNumber());
        assertNull(request.getWorkflow().getAction(), "im-services picks AUTO_ASSIGN for the system user");
    }

    @Test
    public void resolvedAndClosedStatusesEndAnRmsTicket() {
        assertTrue(LivelihoodRmsTicketService.isClosed("RESOLVED"));
        assertTrue(LivelihoodRmsTicketService.isClosed("CLOSED_AFTER_RESOLUTION"));
        assertTrue(LivelihoodRmsTicketService.isClosed("CLOSED_AFTER_DECLINE"));
        assertFalse(LivelihoodRmsTicketService.isClosed("PENDING_FOR_RESOLUTION"));
        assertFalse(LivelihoodRmsTicketService.isClosed("OUT_OF_SCOPE_PENDING_POC"));
        assertFalse(LivelihoodRmsTicketService.isClosed("OUT_OF_WARRANTY_PENDING_VENDOR"));
    }

    @Test
    public void systemUserMustHaveTheSystemUserRole() {
        stubSystemUser("EMPLOYEE");
        assertThrows(IllegalStateException.class, () -> service.systemRequestInfo());

        stubSystemUser("SYSTEM_USER");
        assertEquals("rms-uuid", service.systemRequestInfo().getUserInfo().getUuid());
    }

    @Test
    public void aFailedTicketIsStillRecordedAsAnAlert() {
        stubCreate("KA-0302");
        when(restTemplate.exchange(eq(IM + "/im-services/v2/request/_create"), eq(HttpMethod.POST), any(HttpEntity.class),
                any(ParameterizedTypeReference.class))).thenThrow(new IllegalStateException("im-services down"));

        LivelihoodTicketResult result = service.raise(finding, "FAC-1", "AST-BAT-1", null, new RequestInfo(), new HashSet<>());

        assertNull(result.getTicketId());
        assertEquals("FAILED", recordedAlert().getOutcome());
    }

    @Test
    public void aFailedAlertSaveDoesNotStopTheTicket() {
        stubCreate("KA-0303");
        org.mockito.Mockito.doThrow(new RuntimeException("db down")).when(alertRepository).insert(any());

        assertEquals("KA-0303", service.raise(finding, "FAC-1", "AST-BAT-1", null, new RequestInfo(), new HashSet<>())
                .getTicketId());
    }

    private RmsAlertRepository.RmsAlertRecord recordedAlert() {
        ArgumentCaptor<RmsAlertRepository.RmsAlertRecord> captor = ArgumentCaptor.forClass(RmsAlertRepository.RmsAlertRecord.class);
        verify(alertRepository).insert(captor.capture());
        return captor.getValue();
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private void stubCreate(String ticketId) {
        when(restTemplate.exchange(eq(IM + "/im-services/v2/request/_create"), eq(HttpMethod.POST), any(HttpEntity.class),
                any(ParameterizedTypeReference.class))).thenReturn((ResponseEntity) ResponseEntity.ok(
                Map.of("IncidentWrappers", List.of(Map.of("incident", Map.of("incidentId", ticketId))))));
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private void stubStatus(String ticketId, String status) {
        when(restTemplate.exchange(argThat((String url) -> url != null && url.contains("_search") && url.contains(ticketId)),
                eq(HttpMethod.POST), any(HttpEntity.class), any(ParameterizedTypeReference.class)))
                .thenReturn((ResponseEntity) ResponseEntity.ok(Map.of("IncidentWrappers",
                        List.of(Map.of("incident", Map.of("incidentId", ticketId, "applicationStatus", status))))));
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private void stubSystemUser(String roleCode) {
        Map<String, Object> user = Map.of("id", 101, "uuid", "rms-uuid", "userName", "rms_user", "type", "SYSTEM",
                "tenantId", "livelihood", "roles", List.of(Map.of("code", roleCode, "tenantId", "livelihood")));
        when(restTemplate.exchange(eq("http://user/user/_search"), eq(HttpMethod.POST), any(HttpEntity.class), eq(Map.class)))
                .thenReturn((ResponseEntity) ResponseEntity.ok(Map.of("user", List.of(user))));
    }
}
