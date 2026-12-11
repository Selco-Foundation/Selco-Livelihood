package org.egov.rms.service;

import org.egov.rms.model.CenterIdToHfrIdMapping.MatchStatus;
import org.egov.rms.model.FacilityDetails;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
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

        LivelihoodFacilityMatcher.Match match = matcher.match("MIS-1042", null);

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

        assertEquals(MatchStatus.NO_MATCH, matcher.match("MIS-1", null).status());
        LivelihoodFacilityMatcher.Match multiple = matcher.match("MIS-2", "9938196069");
        assertEquals(MatchStatus.MULTIPLE_MATCH, multiple.status());
        assertNull(multiple.facilityId(), "a site is never guessed between several");
        verify(facilities, never()).searchFacilitiesByPhone(anyString());
    }

    @Test
    public void noMisIdOrPhoneSkipsTheLookup() {
        assertEquals(MatchStatus.NO_MIS_ID, matcher.match(null, null).status());
        verifyNoInteractions(facilities);
    }

    @Test
    public void prefersEndUserIdOverHfrid() {
        assertEquals("ED41178", LivelihoodFacilityMatcher.misIdOf(" ED41178 ", "OTHER"));
        assertEquals("ED41178", LivelihoodFacilityMatcher.misIdOf("", "ED41178"));
        assertNull(LivelihoodFacilityMatcher.misIdOf(null, "na"));
    }

    @Test
    public void readsATenDigitMobile() {
        assertEquals("9938196069", LivelihoodFacilityMatcher.normalizePhone(" 9938196069 "));
        assertEquals("9938196069", LivelihoodFacilityMatcher.normalizePhone("+91 99381-96069"));
        assertEquals("9938196069", LivelihoodFacilityMatcher.normalizePhone("09938196069"));
        assertNull(LivelihoodFacilityMatcher.normalizePhone("12345"));
        assertNull(LivelihoodFacilityMatcher.normalizePhone(""));
        assertNull(LivelihoodFacilityMatcher.normalizePhone(null));
    }

    @Test
    public void fallsBackToThePhoneWhenNoFacilityHasTheMisId() {
        when(facilities.searchFacilitiesByMisId("ED41178")).thenReturn(List.of());
        when(facilities.searchFacilitiesByPhone("9938196069"))
                .thenReturn(List.of(FacilityDetails.builder().facilityId("ED/2026/0031").build()));

        LivelihoodFacilityMatcher.Match match = matcher.match("ED41178", "9938196069");

        assertEquals(MatchStatus.MATCHED_BY_PHONE, match.status());
        assertEquals("ED/2026/0031", match.facilityId());
    }

    @Test
    public void matchesByPhoneWhenThereIsNoMisId() {
        when(facilities.searchFacilitiesByPhone("9938196069"))
                .thenReturn(List.of(FacilityDetails.builder().facilityId("ED/2026/0031").build()));

        assertEquals(MatchStatus.MATCHED_BY_PHONE, matcher.match(null, "9938196069").status());
        verify(facilities, never()).searchFacilitiesByMisId(anyString());
    }

    @Test
    public void aMisIdMatchSkipsThePhone() {
        when(facilities.searchFacilitiesByMisId("ED41178"))
                .thenReturn(List.of(FacilityDetails.builder().facilityId("ED/2026/0027").build()));

        assertEquals(MatchStatus.MATCHED, matcher.match("ED41178", "9938196069").status());
        verify(facilities, never()).searchFacilitiesByPhone(anyString());
    }

    @Test
    public void reportsWhyThePhoneDidNotMatchEither() {
        when(facilities.searchFacilitiesByMisId("ED41178")).thenReturn(List.of());
        when(facilities.searchFacilitiesByPhone("9938196069")).thenReturn(List.of());
        when(facilities.searchFacilitiesByPhone("9000000000")).thenReturn(List.of(
                FacilityDetails.builder().facilityId("ED/1").build(),
                FacilityDetails.builder().facilityId("ED/2").build()));

        assertEquals(MatchStatus.NO_MATCH, matcher.match("ED41178", "9938196069").status());
        assertEquals(MatchStatus.NO_MIS_ID, matcher.match(null, "9938196069").status());
        LivelihoodFacilityMatcher.Match multiple = matcher.match(null, "9000000000");
        assertEquals(MatchStatus.MULTIPLE_MATCH, multiple.status());
        assertNull(multiple.facilityId());
    }
}
