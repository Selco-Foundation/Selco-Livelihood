package org.egov.rms.service;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.FacilityDetails;
import org.egov.rms.model.FacilityFilter;
import org.egov.rms.model.TicketPauseBulkResponse;
import org.egov.rms.model.TicketPauseExpiryRequest;
import org.egov.rms.model.TicketPauseHistoryItem;
import org.egov.rms.model.TicketPauseManageRequest;
import org.egov.rms.model.TicketPausePayload;
import org.egov.rms.model.TicketPausedFacilityListRequest;
import org.egov.rms.repository.TicketPauseRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

public class TicketPauseServiceTest {

    private static final String KARNATAKA = "INDIA_KARNATAKA";
    private static final String IN_STATE = "ED/2026/0027";
    private static final String OUT_OF_STATE = "ED/2026/0900";

    private TicketPauseRepository repository;
    private PocJurisdictionService jurisdiction;
    private FacilityServiceClient facilities;
    private TicketPauseService service;

    @BeforeEach
    public void setUp() {
        repository = mock(TicketPauseRepository.class);
        jurisdiction = mock(PocJurisdictionService.class);
        facilities = mock(FacilityServiceClient.class);
        RMSConfiguration config = new RMSConfiguration();
        config.setTicketPauseEnabled(true);
        config.setDefaultTenantId("livelihood");
        service = new TicketPauseService(repository, config, mock(TicketPauseAuditEventPublisher.class),
                mock(UserDirectoryService.class), jurisdiction, facilities);

        when(jurisdiction.getStateBoundaryCodes(any())).thenReturn(List.of(KARNATAKA));
        when(facilities.getFacilityById(IN_STATE)).thenReturn(FacilityDetails.builder().facilityId(IN_STATE)
                .facilityName("Priya Venkatesh").boundaryCode("INDIA_KARNATAKA_KOPPAL_GANGAVATHI_ED/2026/0027").build());
        when(facilities.getFacilityById(OUT_OF_STATE)).thenReturn(FacilityDetails.builder().facilityId(OUT_OF_STATE)
                .boundaryCode("INDIA_ODISHA_KHORDHA_X_ED/2026/0900").build());
        when(repository.findActivePauseByFacility(anyString(), any())).thenReturn(Optional.empty());
    }

