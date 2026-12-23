package org.egov.activity.service;

import lombok.extern.slf4j.Slf4j;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.repository.ActivityFacilityRepository.CentreTotals;
import org.egov.activity.repository.BomRepository;
import org.egov.activity.util.AssetIdentity;
import org.egov.activity.util.BoundaryLocalizationUtil;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.*;
import org.egov.common.contract.request.RequestInfo;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

import static org.egov.activity.util.ActivityConstants.REJECTED_BY_QC_SPOC;

/**
 * The installation list grouped by centre (one facility = one end user). It takes the same request as the activity
 * search, so scope, filters and sort behave the same; a centre is listed when at least one of its assets matches,
 * with only those assets on its card. Everything per page is read in batches, apart from one facility registry read
 * per centre, as the activity search does per row.
 */
@Service
@Slf4j
public class CentreSearchService {

    private static final String SOLAR = "SOLAR";

    private final ActivityFacilityRepository activityFacilityRepository;
    private final BomRepository bomRepository;
    private final ActivityService activityService;
    private final ActivityValidator activityValidator;
    private final BoundaryLocalizationUtil boundaryLocalizationUtil;
    private final ActivityConfiguration config;

    public CentreSearchService(ActivityFacilityRepository activityFacilityRepository, BomRepository bomRepository,
                               ActivityService activityService, ActivityValidator activityValidator,
                               BoundaryLocalizationUtil boundaryLocalizationUtil, ActivityConfiguration config) {
        this.activityFacilityRepository = activityFacilityRepository;
        this.bomRepository = bomRepository;
        this.activityService = activityService;
        this.activityValidator = activityValidator;
        this.boundaryLocalizationUtil = boundaryLocalizationUtil;
        this.config = config;
    }

    public CentreSearchResponse search(ActivityFacilitySearchRequest request, Integer limit, Integer offset, String tenantId) {
        activityValidator.validateSearchActivityRequest(request, limit, offset, tenantId);
        ActivityFacilitySearchCriteria criteria = request.getCriteria();
        activityService.prepareSearch(criteria);

        CentreTotals totals = activityFacilityRepository.getCentreTotals(request, tenantId);
        List<String> page = limit == 0 ? List.of() : activityFacilityRepository.getCentrePage(request, tenantId, limit, offset);
        List<Centre> centres = page.isEmpty() ? List.of() : centres(request, page, tenantId);
        return CentreSearchResponse.builder()
                .totalCount(totals.centres())
                .assetTotal(totals.assets())
                .centres(centres)
                .build();
    }

    /* The page's centres in page order, each with its matching assets. */
    private List<Centre> centres(ActivityFacilitySearchRequest request, List<String> page, String tenantId) {
        RequestInfo requestInfo = request.getRequestInfo();

        // The matching assets of these centres only: the same criteria, narrowed to the page's facilities.
        request.getCriteria().setFacilityId(page);
        List<ActivityFacility> rows = activityFacilityRepository.getActivitiesFacility(request, config.getMaxLimit(), 0, tenantId, false, null);
        Map<String, List<ActivityFacility>> rowsByFacility = rows.stream().collect(Collectors.groupingBy(ActivityFacility::getFacilityId));

        Map<String, BillOfMaterial> boms = boms(rows, requestInfo, tenantId);
        Map<String, CentreAsset.Rejection> rejections = rejections(rows);
        Map<String, Integer> assetCounts = activityFacilityRepository.getAssetCounts(page, tenantId);
        Map<String, Facility> facilities = new HashMap<>();
        page.forEach(facilityId -> facilities.put(facilityId, facility(facilityId)));
        Map<String, String> names = boundaryLocalizationUtil.localizeBoundaryCodes(boundaryCodes(facilities.values()), requestInfo);

        List<Centre> centres = new ArrayList<>();
        for (String facilityId : page) {
            List<CentreAsset> assets = rowsByFacility.getOrDefault(facilityId, List.of()).stream()
                    .sorted(Comparator.comparing((ActivityFacility row) -> !SOLAR.equalsIgnoreCase(row.getComponentType()))
                            .thenComparing(ActivityFacility::getComponentSequence, Comparator.nullsLast(Comparator.naturalOrder())))
                    .map(row -> asset(row, boms.get(row.getId()), rejections.get(row.getId())))
                    .toList();
            centres.add(centre(facilityId, facilities.get(facilityId), rowsByFacility.getOrDefault(facilityId, List.of()),
                    assetCounts.getOrDefault(facilityId, 0), assets, names));
        }
        return centres;
    }

