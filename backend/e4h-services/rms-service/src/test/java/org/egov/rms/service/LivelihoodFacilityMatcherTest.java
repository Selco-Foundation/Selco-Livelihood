package org.egov.rms.service;

import org.egov.rms.model.CenterIdToHfrIdMapping.MatchStatus;
import org.egov.rms.model.FacilityDetails;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

public class LivelihoodFacilityMatcherTest {

    private FacilityServiceClient facilities;
    private LivelihoodFacilityMatcher matcher;

    @BeforeEach
    public void setUp() {
        facilities = mock(FacilityServiceClient.class);
        matcher = new LivelihoodFacilityMatcher(facilities);
    }

    @Test
    public void readsTheMisIdTheVendorSendsInHfrid() {
        assertEquals("MIS-1042", LivelihoodFacilityMatcher.normalizeMisId(" MIS-1042 "));
        assertNull(LivelihoodFacilityMatcher.normalizeMisId("na"));
        assertNull(LivelihoodFacilityMatcher.normalizeMisId("Not Available"));
        assertNull(LivelihoodFacilityMatcher.normalizeMisId(" "));
        assertNull(LivelihoodFacilityMatcher.normalizeMisId(null));
    }

    @Test
    public void matchesTheOneFacilityWithTheMisId() {
        when(facilities.searchFacilitiesByMisId("MIS-1042"))
                .thenReturn(List.of(FacilityDetails.builder().facilityId("ED/2026/0027").build()));

        LivelihoodFacilityMatcher.Match match = matcher.match("MIS-1042");

        assertEquals(MatchStatus.MATCHED, match.status());
        assertEquals("ED/2026/0027", match.facilityId());
        verify(facilities).searchFacilitiesByMisId("MIS-1042");
    }

    @Test
    public void reportsWhyThereIsNoFacility() {
        when(facilities.searchFacilitiesByMisId("MIS-1")).thenReturn(List.of());
        when(facilities.searchFacilitiesByMisId("MIS-2")).thenReturn(List.of(
                FacilityDetails.builder().facilityId("ED/1").build(),
                FacilityDetails.builder().facilityId("ED/2").build()));

        assertEquals(MatchStatus.NO_MATCH, matcher.match("MIS-1").status());
        LivelihoodFacilityMatcher.Match multiple = matcher.match("MIS-2");
        assertEquals(MatchStatus.MULTIPLE_MATCH, multiple.status());
        assertNull(multiple.facilityId(), "a site is never guessed between several");
    }

    @Test
    public void noMisIdSkipsTheLookup() {
        assertEquals(MatchStatus.NO_MIS_ID, matcher.match(null).status());
        verifyNoInteractions(facilities);
    }
}