    @Test
    public void nonPocCannotPause() {
        when(jurisdiction.isPoc(any())).thenReturn(false);

        PauseAccessDeniedException e = assertThrows(PauseAccessDeniedException.class,
                () -> service.managePause(single(pause(IN_STATE))));

        assertEquals(PauseAccessDeniedException.ACCESS_DENIED, e.getCode());
        verify(repository, never()).upsertPause(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    public void pocPauseRecordsHistoryWithFacilityBoundaryFromFacilityService() {
        when(jurisdiction.isPoc(any())).thenReturn(true);
        TicketPausePayload payload = pause(IN_STATE);
        payload.setBoundaryCode("INDIA_ODISHA_SPOOFED");

        service.managePause(single(payload));

        verify(repository).upsertPause(eq(IN_STATE), eq("Priya Venkatesh"),
                eq("INDIA_KARNATAKA_KOPPAL_GANGAVATHI_ED/2026/0027"), any(), eq("Vendor visit"), eq("poc-uuid"), any());
        TicketPauseHistoryItem history = capturedHistory();
        assertEquals("PAUSE", history.getAction());
        assertEquals(TicketPauseHistoryItem.STATUS_ACTIVE, history.getOldStatus());
        assertEquals(TicketPauseHistoryItem.STATUS_PAUSED, history.getNewStatus());
        assertEquals("poc-uuid", history.getChangedBy());
        assertEquals("Program PoC", history.getChangedByName());
    }

    @Test
    public void pocCannotPauseOutsideTheirState() {
        when(jurisdiction.isPoc(any())).thenReturn(true);

        PauseAccessDeniedException e = assertThrows(PauseAccessDeniedException.class,
                () -> service.managePause(single(pause(OUT_OF_STATE))));

        assertEquals(PauseAccessDeniedException.POC_ACCESS_DENIED, e.getCode());
    }

    @Test
    public void bulkWithOneOutOfStateFacilityChangesNothing() {
        when(jurisdiction.isPoc(any())).thenReturn(true);
        TicketPauseManageRequest request = TicketPauseManageRequest.builder().requestInfo(poc())
                .ticketPauses(List.of(pause(IN_STATE), pause(OUT_OF_STATE))).build();

        assertThrows(PauseAccessDeniedException.class, () -> service.managePauses(request));

        verify(repository, never()).upsertPause(any(), any(), any(), any(), any(), any(), any());
        verify(repository, never()).insertHistory(any());
    }

    @Test
    public void bulkResumeReturnsOneResultPerFacilityAndRecordsHistory() {
        when(jurisdiction.isPoc(any())).thenReturn(true);
        Instant until = Instant.now().plus(3, ChronoUnit.DAYS);
        when(repository.findActivePauseByFacility(eq(IN_STATE), any())).thenReturn(Optional.of(
                TicketPauseRepository.TicketPauseRecord.builder().facilityId(IN_STATE).pausedUntil(until).build()));
        TicketPausePayload resume = TicketPausePayload.builder()
                .action(TicketPauseManageRequest.Action.RESUME).facilityId(IN_STATE).build();

        TicketPauseBulkResponse response = service.managePauses(TicketPauseManageRequest.builder()
                .requestInfo(poc()).ticketPauses(List.of(resume)).build());

        assertEquals(1, response.getResults().size());
        verify(repository).deactivatePause(IN_STATE, until);
        TicketPauseHistoryItem history = capturedHistory();
        assertEquals("RESUME", history.getAction());
        assertEquals(TicketPauseHistoryItem.STATUS_PAUSED, history.getOldStatus());
        assertEquals(TicketPauseHistoryItem.STATUS_ACTIVE, history.getNewStatus());
        assertEquals(until, history.getOldPausedUntil());
    }

    @Test
    public void pausedFacilityListForPocIsLimitedToTheirStates() {
        when(jurisdiction.isPoc(any())).thenReturn(true);
        TicketPausedFacilityListRequest otherState = TicketPausedFacilityListRequest.builder().requestInfo(poc())
                .facility(FacilityFilter.builder().state(List.of("INDIA_ODISHA")).build()).build();

        assertEquals(0L, service.listPausedFacilities(otherState).getTotalCount());
        verify(repository, never()).listActivePausedFacilities(any(), anyInt(), anyInt());

        TicketPausedFacilityListRequest noFilter = TicketPausedFacilityListRequest.builder().requestInfo(poc())
                .facility(FacilityFilter.builder().build()).build();
        service.listPausedFacilities(noFilter);
        verify(repository).listActivePausedFacilities(eq(List.of(KARNATAKA)), anyInt(), anyInt());
    }

    @Test
    public void expiryRecordsAutoResumeHistory() {
        Instant until = Instant.now().minus(1, ChronoUnit.HOURS);
        when(repository.findExpiredActivePauses(any(), anyInt())).thenReturn(List.of(
                TicketPauseRepository.TicketPauseRecord.builder().facilityId(IN_STATE).tenantId("livelihood")
                        .pausedUntil(until).build()));
        when(repository.deactivatePause(IN_STATE, until)).thenReturn(1);

        service.reconcileExpiredPauses(new TicketPauseExpiryRequest());

        TicketPauseHistoryItem history = capturedHistory();
        assertEquals(TicketPauseHistoryItem.ACTION_AUTO_RESUME, history.getAction());
        assertTrue(history.getChangedBy().startsWith("SYSTEM"));
    }

    private TicketPauseHistoryItem capturedHistory() {
        ArgumentCaptor<TicketPauseHistoryItem> captor = ArgumentCaptor.forClass(TicketPauseHistoryItem.class);
        verify(repository).insertHistory(captor.capture());
        return captor.getValue();
    }

    private static TicketPauseManageRequest single(TicketPausePayload payload) {
        return TicketPauseManageRequest.builder().requestInfo(poc()).ticketPause(payload).build();
    }

    private static TicketPausePayload pause(String facilityId) {
        return TicketPausePayload.builder()
                .action(TicketPauseManageRequest.Action.PAUSE)
                .facilityId(facilityId)
                .pausedUntil(Instant.now().plus(7, ChronoUnit.DAYS))
                .reason("Vendor visit")
                .build();
    }

    private static RequestInfo poc() {
        User user = User.builder().uuid("poc-uuid").name("Program PoC").tenantId("livelihood")
                .roles(List.of(Role.builder().code("LIVELIHOOD_POC").tenantId("livelihood").build())).build();
        return RequestInfo.builder().userInfo(user).build();
    }
}
