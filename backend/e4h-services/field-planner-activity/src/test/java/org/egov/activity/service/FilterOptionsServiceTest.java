package org.egov.activity.service;

import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.repository.ActivityFacilityRepository.FilterOptionRow;
import org.egov.activity.util.BoundaryLocalizationUtil;
import org.egov.activity.util.BoundaryUtil;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.*;
import org.egov.activity.web.models.FilterOptionsResponse.AssetOption;
import org.egov.activity.web.models.FilterOptionsResponse.Place;
import org.egov.common.contract.request.RequestInfo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class FilterOptionsServiceTest {

    private static final String SIRSI = "IN_KA_UK_SIRSI";
    private static final String YELLAPUR = "IN_KA_UK_YELLAPUR";
    private static final String BADAMI = "IN_KA_BG_BADAMI";

    private final ActivityFacilityRepository repo = mock(ActivityFacilityRepository.class);
    private final BoundaryUtil boundaryUtil = mock(BoundaryUtil.class);
    private final BoundaryLocalizationUtil localization = mock(BoundaryLocalizationUtil.class);
    private final FilterOptionsService service = new FilterOptionsService(repo, mock(ActivityValidator.class), boundaryUtil, localization);

    private ActivityFacilitySearchRequest request;

    @BeforeEach
    void setUp() {
        request = ActivityFacilitySearchRequest.builder()
                .requestInfo(RequestInfo.builder().build())
                .criteria(ActivityFacilitySearchCriteria.builder().statuses(List.of("ASSIGNED_TO_FIELD_STAFF"))
                        .blockCodes(List.of(SIRSI)).searchText("asha").build())
                .build();
        when(boundaryUtil.getBoundaryByCode()).thenReturn(Map.of(
                SIRSI, Boundary.builder().district("IN_KA_UK").build(),
                YELLAPUR, Boundary.builder().district("IN_KA_UK").build(),
                BADAMI, Boundary.builder().district("IN_KA_BG").build()));
        when(localization.localizeBoundaryCodes(any(), any())).thenReturn(Map.of(
                SIRSI, "Sirsi", YELLAPUR, "Yellapur", BADAMI, "Badami", "IN_KA_UK", "Uttara Kannada", "IN_KA_BG", "Bagalkote"));
        when(localization.localizedNameOrCode(any(), any())).thenCallRealMethod();
    }

    @Test
    void blocksAndDistrictsComeFromTheFacilityCodesSortedByName() {
        when(repo.getFilterOptionRows(any(), eq("livelihood"))).thenReturn(List.of(
                new FilterOptionRow(YELLAPUR + "_ED/2026/0012", "SOLAR", "Solar"),
                new FilterOptionRow(SIRSI + "_ED/2026/0007", "SOLAR", "Solar"),
                new FilterOptionRow(BADAMI + "_ED/2026/0100", "MACHINE", "Pulverizer"),
                new FilterOptionRow(SIRSI + "_ED/2026/0008", "MACHINE", "pounding machine")));

        FilterOptionsResponse r = service.getFilterOptions(request, "livelihood");

        assertEquals(List.of(new Place(BADAMI, "Badami", "IN_KA_BG"), new Place(SIRSI, "Sirsi", "IN_KA_UK"), new Place(YELLAPUR, "Yellapur", "IN_KA_UK")),
                r.getBlocks());
        assertEquals(List.of(new Place("IN_KA_BG", "Bagalkote", null), new Place("IN_KA_UK", "Uttara Kannada", null)), r.getDistricts());
        assertEquals(List.of(new AssetOption("pounding machine", "MACHINE"), new AssetOption("Pulverizer", "MACHINE"), new AssetOption("Solar", "SOLAR")),
                r.getAssets(), "one entry per asset, A-Z ignoring case");
    }

    @Test
    void onlyTheStatusesNarrowTheChoices() {
        when(repo.getFilterOptionRows(any(), any())).thenReturn(List.of());
        service.getFilterOptions(request, "livelihood");

        ArgumentCaptor<ActivityFacilitySearchRequest> sent = ArgumentCaptor.forClass(ActivityFacilitySearchRequest.class);
        verify(repo).getFilterOptionRows(sent.capture(), eq("livelihood"));
        ActivityFacilitySearchCriteria c = sent.getValue().getCriteria();
        assertEquals(List.of("ASSIGNED_TO_FIELD_STAFF"), c.getStatuses());
        assertEquals("livelihood", c.getTenantId());
        assertNull(c.getBlockCodes());
        assertNull(c.getSearchText());
    }

    @Test
    void noCriteriaMeansAllTheCallersRows() {
        request.setCriteria(null);
        when(repo.getFilterOptionRows(any(), any())).thenReturn(List.of());

        FilterOptionsResponse r = service.getFilterOptions(request, "livelihood");

        assertTrue(r.getBlocks().isEmpty());
        assertNull(request.getCriteria().getStatuses());
    }

    @Test
    void codesOutsideTheBoundaryTreeAndRowsWithoutBomAreLeftOut() {
        when(repo.getFilterOptionRows(any(), any())).thenReturn(List.of(
                new FilterOptionRow("IN_KA_OLD_GONE_ED/2026/0001", "SOLAR", null),
                new FilterOptionRow(null, "SOLAR", null),
                new FilterOptionRow(SIRSI + "_ED/2026/0007", "SOLAR", "Solar")));

        FilterOptionsResponse r = service.getFilterOptions(request, "livelihood");

        assertEquals(List.of(SIRSI), r.getBlocks().stream().map(Place::getCode).toList());
        assertEquals(List.of(new AssetOption("Solar", "SOLAR")), r.getAssets());
    }

    @Test
    void theBlockIsTheFacilityCodeWithoutItsEndUserId() {
        assertEquals(SIRSI, FilterOptionsService.blockOf(SIRSI + "_ED/2026/0012"));
        assertNull(FilterOptionsService.blockOf("ED/2026/0012"));
        assertNull(FilterOptionsService.blockOf(null));
    }
}
