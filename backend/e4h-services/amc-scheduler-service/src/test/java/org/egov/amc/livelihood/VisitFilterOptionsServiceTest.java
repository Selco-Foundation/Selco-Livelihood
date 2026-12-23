package org.egov.amc.livelihood;

import org.egov.amc.repository.ScheduledVisitRepository;
import org.egov.amc.util.BoundaryLocalizationUtil;
import org.egov.amc.util.BoundaryUtil;
import org.egov.amc.web.models.Boundary;
import org.egov.amc.web.models.ScheduledVisitSearchCriteria;
import org.egov.amc.web.models.ScheduledVisitSearchRequest;
import org.egov.amc.web.models.VisitFilterOptionsResponse;
import org.egov.amc.web.models.VisitFilterOptionsResponse.Place;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class VisitFilterOptionsServiceTest {

    private final ScheduledVisitRepository repository = mock(ScheduledVisitRepository.class);
    private final BoundaryUtil boundaryUtil = mock(BoundaryUtil.class);
    private final BoundaryLocalizationUtil names = mock(BoundaryLocalizationUtil.class);
    private final VisitFilterOptionsService service = new VisitFilterOptionsService(repository, boundaryUtil, names);

    private ScheduledVisitSearchRequest request;

    @BeforeEach
    void setUp() {
        request = ScheduledVisitSearchRequest.builder()
                .RequestInfo(RequestInfo.builder().userInfo(User.builder().uuid("u1").build()).build())
                .searchCriteria(ScheduledVisitSearchCriteria.builder().statuses(List.of("SCHEDULED")).blocks(List.of("B1")).searchText("asha").build())
                .build();
        when(boundaryUtil.getBoundaryByCode()).thenReturn(Map.of(
                "B_SIRSI_ED/1", Boundary.builder().state("S").district("D_UK").block("B_SIRSI").build(),
                "B_SIRSI_ED/2", Boundary.builder().state("S").district("D_UK").block("B_SIRSI").build(),
                "B_YELL_ED/3", Boundary.builder().state("S").district("D_UK").block("B_YELL").build(),
                "B_BADAMI_ED/4", Boundary.builder().state("S").district("D_BG").block("B_BADAMI").build()));
        when(names.localizeBoundaryCodes(any(), any())).thenReturn(Map.of(
                "B_SIRSI", "Sirsi", "B_YELL", "yellapur", "B_BADAMI", "Badami", "D_UK", "Uttara Kannada", "D_BG", "Bagalkote"));
        when(names.localizedNameOrCode(any(), any())).thenCallRealMethod();
    }

    @Test
    void blocksAndDistrictsFromTheVisitsFacilitiesSortedByName() {
        when(repository.getBoundaryCodes(any(), eq("livelihood"))).thenReturn(List.of("B_YELL_ED/3", "B_SIRSI_ED/1", "B_SIRSI_ED/2", "B_BADAMI_ED/4"));

        VisitFilterOptionsResponse r = service.getFilterOptions(request, "livelihood");

        assertEquals(List.of(new Place("B_BADAMI", "Badami", "D_BG"), new Place("B_SIRSI", "Sirsi", "D_UK"), new Place("B_YELL", "yellapur", "D_UK")),
                r.getBlocks(), "one entry per block, A-Z ignoring case");
        assertEquals(List.of(new Place("D_BG", "Bagalkote", null), new Place("D_UK", "Uttara Kannada", null)), r.getDistricts());
    }

    @Test
    void onlyTheStatusesNarrowTheChoices() {
        when(repository.getBoundaryCodes(any(), any())).thenReturn(List.of());
        service.getFilterOptions(request, "livelihood");

        ArgumentCaptor<ScheduledVisitSearchRequest> sent = ArgumentCaptor.forClass(ScheduledVisitSearchRequest.class);
        verify(repository).getBoundaryCodes(sent.capture(), eq("livelihood"));
        ScheduledVisitSearchCriteria c = sent.getValue().getSearchCriteria();
        assertEquals(List.of("SCHEDULED"), c.getStatuses());
        assertEquals("livelihood", c.getTenantId());
        assertNull(c.getBlocks());
        assertNull(c.getSearchText());
        verify(boundaryUtil, never()).getBoundaryByCode();
    }

    @Test
    void codesOutsideTheTreeAreLeftOutAndNoCriteriaIsFine() {
        request.setSearchCriteria(null);
        when(repository.getBoundaryCodes(any(), any())).thenReturn(java.util.Arrays.asList("OLD_GONE_ED/9", null, "B_SIRSI_ED/1"));

        VisitFilterOptionsResponse r = service.getFilterOptions(request, "livelihood");

        assertEquals(List.of("B_SIRSI"), r.getBlocks().stream().map(Place::getCode).toList());
        assertEquals(List.of("D_UK"), r.getDistricts().stream().map(Place::getCode).toList());
        assertNull(request.getSearchCriteria().getStatuses());
    }

    @Test
    void aLoggedInUserIsRequired() {
        request.setRequestInfo(RequestInfo.builder().build());
        assertThrows(CustomException.class, () -> service.getFilterOptions(request, "livelihood"));
    }
}
