package org.egov.activity.service;

import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.repository.ActivityFacilityRepository.CentreTotals;
import org.egov.activity.repository.BomRepository;
import org.egov.activity.util.BoundaryLocalizationUtil;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.*;
import org.egov.common.contract.models.AuditDetails;
import org.egov.common.contract.request.RequestInfo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class CentreSearchServiceTest {

    private static final String TENANT = "livelihood";

    private final ActivityFacilityRepository repo = mock(ActivityFacilityRepository.class);
    private final BomRepository bomRepo = mock(BomRepository.class);
    private final ActivityService activityService = mock(ActivityService.class);
    private final ActivityValidator validator = mock(ActivityValidator.class);
    private final BoundaryLocalizationUtil localization = mock(BoundaryLocalizationUtil.class);
    private final CentreSearchService service = new CentreSearchService(repo, bomRepo, activityService, validator, localization,
            ActivityConfiguration.builder().maxLimit(200).defaultLimit(10).defaultOffset(0).build());

    private ActivityFacilitySearchRequest request;

    @BeforeEach
    void setUp() {
        request = ActivityFacilitySearchRequest.builder()
                .requestInfo(RequestInfo.builder().build())
                .criteria(ActivityFacilitySearchCriteria.builder().tenantId(TENANT).statuses(List.of("REJECTED_BY_QC_SPOC")).build())
                .build();
        when(repo.getCentreTotals(any(), eq(TENANT))).thenReturn(new CentreTotals(2, 3));
        when(localization.localizeBoundaryCodes(any(), any())).thenReturn(Map.of("D1", "Uttara Kannada", "B1", "Sirsi"));
        when(localization.localizedNameOrCode(any(), any())).thenCallRealMethod();
        when(bomRepo.getBillOfMaterials(any(), any(), any(), any(), any(), any())).thenReturn(List.of());
    }

    @Test
    void limitZeroGivesTheTotalsOnly() {
        CentreSearchResponse r = service.search(request, 0, 0, TENANT);

        assertEquals(2, r.getTotalCount());
        assertEquals(3, r.getAssetTotal());
        assertTrue(r.getCentres().isEmpty());
        verify(repo, never()).getCentrePage(any(), any(), any(), any());
        verify(activityService).prepareSearch(request.getCriteria());
    }

    @Test
    void centresKeepPageOrderAndCarryOnlyTheirMatchingAssets() {
        when(repo.getCentrePage(any(), eq(TENANT), eq(10), eq(0))).thenReturn(List.of("ED/2", "ED/1"));
        when(repo.getActivitiesFacility(any(), eq(200), eq(0), eq(TENANT), eq(false), isNull())).thenReturn(List.of(
                row("a-m2", "ED/1", "MACHINE", 2, "APPROVED_BY_QC_SPOC"),
                row("a-s", "ED/1", "SOLAR", 1, "APPROVED_BY_QC_SPOC"),
                row("a-m1", "ED/1", "MACHINE", 1, "APPROVED_BY_QC_SPOC"),
                row("b-s", "ED/2", "SOLAR", 1, "APPROVED_BY_QC_SPOC")));
        when(repo.getAssetCounts(List.of("ED/2", "ED/1"), TENANT)).thenReturn(Map.of("ED/1", 5, "ED/2", 1));
        when(bomRepo.getBillOfMaterials(any(), any(), any(), any(), any(), any())).thenReturn(List.of(
                BillOfMaterial.builder().activityFacilityId("a-m1").name("Pulverizer").data(Map.of("system_type", "AC")).build()));

        CentreSearchResponse r = service.search(request, 10, 0, TENANT);

        assertEquals(List.of("ED/2", "ED/1"), r.getCentres().stream().map(Centre::getFacilityId).toList());
        assertEquals(List.of("ED/2", "ED/1"), request.getCriteria().getFacilityId(), "the asset read is narrowed to the page");
        Centre ed1 = r.getCentres().get(1);
        assertEquals(List.of("a-s", "a-m1", "a-m2"), ed1.getAssets().stream().map(CentreAsset::getActivityFacilityId).toList(),
                "solar first, then machines by sequence");
        assertEquals(5, ed1.getAssetCount(), "the whole centre, not only the matching assets");
        assertEquals(List.of("fp-1"), ed1.getFieldPlanIds());
        CentreAsset machine = ed1.getAssets().get(1);
        assertEquals("Pulverizer", machine.getAssetName());
        assertEquals("AC", machine.getSystemType());
        assertEquals(1000L, machine.getStartDate());
        assertEquals(2000L, machine.getLastModifiedTime());
    }

    @Test
    void centreDetailsComeFromTheFacilityRegistryWithPlaceNames() {
        when(repo.getCentrePage(any(), any(), any(), any())).thenReturn(List.of("ED/1"));
        when(repo.getActivitiesFacility(any(), any(), any(), any(), any(), any())).thenReturn(List.of(row("a", "ED/1", "SOLAR", 1, "APPROVED_BY_QC_SPOC")));
        when(validator.getFacilityById("ED/1")).thenReturn(Facility.builder()
                .facilityName("Asha").facilityPocName("Asha").facilityPocPhone("9876543210")
                .address(FacilityAddress.builder().addressLine1("Halakurki, Sirsi").build())
                .boundaryCode("B1_ED/1")
                .boundary(Boundary.builder().state("S1").district("D1").block("B1").build())
                .build());

        Centre c = service.search(request, 10, 0, TENANT).getCentres().get(0);

        assertEquals("Asha", c.getFacilityName());
        assertEquals("9876543210", c.getEndUserMobile());
        assertEquals("Halakurki, Sirsi", c.getAddress());
        assertEquals(List.of("S1", "Uttara Kannada", "Sirsi"), List.of(c.getState(), c.getDistrict(), c.getBlock()), "a code with no name stays the code");
        assertEquals(List.of("D1", "B1"), List.of(c.getDistrictCode(), c.getBlockCode()));
    }

    @Test
    void aFacilityThatCannotBeReadStillListsTheCentre() {
        when(repo.getCentrePage(any(), any(), any(), any())).thenReturn(List.of("ED/1"));
        when(repo.getActivitiesFacility(any(), any(), any(), any(), any(), any())).thenReturn(List.of(row("a", "ED/1", "SOLAR", 1, "APPROVED_BY_QC_SPOC")));
        when(validator.getFacilityById("ED/1")).thenThrow(new RuntimeException("registry down"));

        Centre c = service.search(request, 10, 0, TENANT).getCentres().get(0);

        assertEquals("ED/1", c.getFacilityId());
        assertNull(c.getFacilityName());
        assertEquals(1, c.getAssets().size());
    }

    @Test
    void onlyRejectedAssetsGetTheirLatestReview() {
        when(repo.getCentrePage(any(), any(), any(), any())).thenReturn(List.of("ED/1"));
        when(repo.getActivitiesFacility(any(), any(), any(), any(), any(), any())).thenReturn(List.of(
                row("rej", "ED/1", "SOLAR", 1, "REJECTED_BY_QC_SPOC"),
                row("ok", "ED/1", "MACHINE", 1, "APPROVED_BY_QC_SPOC")));
        when(activityService.getTransactionsForActivityFacility(List.of("rej"))).thenReturn(List.of(txn("t-old", "rej", 10L), txn("t-new", "rej", 20L)));
        Comment comment = Comment.builder().transactionId("t-new").assetType("PANEL").cmtMsg("{\"reasonCode\":\"IMAGE_NOT_CLEAR\"}").build();
        when(activityService.getCommentsForTransaction(List.of("t-new"))).thenReturn(List.of(comment));

        List<CentreAsset> assets = service.search(request, 10, 0, TENANT).getCentres().get(0).getAssets();

        CentreAsset.Rejection rejection = assets.get(0).getRejection();
        assertEquals(20L, rejection.getDate());
        assertEquals(List.of(comment), rejection.getComments());
        assertNull(assets.get(1).getRejection());
    }

    @Test
    void noRejectedAssetsMeansNoReviewRead() {
        when(repo.getCentrePage(any(), any(), any(), any())).thenReturn(List.of("ED/1"));
        when(repo.getActivitiesFacility(any(), any(), any(), any(), any(), any())).thenReturn(List.of(row("ok", "ED/1", "SOLAR", 1, "APPROVED_BY_QC_SPOC")));

        service.search(request, 10, 0, TENANT);

        verify(activityService, never()).getTransactionsForActivityFacility(any());
    }

    private static ActivityFacility row(String id, String facilityId, String type, Integer seq, String status) {
        return ActivityFacility.builder().id(id).facilityId(facilityId).componentType(type).componentSequence(seq).status(status)
                .fieldPlanId("fp-1").scheduledAt(1000L).auditDetails(AuditDetails.builder().lastModifiedTime(2000L).build()).build();
    }

    private static Transaction txn(String id, String assetId, long created) {
        return Transaction.builder().transactionId(id).activityFacilityId(assetId).auditDetails(AuditDetails.builder().createdTime(created).build()).build();
    }
}
