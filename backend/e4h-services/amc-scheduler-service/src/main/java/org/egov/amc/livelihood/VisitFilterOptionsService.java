package org.egov.amc.livelihood;

import lombok.extern.slf4j.Slf4j;
import org.egov.amc.repository.ScheduledVisitRepository;
import org.egov.amc.util.BoundaryLocalizationUtil;
import org.egov.amc.util.BoundaryUtil;
import org.egov.amc.web.models.Boundary;
import org.egov.amc.web.models.ScheduledVisitSearchCriteria;
import org.egov.amc.web.models.ScheduledVisitSearchRequest;
import org.egov.amc.web.models.VisitFilterOptionsResponse;
import org.egov.amc.web.models.VisitFilterOptionsResponse.Place;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * District and block choices for the AMC visit list (mobile). They come from the caller's visits in the asked
 * statuses only (the same scope as the visit search); other criteria are ignored so the choices do not shrink while
 * filtering. The facility code -> state/district/block map is the existing boundary tree lookup.
 */
@Service
@Slf4j
public class VisitFilterOptionsService {

    private static final Comparator<Place> BY_NAME = Comparator.comparing(Place::getName, String.CASE_INSENSITIVE_ORDER);

    private final ScheduledVisitRepository repository;
    private final BoundaryUtil boundaryUtil;
    private final BoundaryLocalizationUtil boundaryNames;

    public VisitFilterOptionsService(ScheduledVisitRepository repository, BoundaryUtil boundaryUtil, BoundaryLocalizationUtil boundaryNames) {
        this.repository = repository;
        this.boundaryUtil = boundaryUtil;
        this.boundaryNames = boundaryNames;
    }

    public VisitFilterOptionsResponse getFilterOptions(ScheduledVisitSearchRequest request, String tenantId) {
        if (request.getRequestInfo() == null || request.getRequestInfo().getUserInfo() == null) {
            throw new CustomException("USERINFO", "UserInfo is mandatory");
        }
        List<String> statuses = request.getSearchCriteria() == null ? null : request.getSearchCriteria().getStatuses();
        request.setSearchCriteria(ScheduledVisitSearchCriteria.builder().tenantId(tenantId).statuses(statuses).build());
        List<String> facilityCodes = repository.getBoundaryCodes(request, tenantId);

        // block code -> district code, for the facilities the boundary tree knows
        Map<String, Boundary> byFacilityCode = facilityCodes.isEmpty() ? Map.of() : boundaryUtil.getBoundaryByCode();
        Map<String, String> districtOfBlock = new HashMap<>();
        int unknown = 0;
        for (String code : facilityCodes) {
            Boundary boundary = code == null ? null : byFacilityCode.get(code);
            if (boundary != null && boundary.getBlock() != null) {
                districtOfBlock.put(boundary.getBlock(), boundary.getDistrict());
            } else if (code != null) {
                unknown++;
            }
        }
        if (unknown > 0) {
            log.info("Visit filter options: {} facility code(s) skipped, not in the boundary tree", unknown);
        }

        Set<String> codes = new HashSet<>(districtOfBlock.keySet());
        codes.addAll(districtOfBlock.values());
        codes.remove(null);
        Map<String, String> names = codes.isEmpty() ? Map.of() : boundaryNames.localizeBoundaryCodes(codes, request.getRequestInfo());

        List<Place> blocks = districtOfBlock.entrySet().stream()
                .map(e -> new Place(e.getKey(), boundaryNames.localizedNameOrCode(names, e.getKey()), e.getValue()))
                .sorted(BY_NAME)
                .toList();
        List<Place> districts = districtOfBlock.values().stream()
                .filter(Objects::nonNull)
                .distinct()
                .map(code -> new Place(code, boundaryNames.localizedNameOrCode(names, code), null))
                .sorted(BY_NAME)
                .toList();
        return VisitFilterOptionsResponse.builder().districts(districts).blocks(blocks).build();
    }
}
