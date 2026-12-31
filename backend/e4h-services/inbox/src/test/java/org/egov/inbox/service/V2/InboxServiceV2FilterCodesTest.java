package org.egov.inbox.service.V2;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.inbox.config.InboxConfiguration;
import org.egov.inbox.repository.ServiceRequestRepository;
import org.egov.inbox.repository.builder.V2.InboxQueryBuilder;
import org.egov.inbox.service.V2.validator.ValidatorDefaultImplementation;
import org.egov.inbox.service.WorkflowService;
import org.egov.inbox.util.MDMSUtil;
import org.egov.inbox.web.model.InboxRequest;
import org.egov.inbox.web.model.InboxResponse;
import org.egov.inbox.web.model.InboxSearchCriteria;
import org.egov.inbox.web.model.V2.InboxQueryConfiguration;
import org.egov.inbox.web.model.workflow.ProcessInstanceSearchCriteria;
import org.egov.tracer.model.CustomException;
import org.egov.tracer.model.ServiceCallException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class InboxServiceV2FilterCodesTest {

    private static final int PAGE_SIZE = 1000;

    @Mock private InboxConfiguration config;
    @Mock private InboxQueryBuilder queryBuilder;
    @Mock private ServiceRequestRepository serviceRequestRepository;
    @Mock private WorkflowService workflowService;
    @Mock private ValidatorDefaultImplementation validator;
    @Mock private MDMSUtil mdmsUtil;
    @Mock private VendorMappedAssetResolver vendorMappedAssetResolver;
    @Spy private ObjectMapper mapper = new ObjectMapper();

    @InjectMocks private InboxServiceV2 service;

    private final Map<String, Object> query = new HashMap<>();

    @BeforeEach
    void setUp() {
        when(config.getIndexServiceHost()).thenReturn("http://es/");
        InboxQueryConfiguration configuration = mock(InboxQueryConfiguration.class);
        when(configuration.getIndex()).thenReturn("incident-index");
        when(configuration.getAllowedSearchCriteria()).thenReturn(new ArrayList<>());
        when(mdmsUtil.getConfigFromMDMS(any(), any())).thenReturn(configuration);
        when(queryBuilder.getFilterCodesQuery(any())).thenReturn(query);
    }

    @Test
    void readsEveryPage() {
        List<String> first = codes(0, PAGE_SIZE);
        List<String> second = codes(PAGE_SIZE, 3);
        when(serviceRequestRepository.fetchESResult(any(), any()))
                .thenReturn(page(first, 0), page(second, 0));

        InboxResponse response = service.getInboxResponse(request("LIVELIHOOD_POC", true));

        List<String> all = new ArrayList<>(first);
        all.addAll(second);
        assertEquals(all, response.getFacilityCodes());
        verify(queryBuilder, times(1)).setFilterCodesAfterKey(query, key(first.get(PAGE_SIZE - 1)));
        verify(serviceRequestRepository, times(2)).fetchESResult(any(), any());
    }

    @Test
    void listsEachFacilityAndAssetOnceAndSkipsMissingCodes() {
        Map<String, Object> page = new HashMap<>();
        page.put("buckets", Arrays.asList(
                bucket("ED/1", "ED/1_A"), bucket("ED/1", "ED/1_B"), bucket(null, "ED/2_A"), bucket("ED/3", null)));
        Map<String, Object> response = new HashMap<>();
        response.put("aggregations", Collections.singletonMap("filterCodes", page));
        when(serviceRequestRepository.fetchESResult(any(), any())).thenReturn(response);

        InboxResponse inbox = service.getInboxResponse(request("LIVELIHOOD_POC", true));

        assertEquals(Arrays.asList("ED/1", "ED/3"), inbox.getFacilityCodes());
        assertEquals(Arrays.asList("ED/1_A", "ED/1_B", "ED/2_A"), inbox.getAssetCodes());
    }

    @Test
    void addsTheAssetFilterAfterValidation() {
        when(serviceRequestRepository.fetchESResult(any(), any())).thenReturn(page(codes(0, 1), 0));
        InboxRequest request = request("LIVELIHOOD_POC", true);
        request.getInbox().setAssetCodes(Collections.emptyList());
        doAnswer(call -> {
            assertFalse(request.getInbox().getModuleSearchCriteria().containsKey("assetCodes"));
            return null;
        }).when(validator).validateSearchCriteria(any(InboxRequest.class));

        service.getInboxResponse(request);

        assertEquals(Collections.emptyList(), request.getInbox().getModuleSearchCriteria().get("assetCodes"));
    }

    @Test
    void stopsWhenTheLastPageIsExactlyFull() {
        when(serviceRequestRepository.fetchESResult(any(), any()))
                .thenReturn(page(codes(0, PAGE_SIZE), 0), page(Collections.emptyList(), 0));

        InboxResponse response = service.getInboxResponse(request("LIVELIHOOD_POC", true));

        assertEquals(PAGE_SIZE, response.getFacilityCodes().size());
    }

    @Test
    void returnsAnEmptyListWhenThereAreNoTickets() {
        when(serviceRequestRepository.fetchESResult(any(), any())).thenReturn(page(Collections.emptyList(), 0));

        assertEquals(Collections.emptyList(),
                service.getInboxResponse(request("LIVELIHOOD_POC", true)).getFacilityCodes());
    }

    @Test
    void skipsTheItemAndCountQueries() {
        when(serviceRequestRepository.fetchESResult(any(), any())).thenReturn(page(codes(0, 1), 0));

        service.getInboxResponse(request("LIVELIHOOD_POC", true));

        verify(serviceRequestRepository, times(1)).fetchESResult(any(), any());
        verify(queryBuilder, never()).getESQuery(any(), any(), any());
        verify(queryBuilder, never()).getStatusCountQuery(any());
        verifyNoInteractions(workflowService);
    }

    @Test
    void failsWhenALaterPageFails() {
        when(serviceRequestRepository.fetchESResult(any(), any()))
                .thenReturn(page(codes(0, PAGE_SIZE), 0))
                .thenThrow(new ServiceCallException("down"));

        InboxRequest request = request("LIVELIHOOD_POC", true);
        assertThrows(ServiceCallException.class, () -> service.getInboxResponse(request));
    }

    @Test
    void failsWhenSomeShardsFailed() {
        when(serviceRequestRepository.fetchESResult(any(), any())).thenReturn(page(codes(0, 2), 1));

        InboxRequest request = request("LIVELIHOOD_POC", true);
        assertThrows(CustomException.class, () -> service.getInboxResponse(request));
    }

    @Test
    void scopesAVendorToTheirMappedAssets() {
        when(vendorMappedAssetResolver.resolveMappedAssetIds(any(), any(), any()))
                .thenReturn(Collections.singletonList("Ast/2026/0001"));
        when(serviceRequestRepository.fetchESResult(any(), any())).thenReturn(page(codes(0, 1), 0));
        InboxRequest request = request("LIVELIHOOD_VENDOR", true);

        service.getInboxResponse(request);

        assertEquals(Collections.singletonList("Ast/2026/0001"),
                request.getInbox().getModuleSearchCriteria().get("assetId"));
        verify(queryBuilder).getFilterCodesQuery(request);
    }

    @Test
    void withoutTheFlagTheInboxAnswersAsBefore() {
        Map<String, Object> hits = new HashMap<>();
        hits.put("hits", new ArrayList<>());
        Map<String, Object> esResponse = new HashMap<>();
        esResponse.put("hits", hits);
        esResponse.put("count", 0);
        when(serviceRequestRepository.fetchESResult(any(), any())).thenReturn(esResponse);

        InboxResponse response = service.getInboxResponse(request("LIVELIHOOD_POC", null));

        verify(queryBuilder, never()).getFilterCodesQuery(any());
        verify(queryBuilder, never()).setFilterCodesAfterKey(anyMap(), anyMap());
        JsonNode json = new ObjectMapper().valueToTree(response);
        assertFalse(json.has("facilityCodes"));
        assertFalse(json.has("assetCodes"));
        assertTrue(json.has("items"));
        assertEquals(0, json.get("totalCount").asInt());
    }

    private static List<String> codes(int from, int count) {
        return IntStream.range(from, from + count).mapToObj(i -> "ED/" + i).collect(Collectors.toList());
    }

    private static Map<String, Object> key(String code) {
        return Collections.singletonMap("facilityCode", code);
    }

    private static Map<String, Object> bucket(String facilityCode, String assetCode) {
        Map<String, Object> key = new HashMap<>();
        key.put("facilityCode", facilityCode);
        key.put("assetCode", assetCode);
        return Collections.singletonMap("key", key);
    }

    private static Map<String, Object> page(List<String> codes, int failedShards) {
        Map<String, Object> page = new HashMap<>();
        page.put("buckets", codes.stream()
                .map(code -> Collections.singletonMap("key", (Object) key(code)))
                .collect(Collectors.toList()));
        if (!codes.isEmpty()) {
            page.put("after_key", key(codes.get(codes.size() - 1)));
        }
        Map<String, Object> response = new HashMap<>();
        response.put("_shards", Collections.singletonMap("failed", failedShards));
        response.put("aggregations", Collections.singletonMap("filterCodes", page));
        return response;
    }

    private static InboxRequest request(String roleCode, Boolean includeFilterCodes) {
        Role role = Role.builder().code(roleCode).tenantId("livelihood").build();
        User user = User.builder().uuid("user-1").roles(Arrays.asList(role)).build();
        ProcessInstanceSearchCriteria process = new ProcessInstanceSearchCriteria();
        process.setTenantId("livelihood");
        process.setModuleName("Incident");
        HashMap<String, Object> module = new HashMap<>();
        module.put("tenantId", "livelihood");

        InboxSearchCriteria inbox = new InboxSearchCriteria();
        inbox.setTenantId("livelihood");
        inbox.setProcessSearchCriteria(process);
        inbox.setModuleSearchCriteria(module);
        inbox.setJurisdictionSearchCriteria(new HashMap<>());
        inbox.setIncludeFilterCodes(includeFilterCodes);
        return InboxRequest.builder()
                .RequestInfo(RequestInfo.builder().userInfo(user).build())
                .inbox(inbox)
                .build();
    }
}
