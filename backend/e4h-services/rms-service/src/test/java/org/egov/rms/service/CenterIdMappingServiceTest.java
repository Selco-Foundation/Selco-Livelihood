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
    public void syncMatchesEachDeviceByTheEndUsersMobile() throws Exception {
        doReturn(response(
                device("dev-1", "+91 98451 23670"),
                device("dev-2", "9000000001"),
                device("dev-3", "9000000002"),
                device("dev-4", null))).when(service).fetchMappingsFromApi();
        when(matcher.match("9845123670")).thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.MATCHED, "ED/2026/0027"));
        when(matcher.match("9000000001")).thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.NO_MATCH, null));
        when(matcher.match("9000000002")).thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.MULTIPLE_MATCH, null));
        when(matcher.match(null)).thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.NO_MOBILE, null));

        MappingSyncSummary summary = service.syncMappingsFromApi();

        assertEquals(4, summary.getDevices());
        assertEquals(4, summary.getCreated());
        assertEquals(1, summary.getMatched());
        assertEquals(1, summary.getNoMatch());
        assertEquals(1, summary.getMultipleMatch());
        assertEquals(1, summary.getNoMobile());

        Map<String, CenterIdToHfrIdMapping> saved = savedMappings(4);
        assertEquals("ED/2026/0027", saved.get("dev-1").getFacilityId());
        assertEquals("9845123670", saved.get("dev-1").getMobileNumber());
        assertEquals("MATCHED", saved.get("dev-1").getMatchStatus());
        assertNull(saved.get("dev-1").getHfrId(), "na is not an HFR id");
        assertEquals("NO_MATCH", saved.get("dev-2").getMatchStatus());
        assertNull(saved.get("dev-3").getFacilityId());
    }

    @Test
    public void aFailedLookupKeepsTheDevicesPreviousMatch() throws Exception {
        doReturn(response(device("dev-1", "9845123670"))).when(service).fetchMappingsFromApi();
        when(repository.findByCenterId("dev-1")).thenReturn(Optional.of(CenterIdToHfrIdMapping.builder()
                .centerId("dev-1").facilityId("ED/2026/0027").matchStatus("MATCHED").build()));
        when(matcher.match("9845123670")).thenThrow(new RuntimeException("facility-service down"));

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
    public void validationMatchesLivelihoodDevicesAgain() {
        when(repository.findMappingsNeedingValidation(7)).thenReturn(List.of(
                CenterIdToHfrIdMapping.builder().centerId("dev-1").mobileNumber("9845123670").facilityId("ED/OLD").build(),
                CenterIdToHfrIdMapping.builder().centerId("dev-2").build()));
        when(matcher.match("9845123670")).thenReturn(new LivelihoodFacilityMatcher.Match(MatchStatus.NO_MATCH, null));

        MappingSyncSummary summary = service.validateMappings(7);

        assertEquals(2, summary.getDevices());
        assertEquals(1, summary.getNoMatch());
        verify(repository).updateFacilityMatch("dev-1", null, "NO_MATCH");
        verify(repository).updateValidationTimestamp("dev-2");
    }

    @Test
    public void searchListsUnmatchedDevicesWithMaskedMobiles() {
        when(repository.searchMappings(eq(List.of("NO_MATCH", "MULTIPLE_MATCH")), eq(0), eq(50))).thenReturn(List.of(
                CenterIdToHfrIdMapping.builder().centerId("dev-2").mobileNumber("9000000001").matchStatus("NO_MATCH").build()));
        when(repository.countMappings(List.of("NO_MATCH", "MULTIPLE_MATCH"))).thenReturn(1L);

        MappingSearchResponse response = service.searchMappings(MappingSearchRequest.builder()
                .mappingSearch(MappingSearchRequest.Criteria.builder().matchStatus(List.of("NO_MATCH", "MULTIPLE_MATCH")).build())
                .build());

        assertEquals(1, response.getTotalCount());
        assertEquals("******0001", response.getMappings().get(0).getMobileNumber());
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

    private static CenterMappingResponse.CenterMapping device(String centerId, String mobile) {
        return CenterMappingResponse.CenterMapping.builder()
                .centerId(centerId).hfrid("na").nin("").healthCenterName("Site " + centerId).mobileNumber(mobile).build();
    }
}
