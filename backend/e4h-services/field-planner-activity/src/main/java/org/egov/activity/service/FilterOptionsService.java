package org.egov.activity.service;

import lombok.extern.slf4j.Slf4j;
import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.repository.ActivityFacilityRepository.FilterOptionRow;
import org.egov.activity.util.BoundaryLocalizationUtil;
import org.egov.activity.util.BoundaryUtil;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.*;
import org.egov.activity.web.models.FilterOptionsResponse.AssetOption;
import org.egov.activity.web.models.FilterOptionsResponse.Place;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * District, block and asset choices for the installation list. They come from the caller's rows in the asked statuses
 * only (the same scope as the search); the other filters are ignored so the choices do not shrink while filtering.
 */
@Service
@Slf4j
public class FilterOptionsService {

    private static final Comparator<String> BY_NAME = String.CASE_INSENSITIVE_ORDER;

    private final ActivityFacilityRepository activityFacilityRepository;
    private final ActivityValidator activityValidator;
    private final BoundaryUtil boundaryUtil;
    private final BoundaryLocalizationUtil boundaryLocalizationUtil;

    public FilterOptionsService(ActivityFacilityRepository activityFacilityRepository, ActivityValidator activityValidator,
                                BoundaryUtil boundaryUtil, BoundaryLocalizationUtil boundaryLocalizationUtil) {
        this.activityFacilityRepository = activityFacilityRepository;
        this.activityValidator = activityValidator;
        this.boundaryUtil = boundaryUtil;
        this.boundaryLocalizationUtil = boundaryLocalizationUtil;
    }

    public FilterOptionsResponse getFilterOptions(ActivityFacilitySearchRequest request, String tenantId) {
        activityValidator.validateOptionalCriteriaRequest(request, tenantId);
        List<String> statuses = request.getCriteria() == null ? null : request.getCriteria().getStatuses();
        request.setCriteria(ActivityFacilitySearchCriteria.builder().tenantId(tenantId).statuses(statuses).build());
        List<FilterOptionRow> rows = activityFacilityRepository.getFilterOptionRows(request, tenantId);

        // block code -> district code, for the blocks of the caller's facilities that the boundary tree knows
        Map<String, Boundary> blockTree = boundaryUtil.getBoundaryByCode();
        Map<String, String> districtOfBlock = new HashMap<>();
        int unknown = 0;
        for (FilterOptionRow row : rows) {
            String block = blockOf(row.boundaryCode());
            Boundary parent = block == null ? null : blockTree.get(block);
            if (parent != null) {
                districtOfBlock.put(block, parent.getDistrict());
            } else if (row.boundaryCode() != null) {
                unknown++;
            }
        }
        if (unknown > 0) {
            log.info("Filter options: {} row(s) skipped, their facility code has no block in the boundary tree", unknown);
        }

        Set<String> codes = new HashSet<>(districtOfBlock.keySet());
        codes.addAll(districtOfBlock.values());
        Map<String, String> names = boundaryLocalizationUtil.localizeBoundaryCodes(codes, request.getRequestInfo());

        List<Place> blocks = districtOfBlock.entrySet().stream()
                .map(e -> place(e.getKey(), names, e.getValue()))
                .sorted(Comparator.comparing(Place::getName, BY_NAME))
                .toList();
        List<Place> districts = new HashSet<>(districtOfBlock.values()).stream()
                .map(code -> place(code, names, null))
                .sorted(Comparator.comparing(Place::getName, BY_NAME))
                .toList();
        List<AssetOption> assets = rows.stream()
                .filter(row -> row.assetName() != null)
                .map(row -> new AssetOption(row.assetName(), row.componentType()))
                .distinct()
                .sorted(Comparator.comparing(AssetOption::getName, BY_NAME))
                .toList();
        return FilterOptionsResponse.builder().districts(districts).blocks(blocks).assets(assets).build();
    }

    /** A facility's code is its block code + "_" + its end user id, so the block is the code without its last part. */
    static String blockOf(String facilityCode) {
        int cut = facilityCode == null ? -1 : facilityCode.lastIndexOf('_');
        return cut <= 0 ? null : facilityCode.substring(0, cut);
    }

    private Place place(String code, Map<String, String> names, String districtCode) {
        return new Place(code, boundaryLocalizationUtil.localizedNameOrCode(names, code), districtCode);
    }
}