    /* Asset id -> its BOM, in one read. */
    private Map<String, BillOfMaterial> boms(List<ActivityFacility> rows, RequestInfo requestInfo, String tenantId) {
        BomSearchCriteria criteria = BomSearchCriteria.builder()
                .activityFacilityId(rows.stream().map(ActivityFacility::getId).toList())
                .tenantId(tenantId)
                .build();
        BomSearchRequest bomRequest = BomSearchRequest.builder().requestInfo(requestInfo).criteria(criteria).build();
        Map<String, BillOfMaterial> boms = new HashMap<>();
        for (BillOfMaterial bom : bomRepository.getBillOfMaterials(bomRequest, config.getMaxLimit(), 0, tenantId, false, null)) {
            boms.putIfAbsent(bom.getActivityFacilityId(), bom);
        }
        return boms;
    }

    /* Rejected asset id -> its latest review and that review's comments, read only for rejected assets. */
    private Map<String, CentreAsset.Rejection> rejections(List<ActivityFacility> rows) {
        List<String> rejectedIds = rows.stream()
                .filter(row -> REJECTED_BY_QC_SPOC.equals(row.getStatus()))
                .map(ActivityFacility::getId)
                .toList();
        if (rejectedIds.isEmpty()) {
            return Map.of();
        }
        Map<String, Transaction> latest = new HashMap<>();
        for (Transaction txn : activityService.getTransactionsForActivityFacility(rejectedIds)) {
            latest.merge(txn.getActivityFacilityId(), txn, (a, b) -> createdTime(b) > createdTime(a) ? b : a);
        }
        Map<String, List<Comment>> commentsByTxn = activityService
                .getCommentsForTransaction(latest.values().stream().map(Transaction::getTransactionId).toList())
                .stream().collect(Collectors.groupingBy(Comment::getTransactionId));

        Map<String, CentreAsset.Rejection> rejections = new HashMap<>();
        latest.forEach((assetId, txn) -> rejections.put(assetId, CentreAsset.Rejection.builder()
                .date(createdTime(txn))
                .comments(commentsByTxn.getOrDefault(txn.getTransactionId(), List.of()))
                .build()));
        return rejections;
    }

    private static long createdTime(Transaction txn) {
        return txn.getAuditDetails() == null || txn.getAuditDetails().getCreatedTime() == null ? 0L : txn.getAuditDetails().getCreatedTime();
    }

    /* The facility registry record (name, decrypted phone, address, boundary); a failed read leaves those fields empty. */
    private Facility facility(String facilityId) {
        try {
            return activityValidator.getFacilityById(facilityId);
        } catch (RuntimeException e) {
            log.warn("Centre search: facility {} not read from the registry: {}", facilityId, e.getClass().getSimpleName());
            return null;
        }
    }

    private static Set<String> boundaryCodes(Collection<Facility> facilities) {
        Set<String> codes = new HashSet<>();
        for (Facility facility : facilities) {
            Boundary boundary = facility == null ? null : facility.getBoundary();
            if (boundary != null) {
                Collections.addAll(codes, boundary.getState(), boundary.getDistrict(), boundary.getBlock());
            }
        }
        codes.remove(null);
        return codes;
    }

    private Centre centre(String facilityId, Facility facility, List<ActivityFacility> rows, int assetCount,
                          List<CentreAsset> assets, Map<String, String> names) {
        Centre.CentreBuilder centre = Centre.builder()
                .facilityId(facilityId)
                .fieldPlanIds(rows.stream().map(ActivityFacility::getFieldPlanId).filter(Objects::nonNull).distinct().toList())
                .assetCount(assetCount)
                .assets(assets);
        if (facility != null) {
            centre.facilityName(facility.getFacilityName())
                    .endUserName(facility.getFacilityPocName())
                    .endUserMobile(facility.getFacilityPocPhone())
                    .address(facility.getAddress() == null ? null : facility.getAddress().getAddressLine1())
                    .boundaryCode(facility.getBoundaryCode());
            Boundary boundary = facility.getBoundary();
            if (boundary != null) {
                centre.state(boundaryLocalizationUtil.localizedNameOrCode(names, boundary.getState()))
                        .district(boundaryLocalizationUtil.localizedNameOrCode(names, boundary.getDistrict()))
                        .block(boundaryLocalizationUtil.localizedNameOrCode(names, boundary.getBlock()))
                        .districtCode(boundary.getDistrict())
                        .blockCode(boundary.getBlock());
            }
        }
        return centre.build();
    }

    private static CentreAsset asset(ActivityFacility row, BillOfMaterial bom, CentreAsset.Rejection rejection) {
        AssetIdentity identity = AssetIdentity.of(row.getComponentType(), bom);
        return CentreAsset.builder()
                .activityFacilityId(row.getId())
                .componentType(row.getComponentType())
                .componentSequence(row.getComponentSequence())
                .assetName(identity.assetName())
                .systemType(identity.systemType())
                .systemCapacityKwp(identity.systemCapacityKwp())
                .status(row.getStatus())
                .startDate(row.getScheduledAt())
                .lastModifiedTime(row.getAuditDetails() == null ? null : row.getAuditDetails().getLastModifiedTime())
                .rejection(rejection)
                .build();
    }
}
