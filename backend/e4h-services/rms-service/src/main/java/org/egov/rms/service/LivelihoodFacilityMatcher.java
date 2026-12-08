package org.egov.rms.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.rms.model.CenterIdToHfrIdMapping.MatchStatus;
import org.egov.rms.model.FacilityDetails;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Matches an RMS device to a livelihood end user site (facility) by MIS id: the RMS vendor sends it in HFRID, and
 * livelihood stores it on the facility as additionalDetails.misId.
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

    /** The MIS id in an HFRID value, or null when the vendor sent none ("na", "Not Available" or blank). */
    public static String normalizeMisId(String hfrid) {
        if (hfrid == null) {
            return null;
        }
        String value = hfrid.trim();
        if (value.isEmpty() || value.equalsIgnoreCase("na") || value.equalsIgnoreCase("Not Available")) {
            return null;
        }
        return value;
    }

    /** Looks up the facility with this (already normalised) MIS id. */
    public Match match(String misId) {
        if (misId == null) {
            return Match.of(MatchStatus.NO_MIS_ID);
        }
        List<FacilityDetails> facilities = facilityServiceClient.searchFacilitiesByMisId(misId);
        if (facilities.isEmpty()) {
            return Match.of(MatchStatus.NO_MATCH);
        }
        if (facilities.size() > 1) {
            log.warn("RMS_MAPPING_MULTIPLE_MATCH misId={} facilities={}", misId,
                    facilities.stream().map(FacilityDetails::getFacilityId).toList());
            return Match.of(MatchStatus.MULTIPLE_MATCH);
        }
        return new Match(MatchStatus.MATCHED, facilities.get(0).getFacilityId());
    }
}
