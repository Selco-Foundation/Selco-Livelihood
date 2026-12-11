package org.egov.rms.service;

import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.CenterIdToHfrIdMapping;
import org.egov.rms.model.CenterIdToHfrIdMapping.MatchStatus;
import org.egov.rms.model.CenterMappingResponse;
import org.egov.rms.model.MappingSearchRequest;
import org.egov.rms.model.MappingSearchResponse;
import org.egov.rms.model.MappingSyncSummary;
import org.egov.rms.repository.CenterIdMappingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

public class CenterIdMappingServiceTest {

    private CenterIdMappingRepository repository;
    private LivelihoodFacilityMatcher matcher;
    private CenterIdMappingService service;

    @BeforeEach
    public void setUp() {
        repository = mock(CenterIdMappingRepository.class);
        matcher = mock(LivelihoodFacilityMatcher.class);
        service = spy(new CenterIdMappingService(repository, matcher,
                new RMSConfiguration(), mock(RestTemplate.class)));
        when(repository.findByCenterId(anyString())).thenReturn(Optional.empty());
    }

    @Test
    public void syncStoresEveryDeviceAndTheMisIdOnlyWhenItMatches() throws Exception {
        doReturn(response(
                device("dev-1", " MIS-1042 "),
                device("dev-2", "MIS-1"),
                device("dev-3", "MIS-2"),
                device("dev-4", "na"))).when(service).fetchMappingsFromApi();
        when(matcher.match("MIS-1042", null)).thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.MATCHED, "ED/2026/0027"));
        when(matcher.match("MIS-1", null)).thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.NO_MATCH, null));
        when(matcher.match("MIS-2", null)).thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.MULTIPLE_MATCH, null));
        when(matcher.match(null, null)).thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.NO_MIS_ID, null));

        MappingSyncSummary summary = service.syncMappingsFromApi();

        assertEquals(4, summary.getDevices());
        assertEquals(4, summary.getCreated());
        assertEquals(1, summary.getMatched());
        assertEquals(1, summary.getNoMatch());
        assertEquals(1, summary.getMultipleMatch());
        assertEquals(1, summary.getNoMisId());

        Map<String, CenterIdToHfrIdMapping> saved = savedMappings(4);
        assertEquals("ED/2026/0027", saved.get("dev-1").getFacilityId());
        assertEquals("MIS-1042", saved.get("dev-1").getMisId());
        assertEquals("MIS-1042", saved.get("dev-1").getHfrId(), "HFRID is kept as received");
        assertEquals("MATCHED", saved.get("dev-1").getMatchStatus());
        assertEquals("NO_MATCH", saved.get("dev-2").getMatchStatus());
        assertNull(saved.get("dev-2").getMisId(), "mis_id is set only on a match");
        assertEquals("MIS-1", saved.get("dev-2").getHfrId());
        assertNull(saved.get("dev-3").getFacilityId());
        assertEquals("na", saved.get("dev-4").getHfrId());
        assertEquals("NO_MIS_ID", saved.get("dev-4").getMatchStatus());
    }

    @Test
    public void syncMatchesByEndUserIdThenPhone() throws Exception {
        doReturn(response(
                endUserDevice("dev-1", "ED41178", "9938196069"),
                endUserDevice("dev-2", "ED41179", "+91 9000000000"))).when(service).fetchMappingsFromApi();
        when(matcher.match("ED41178", "9938196069"))
                .thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.MATCHED, "ED/2026/0027"));
        when(matcher.match("ED41179", "9000000000"))
                .thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.MATCHED_BY_PHONE, "ED/2026/0031"));

        MappingSyncSummary summary = service.syncMappingsFromApi();

        assertEquals(1, summary.getMatched());
        assertEquals(1, summary.getMatchedByPhone());
        Map<String, CenterIdToHfrIdMapping> saved = savedMappings(2);
        assertEquals("ED41178", saved.get("dev-1").getMisId());
        assertEquals("9938196069", saved.get("dev-1").getEndUserPhone());
        assertEquals("ED41178", saved.get("dev-1").getEndUserId());
        assertEquals("ED/2026/0031", saved.get("dev-2").getFacilityId());
        assertEquals("MATCHED_BY_PHONE", saved.get("dev-2").getMatchStatus());
        assertNull(saved.get("dev-2").getMisId(), "mis_id is set only on a MIS id match");
        assertEquals("+91 9000000000", saved.get("dev-2").getEndUserPhone(), "the phone is kept as received");
    }

    @Test
    public void validationMatchesByTheStoredEndUserIdAndPhone() {
        when(repository.findMappingsNeedingValidation(7)).thenReturn(List.of(
                CenterIdToHfrIdMapping.builder().centerId("dev-1").hfrId("na")
                        .endUserId("ED41179").endUserPhone("9000000000").build()));
        when(matcher.match("ED41179", "9000000000"))
                .thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.MATCHED_BY_PHONE, "ED/2026/0031"));

        MappingSyncSummary summary = service.validateMappings(7);

        assertEquals(1, summary.getMatchedByPhone());
        verify(repository).updateFacilityMatch("dev-1", null, "ED/2026/0031", "MATCHED_BY_PHONE");
    }

    @Test
    public void aFailedLookupKeepsTheDevicesPreviousMatch() throws Exception {
        doReturn(response(device("dev-1", "MIS-1042"))).when(service).fetchMappingsFromApi();
        when(repository.findByCenterId("dev-1")).thenReturn(Optional.of(CenterIdToHfrIdMapping.builder()
                .centerId("dev-1").facilityId("ED/2026/0027").matchStatus("MATCHED").build()));
        when(matcher.match("MIS-1042", null)).thenThrow(new RuntimeException("facility-service down"));

        MappingSyncSummary summary = service.syncMappingsFromApi();

        assertEquals(1, summary.getErrors());
        assertEquals(1, summary.getUpdated());
        CenterIdToHfrIdMapping saved = savedMappings(1).get("dev-1");
        assertEquals("ED/2026/0027", saved.getFacilityId());
        assertEquals("MATCHED", saved.getMatchStatus());
    }

    @Test
    public void syncReportsAnUnreachableVendorApi() throws Exception {
        doThrow(new RuntimeException("timeout")).when(service).fetchMappingsFromApi();

        MappingSyncSummary summary = service.syncMappingsFromApi();

        assertNotNull(summary.getError());
        verify(repository, never()).saveOrUpdateMapping(any());
    }

    @Test
    public void validationMatchesEachDeviceAgainByMisId() {
        when(repository.findMappingsNeedingValidation(7)).thenReturn(List.of(
                CenterIdToHfrIdMapping.builder().centerId("dev-1").hfrId("MIS-1042").facilityId("ED/OLD").build(),
                CenterIdToHfrIdMapping.builder().centerId("dev-2").hfrId("MIS-7").build()));
        when(matcher.match("MIS-1042", null)).thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.NO_MATCH, null));
        when(matcher.match("MIS-7", null)).thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.MATCHED, "ED/7"));

        MappingSyncSummary summary = service.validateMappings(7);

        assertEquals(2, summary.getDevices());
        assertEquals(1, summary.getNoMatch());
        assertEquals(1, summary.getMatched());
        verify(repository).updateFacilityMatch("dev-1", null, null, "NO_MATCH");
        verify(repository).updateFacilityMatch("dev-2", "MIS-7", "ED/7", "MATCHED");
    }

    @Test
    public void searchListsUnmatchedDevicesWithTheVendorsMisId() {
        when(repository.searchMappings(eq(List.of("NO_MATCH", "MULTIPLE_MATCH")), eq(0), eq(50))).thenReturn(List.of(
                CenterIdToHfrIdMapping.builder().centerId("dev-2").hfrId("MIS-1").matchStatus("NO_MATCH").build()));
        when(repository.countMappings(List.of("NO_MATCH", "MULTIPLE_MATCH"))).thenReturn(1L);

        MappingSearchResponse response = service.searchMappings(MappingSearchRequest.builder()
                .mappingSearch(MappingSearchRequest.Criteria.builder().matchStatus(List.of("NO_MATCH", "MULTIPLE_MATCH")).build())
                .build());

        assertEquals(1, response.getTotalCount());
        assertEquals("MIS-1", response.getMappings().get(0).getVendorMisId());
        assertNull(response.getMappings().get(0).getMisId());
    }

    @Test
    public void searchRejectsAnUnknownStatus() {
        MappingSearchRequest request = MappingSearchRequest.builder()
                .mappingSearch(MappingSearchRequest.Criteria.builder().matchStatus(List.of("MATCHD")).build()).build();

        assertThrows(IllegalArgumentException.class, () -> service.searchMappings(request));
        verify(repository, never()).searchMappings(any(), anyInt(), anyInt());
    }

    private Map<String, CenterIdToHfrIdMapping> savedMappings(int count) {
        ArgumentCaptor<CenterIdToHfrIdMapping> captor = ArgumentCaptor.forClass(CenterIdToHfrIdMapping.class);
        verify(repository, times(count)).saveOrUpdateMapping(captor.capture());
        return captor.getAllValues().stream().collect(Collectors.toMap(CenterIdToHfrIdMapping::getCenterId, Function.identity()));
    }

    private static CenterMappingResponse response(CenterMappingResponse.CenterMapping... devices) {
        return CenterMappingResponse.builder().list(List.of(devices)).build();
    }

    private static CenterMappingResponse.CenterMapping device(String centerId, String hfrid) {
        return CenterMappingResponse.CenterMapping.builder()
                .centerId(centerId).hfrid(hfrid).nin("").healthCenterName("Site " + centerId).build();
    }

    private static CenterMappingResponse.CenterMapping endUserDevice(String centerId, String endUserId, String phone) {
        return CenterMappingResponse.CenterMapping.builder()
                .centerId(centerId).hfrid(endUserId).nin("").healthCenterName("Lambodar Pradhan")
                .endUserId(endUserId).endUserName("Lambodar Pradhan").endUserPhone(phone).build();
    }
}
