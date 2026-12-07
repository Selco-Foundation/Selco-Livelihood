package org.egov.rms.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.Alert;
import org.egov.rms.model.IMServiceRequest;
import org.egov.rms.model.LivelihoodTestAlert;
import org.egov.rms.model.LivelihoodTicketResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.DefaultResourceLoader;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verifyNoInteractions;

public class LivelihoodRmsTestFlowServiceTest {

    private RMSConfiguration config;
    private RestTemplate restTemplate;
    private TicketPauseService ticketPauseService;
    private LivelihoodRmsTestFlowService service;

    @BeforeEach
    public void setUp() {
        config = new RMSConfiguration();
        config.setLivelihoodTenantId("livelihood");
        config.setLivelihoodIssueTypeCode("SOLAR");
        config.setLivelihoodSystemUserName("RMS_SYSTEM");
        config.setUserHost("http://localhost:0");
        config.setUserSearchEndpoint("/user/_search");
        restTemplate = mock(RestTemplate.class);
        ticketPauseService = mock(TicketPauseService.class);
        service = new LivelihoodRmsTestFlowService(config, restTemplate, new ObjectMapper(), new DefaultResourceLoader(),
                ticketPauseService);
    }

    @Test
    public void skipsEndUserWhosePocPausedRmsAutoGeneration() {
        when(ticketPauseService.isFacilityPaused(eq("FAC-1"), any())).thenReturn(true);

        LivelihoodTicketResult result = service.process(LivelihoodTestAlert.builder()
                .facilityId("FAC-1").assetId("AST-BAT-1")
                .alertType(Alert.AlertType.BATTERY).alertSubType(Alert.AlertSubType.BURNT_DISCONNECTED)
                .build(), new RequestInfo());

        assertTrue(result.isSkipped());
        assertNull(result.getTicketId());
        verifyNoInteractions(restTemplate);
    }

    @Test
    public void mapsTheFourRulesToSubAssetAndIssueSubType() {
        assertArrayEquals(new String[]{"PANEL", "LOW_GENERATION"},
                LivelihoodRmsTestFlowService.subAssetAndIssueSubType(Alert.AlertType.PANEL, Alert.AlertSubType.LOW_GENERATION));
        assertArrayEquals(new String[]{"INVERTER", "SHUTDOWN"},
                LivelihoodRmsTestFlowService.subAssetAndIssueSubType(Alert.AlertType.INVERTER, Alert.AlertSubType.SHUTDOWN));
        assertArrayEquals(new String[]{"BATTERY", "DISCONNECTED"},
                LivelihoodRmsTestFlowService.subAssetAndIssueSubType(Alert.AlertType.BATTERY, Alert.AlertSubType.BURNT_DISCONNECTED));
        assertArrayEquals(new String[]{"BATTERY", "NO_CHARGING"},
                LivelihoodRmsTestFlowService.subAssetAndIssueSubType(Alert.AlertType.BATTERY, Alert.AlertSubType.DEEP_DISCHARGING));
        assertArrayEquals(new String[]{"BATTERY", "NO_CHARGING"},
                LivelihoodRmsTestFlowService.subAssetAndIssueSubType(Alert.AlertType.BATTERY, Alert.AlertSubType.OVERCHARGING));
    }

    @Test
    public void otherAlertsRaiseNoLivelihoodTicket() {
        assertNull(LivelihoodRmsTestFlowService.subAssetAndIssueSubType(Alert.AlertType.INVERTER, Alert.AlertSubType.HIGH_VOLTAGE));
        assertNull(LivelihoodRmsTestFlowService.subAssetAndIssueSubType(Alert.AlertType.GRID, Alert.AlertSubType.VOLTAGE_VARIATION_LOW));
        assertNull(LivelihoodRmsTestFlowService.subAssetAndIssueSubType(Alert.AlertType.PANEL, Alert.AlertSubType.SHUTDOWN));

        LivelihoodTicketResult result = service.process(LivelihoodTestAlert.builder()
                .mobileNumber("9876543210").facilityId("FAC-1")
                .alertType(Alert.AlertType.GRID).alertSubType(Alert.AlertSubType.VOLTAGE_VARIATION_HIGH)
                .build(), new RequestInfo());
        assertNull(result.getTicketId());
        assertNotNull(result.getError());
        verifyNoInteractions(restTemplate);
    }

