package org.egov.rms.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.rms.model.CenterIdToHfrIdMapping.MatchStatus;
import org.egov.rms.model.FacilityDetails;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Matches an RMS device to a livelihood end user site (facility) by the end user's mobile number, which the
 * RMS vendor sends with each device and livelihood stores as the facility's end user phone.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LivelihoodFacilityMatcher {

    private final FacilityServiceClient facilityServiceClient;

    /** The facility a device belongs to, or why there is none. */
    public record Match(MatchStatus status, String facilityId) {
        static Match of(MatchStatus status) {
            return new Match(status, null);
        }
    }

    /**
     * The last 10 digits of an Indian mobile number ("+91 98451-23670" -> "9845123670"), as facilities store it;
     * null when the value has fewer than 10 digits.
     */
    public static String normalizeMobile(String raw) {
        if (raw == null) {
            return null;
        }
        String digits = raw.replaceAll("\\D", "");
        return digits.length() >= 10 ? digits.substring(digits.length() - 10) : null;
    }

    /** Looks up the facility whose end user has this (already normalised) mobile number. */
    public Match match(String normalizedMobile) {
        if (normalizedMobile == null) {
            return Match.of(MatchStatus.NO_MOBILE);
        }
        List<FacilityDetails> facilities = facilityServiceClient.searchFacilitiesByPocPhone(normalizedMobile);
        if (facilities.isEmpty()) {
            return Match.of(MatchStatus.NO_MATCH);
        }
        if (facilities.size() > 1) {
            log.warn("RMS_MAPPING_MULTIPLE_MATCH facilities={}",
                    facilities.stream().map(FacilityDetails::getFacilityId).toList());
            return Match.of(MatchStatus.MULTIPLE_MATCH);
        }
        return new Match(MatchStatus.MATCHED, facilities.get(0).getFacilityId());
    }
}
