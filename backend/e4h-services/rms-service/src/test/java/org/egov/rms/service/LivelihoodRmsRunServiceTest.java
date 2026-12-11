package org.egov.rms.service;

import org.egov.common.contract.request.RequestInfo;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.LivelihoodRmsRunResult;
import org.egov.rms.model.LivelihoodTicketResult;
import org.egov.rms.model.RmsAlertOutcome;
import org.egov.rms.model.RmsFinding;
import org.egov.rms.repository.CenterIdMappingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

public class LivelihoodRmsRunServiceTest {

    private ElmeasureClient elmeasure;
    private LivelihoodRuleEngine engine;
    private CenterIdMappingRepository mappingRepository;
    private LivelihoodRmsTicketService ticketService;
    private LivelihoodRmsRunService service;

    @BeforeEach
    public void setUp() {
        RMSConfiguration config = new RMSConfiguration();
        config.setLivelihoodZone("Asia/Kolkata");
        elmeasure = mock(ElmeasureClient.class);
        engine = mock(LivelihoodRuleEngine.class);
        mappingRepository = mock(CenterIdMappingRepository.class);
        ticketService = mock(LivelihoodRmsTicketService.class);
        service = new LivelihoodRmsRunService(config, elmeasure, engine, mappingRepository, ticketService);
        when(ticketService.systemRequestInfo()).thenReturn(new RequestInfo());
        when(elmeasure.fetchSolarVsGrid()).thenReturn(List.of());
        when(elmeasure.fetchInactiveDevices()).thenReturn(List.of());
        when(elmeasure.fetchBatteryVoltageZeroToday()).thenReturn(List.of());
        when(elmeasure.fetchBatteryChargeVsDischargeAbnormal()).thenReturn(List.of());
    }

    @Test
    public void raisesForMatchedDevicesAndCountsTheRest() {
        RmsFinding matched = RmsFinding.builder().centerId("DEV-1").subAssetType("PANEL").issueSubType("LOW_GENERATION").build();
        RmsFinding unmatched = RmsFinding.builder().centerId("DEV-2").subAssetType("BATTERY").issueSubType("DISCONNECTED").build();
        when(engine.evaluate(any(), any(), any(), any(), any(), any())).thenReturn(List.of(matched, unmatched));
        when(mappingRepository.findFacilityIdByCenterId("DEV-1")).thenReturn(Optional.of("FAC-1"));
        when(mappingRepository.findFacilityIdByCenterId("DEV-2")).thenReturn(Optional.empty());
        when(ticketService.raise(eq(matched), eq("FAC-1"), any(), any(), any(), any()))
                .thenReturn(LivelihoodTicketResult.builder().ticketId("KA-0400").build());

        LivelihoodRmsRunResult result = service.run();

        assertEquals(2, result.getFindings());
        assertEquals(1, result.getTicketsCreated());
        assertEquals(1, result.getUnmatchedDevices());
        verify(ticketService, never()).raise(eq(unmatched), anyString(), any(), any(), any(), any());
        verify(ticketService).recordAlert(eq(unmatched),
                argThat(alert -> alert.getOutcome() == RmsAlertOutcome.UNMATCHED_DEVICE), any());
    }

    @Test
    public void aFailedElmeasureCallSkipsOnlyItsRule() {
        when(elmeasure.fetchInactiveDevices()).thenThrow(new IllegalStateException("timeout"));
        when(engine.evaluate(any(), any(), any(), any(), any(), any())).thenReturn(List.of());

        LivelihoodRmsRunResult result = service.run();

        assertEquals(1, result.getElmeasureErrors().size());
        verify(engine).evaluate(any(), eq(List.of()), any(), any(), any(), any());
    }
}