    @Test
    public void buildsRmsTicketOnSubAssetWithLastSyncTime() {
        LivelihoodTestAlert entry = LivelihoodTestAlert.builder()
                .mobileNumber(" 9876543210 ").facilityId("FAC-1")
                .alertType(Alert.AlertType.BATTERY).alertSubType(Alert.AlertSubType.DEEP_DISCHARGING)
                .lastSyncTime("2026-12-01T10:15:00Z").deviceId("DEV-1")
                .build();

        IMServiceRequest request = service.buildTicketRequest(entry, "AST-BAT-1", "NO_CHARGING", new RequestInfo());

        IMServiceRequest.Incident incident = request.getIncident();
        assertEquals("livelihood", incident.getTenantId());
        assertEquals("FAC-1", incident.getFacilityId());
        assertEquals("AST-BAT-1", incident.getAssetId());
        assertEquals("SOLAR", incident.getIncidentType());
        assertEquals("NO_CHARGING", incident.getIncidentSubType());
        assertEquals("RMS", incident.getEntryChannel());
        assertEquals("9876543210", incident.getReporter().getMobileNumber());
        assertTrue(incident.getComments().contains("Last Sync Time: 2026-12-01T10:15:00Z"));
        assertTrue(incident.getComments().contains("Rule Fired At: "));
        Map<String, Object> details = incident.getAdditionalDetail();
        assertEquals("2026-12-01T10:15:00Z", details.get("rmsLastSyncTime"));
        assertEquals("DEV-1", details.get("rmsDeviceId"));
        assertNotNull(details.get("rmsRuleFiredAt"));
        // im-services picks the create action (AUTO_ASSIGN for the system user).
        assertNull(request.getWorkflow().getAction());
    }

    @Test
    public void mobileNumberIsOptional() {
        LivelihoodTestAlert entry = LivelihoodTestAlert.builder().facilityId("FAC-1")
                .alertType(Alert.AlertType.PANEL).alertSubType(Alert.AlertSubType.LOW_GENERATION).build();

        IMServiceRequest request = service.buildTicketRequest(entry, "AST-PNL-1", "LOW_GENERATION", new RequestInfo());

        assertNotNull(request.getIncident().getReporter());
        assertNull(request.getIncident().getReporter().getMobileNumber());
    }

    @Test
    public void systemRequestInfoUsesTheSearchedUser() {
        stubSystemUser("SYSTEM_USER");

        RequestInfo requestInfo = service.systemRequestInfo();

        assertEquals("rms-uuid", requestInfo.getUserInfo().getUuid());
        assertEquals("RMS_SYSTEM", requestInfo.getUserInfo().getUserName());
        assertEquals("SYSTEM", requestInfo.getUserInfo().getType());
        assertEquals("SYSTEM_USER", requestInfo.getUserInfo().getRoles().get(0).getCode());
    }

    @Test
    public void systemUserWithoutSystemUserRoleIsRejected() {
        stubSystemUser("EMPLOYEE");

        assertThrows(IllegalStateException.class, () -> service.systemRequestInfo());
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private void stubSystemUser(String roleCode) {
        Map<String, Object> user = Map.of(
                "id", 101, "uuid", "rms-uuid", "userName", "RMS_SYSTEM", "name", "RMS System",
                "type", "SYSTEM", "tenantId", "livelihood",
                "roles", List.of(Map.of("code", roleCode, "name", roleCode, "tenantId", "livelihood")));
        when(restTemplate.exchange(eq("http://localhost:0/user/_search"), eq(HttpMethod.POST), any(HttpEntity.class),
                eq(Map.class))).thenReturn((ResponseEntity) ResponseEntity.ok(Map.of("user", List.of(user))));
    }

    @Test
    public void bundledTestFileHasOneEntryPerRule() {
        config.setLivelihoodTestFlowFile("classpath:livelihood-rms-test-alerts.json");
        config.setImServiceBaseUrl("http://localhost:0");
        config.setImServiceCreateEndpoint("/im-services/v2/request/_create");
        config.setAssetRegistryHost("http://localhost:0");
        config.setAssetRegistrySearchPath("/asset-registry/v1/asset/_search");

        stubSystemUser("SYSTEM_USER");

        // Ticket and asset calls return null bodies: every entry fails, but all four are attempted and mapped.
        var results = service.run();

        assertEquals(4, results.size());
        assertEquals("LOW_GENERATION", results.get(0).getIssueSubType());
        assertEquals("SHUTDOWN", results.get(1).getIssueSubType());
        assertEquals("DISCONNECTED", results.get(2).getIssueSubType());
        assertEquals("NO_CHARGING", results.get(3).getIssueSubType());
        assertFalse(results.stream().anyMatch(r -> r.getTicketId() != null));
    }
}
