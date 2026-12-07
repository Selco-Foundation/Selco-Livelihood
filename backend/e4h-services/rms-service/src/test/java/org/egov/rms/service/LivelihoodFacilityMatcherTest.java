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
    public void normalisesToTheLastTenDigits() {
        assertEquals("9845123670", LivelihoodFacilityMatcher.normalizeMobile("+91 98451-23670"));
        assertEquals("9845123670", LivelihoodFacilityMatcher.normalizeMobile("919845123670"));
        assertEquals("9845123670", LivelihoodFacilityMatcher.normalizeMobile("9845123670"));
        assertNull(LivelihoodFacilityMatcher.normalizeMobile("12345"));
        assertNull(LivelihoodFacilityMatcher.normalizeMobile(null));
    }

    @Test
    public void matchesTheOneFacilityWithTheMobile() {
        when(facilities.searchFacilitiesByPocPhone("9845123670"))
                .thenReturn(List.of(FacilityDetails.builder().facilityId("ED/2026/0027").build()));

        LivelihoodFacilityMatcher.Match match = matcher.match("9845123670");

        assertEquals(MatchStatus.MATCHED, match.status());
        assertEquals("ED/2026/0027", match.facilityId());
        verify(facilities).searchFacilitiesByPocPhone("9845123670");
    }

    @Test
    public void reportsWhyThereIsNoFacility() {
        when(facilities.searchFacilitiesByPocPhone("9000000001")).thenReturn(List.of());
        when(facilities.searchFacilitiesByPocPhone("9000000002")).thenReturn(List.of(
                FacilityDetails.builder().facilityId("ED/1").build(),
                FacilityDetails.builder().facilityId("ED/2").build()));

        assertEquals(MatchStatus.NO_MATCH, matcher.match("9000000001").status());
        LivelihoodFacilityMatcher.Match multiple = matcher.match("9000000002");
        assertEquals(MatchStatus.MULTIPLE_MATCH, multiple.status());
        assertNull(multiple.facilityId(), "a site is never guessed between several");
    }

    @Test
    public void noMobileSkipsTheLookup() {
        assertEquals(MatchStatus.NO_MOBILE, matcher.match(null).status());
        verifyNoInteractions(facilities);
    }
}
