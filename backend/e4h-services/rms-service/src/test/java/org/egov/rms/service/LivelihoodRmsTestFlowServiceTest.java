package org.egov.rms.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.Alert;
import org.egov.rms.model.LivelihoodTestAlert;
import org.egov.rms.model.LivelihoodTicketResult;
import org.egov.rms.model.RmsFinding;
import org.egov.rms.repository.CenterIdMappingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.core.io.DefaultResourceLoader;

import java.util.HashSet;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

public class LivelihoodRmsTestFlowServiceTest {

    private RMSConfiguration config;
    private CenterIdMappingRepository mappingRepository;
    private LivelihoodRmsTicketService ticketService;
    private LivelihoodRmsTestFlowService service;

    @BeforeEach
    public void setUp() {
        config = new RMSConfiguration();
        config.setLivelihoodTestFlowFile("classpath:livelihood-rms-test-alerts.json");
        mappingRepository = mock(CenterIdMappingRepository.class);
        ticketService = mock(LivelihoodRmsTicketService.class);
        service = new LivelihoodRmsTestFlowService(config, new ObjectMapper(), new DefaultResourceLoader(),
                mappingRepository, ticketService);
        when(ticketService.raise(any(), anyString(), any(), any(), any(), any()))
                .thenReturn(LivelihoodTicketResult.builder().ticketId("KA-1").build());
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

        LivelihoodTicketResult result = service.process(LivelihoodTestAlert.builder().facilityId("FAC-1")
                .alertType(Alert.AlertType.GRID).alertSubType(Alert.AlertSubType.VOLTAGE_VARIATION_HIGH)
                .build(), new RequestInfo(), new HashSet<>());

        assertNotNull(result.getError());
        verifyNoInteractions(ticketService);
    }

    @Test
    public void raisesTheEntryThroughTheTicketService() {
        LivelihoodTestAlert entry = LivelihoodTestAlert.builder().facilityId(" FAC-1 ").assetId("AST-BAT-1")
                .mobileNumber("9845123670").deviceId("DEV-1").lastSyncTime("2026-12-01T10:15:00Z")
                .alertType(Alert.AlertType.BATTERY).alertSubType(Alert.AlertSubType.DEEP_DISCHARGING).build();

        service.process(entry, new RequestInfo(), new HashSet<>());

        ArgumentCaptor<RmsFinding> finding = ArgumentCaptor.forClass(RmsFinding.class);
        verify(ticketService).raise(finding.capture(), eq("FAC-1"), eq("AST-BAT-1"), eq("9845123670"), any(), any());
        assertEquals("BATTERY", finding.getValue().getSubAssetType());
        assertEquals("NO_CHARGING", finding.getValue().getIssueSubType());
        assertEquals("DEV-1", finding.getValue().getCenterId());
        assertEquals("2026-12-01T10:15:00Z", finding.getValue().getLastSyncTime());
    }

    @Test
    public void takesTheFacilityADeviceWasMatchedToWhenNoneIsGiven() {
        when(mappingRepository.findFacilityIdByCenterId("DEV-1")).thenReturn(Optional.of("FAC-1"));

        service.process(LivelihoodTestAlert.builder().deviceId("DEV-1")
                .alertType(Alert.AlertType.PANEL).alertSubType(Alert.AlertSubType.LOW_GENERATION)
                .build(), new RequestInfo(), new HashSet<>());

        verify(ticketService).raise(any(), eq("FAC-1"), isNull(), isNull(), any(), any());
    }

    @Test
    public void anEntryWithNoEndUserSiteIsReported() {
        when(mappingRepository.findFacilityIdByCenterId("DEV-9")).thenReturn(Optional.empty());

        LivelihoodTicketResult result = service.process(LivelihoodTestAlert.builder().deviceId("DEV-9")
                .alertType(Alert.AlertType.PANEL).alertSubType(Alert.AlertSubType.LOW_GENERATION)
                .build(), new RequestInfo(), new HashSet<>());

        assertNotNull(result.getError());
        verifyNoInteractions(ticketService);
    }

    @Test
    public void bundledTestFileHasOneEntryPerRule() {
        when(ticketService.systemRequestInfo()).thenReturn(new RequestInfo());

        List<LivelihoodTicketResult> results = service.run();

        assertEquals(4, results.size());
        ArgumentCaptor<RmsFinding> findings = ArgumentCaptor.forClass(RmsFinding.class);
        verify(ticketService, times(4)).raise(findings.capture(), anyString(), any(), any(), any(), any());
        assertEquals(List.of("LOW_GENERATION", "SHUTDOWN", "DISCONNECTED", "NO_CHARGING"),
                findings.getAllValues().stream().map(RmsFinding::getIssueSubType).toList());
    }
}
