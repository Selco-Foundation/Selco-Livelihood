package org.egov.rms.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.rms.model.CenterIdToHfrIdMapping.MatchStatus;
import org.egov.rms.model.FacilityDetails;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Matches an RMS device to a livelihood end user site (facility). First by MIS id: the RMS vendor sends it in
 * end_user_id (older payloads only in HFRID), and livelihood stores it on the facility as additionalDetails.misId.
 * When no facility has the MIS id, by the end user's phone, which livelihood stores as the facility PoC phone.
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

    /** The MIS id in a vendor value, or null when the vendor sent none ("na", "Not Available" or blank). */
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

    /** The MIS id of a device: end_user_id when sent, else HFRID. */
    public static String misIdOf(String endUserId, String hfrid) {
        String misId = normalizeMisId(endUserId);
        return misId != null ? misId : normalizeMisId(hfrid);
    }

    /**
     * The 10-digit mobile in a vendor phone value (a +91 / 0 prefix and separators are dropped), or null when it
     * is not one; facilities store a 10-digit PoC phone.
     */
    public static String normalizePhone(String phone) {
        if (phone == null) {
            return null;
        }
        String digits = phone.replaceAll("\\D", "");
        if (digits.length() == 12 && digits.startsWith("91")) {
            digits = digits.substring(2);
        } else if (digits.length() == 11 && digits.startsWith("0")) {
            digits = digits.substring(1);
        }
        return digits.length() == 10 ? digits : null;
    }

    /** Looks up the facility with this (already normalised) MIS id, then, if none has it, with this phone. */
    public Match match(String misId, String phone) {
        Match byMisId = matchByMisId(misId);
        if (byMisId.status() != MatchStatus.NO_MATCH && byMisId.status() != MatchStatus.NO_MIS_ID) {
            return byMisId;
        }
        if (phone == null) {
            return byMisId;
        }
        List<FacilityDetails> facilities = facilityServiceClient.searchFacilitiesByPhone(phone);
        if (facilities.isEmpty()) {
            return byMisId;
        }
        if (facilities.size() > 1) {
            log.warn("RMS_MAPPING_MULTIPLE_MATCH by phone misId={} facilities={}", misId,
                    facilities.stream().map(FacilityDetails::getFacilityId).toList());
            return Match.of(MatchStatus.MULTIPLE_MATCH);
        }
        return new Match(MatchStatus.MATCHED_BY_PHONE, facilities.get(0).getFacilityId());
    }

    private Match matchByMisId(String misId) {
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
