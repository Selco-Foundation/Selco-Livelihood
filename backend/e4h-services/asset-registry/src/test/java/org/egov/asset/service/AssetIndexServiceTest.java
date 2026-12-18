package org.egov.asset.service;

import digit.models.coremodels.AuditDetails;
import org.egov.asset.config.Configuration;
import org.egov.asset.kafka.Producer;
import org.egov.asset.mapper.AssetRowMapper;
import org.egov.asset.util.FacilityUtil;
import org.egov.asset.util.VendorUtil;
import org.egov.asset.web.models.Asset;
import org.egov.asset.web.models.AssetIndex;
import org.egov.asset.web.models.AssetReindexRequest;
import org.egov.asset.web.models.AssetReindexResponse;
import org.egov.asset.web.models.AssetVendor;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.InjectMocks;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AssetIndexServiceTest {

    private static final String TENANT = "livelihood";
    private static final String TOPIC = "save-asset-indexer";

    @Mock
    private JdbcTemplate jdbcTemplate;
    @Spy
    private AssetRowMapper assetRowMapper = new AssetRowMapper();
    @Mock
    private FacilityUtil facilityUtil;
    @Mock
    private VendorUtil vendorUtil;
    @Mock
    private Producer producer;
    @Mock
    private Configuration configuration;
    @Mock
    private AssetLocalizationService assetLocalizationService;

    @InjectMocks
    private AssetIndexService service;

    private final RequestInfo requestInfo = new RequestInfo();

    @BeforeEach
    void setUp() {
        when(configuration.isAssetIndexEnabled()).thenReturn(true);
        when(configuration.getAssetIndexTopic()).thenReturn(TOPIC);
    }

    private static Asset asset(String assetId, String facilityId, String vendorId) {
        return Asset.builder().assetId(assetId).tenantId(TENANT).facilityID(facilityId).vendorId(vendorId).build();
    }

    private static Map<String, Object> facility() {
        Map<String, Object> facility = new HashMap<>();
        facility.put("facility_id", "F-1");
        facility.put("facility_name", "Ravi Flour Mill");
        facility.put("endUserType", "INDIVIDUAL");
        facility.put("end_user_uuid", "eu-uuid");
        facility.put("facility_poc_name", "Ravi");
        facility.put("facility_poc_username", "ravi01");
        facility.put("facility_poc_phone", "9876543210");
        facility.put("facility_poc_email", "ravi@example.com");
        facility.put("facility_category", "LIVELIHOOD");
        facility.put("facility_status", "ACTIVE");
        facility.put("isActive", true);
        facility.put("boundary", Map.of("state", "INDIA_KARNATAKA", "district", "INDIA_KARNATAKA_KOPPAL",
                "block", "INDIA_KARNATAKA_KOPPAL_YELBURGA"));
        facility.put("address", Map.of("latitude", 13.34, "longitude", 74.74));
        return facility;
    }

    private static AssetVendor vendor() {
        return AssetVendor.builder().userId("v-user").userName("vendor01").name("Suresh").mobileNumber("9000000001")
                .organisationId("ORG-1").organisationName("Sun Solar Pvt Ltd").orgNumber("ORG/2026/1").build();
    }

    @SuppressWarnings("unchecked")
    private List<AssetIndex> pushedDocuments(int times) {
        ArgumentCaptor<Object> captor = ArgumentCaptor.forClass(Object.class);
        verify(producer, times(times)).push(eq(TOPIC), captor.capture());
        Map<String, Object> message = (Map<String, Object>) captor.getValue();
        return (List<AssetIndex>) message.get(AssetIndexService.MESSAGE_KEY);
    }

    @SuppressWarnings("unchecked")
    private void stubPages(List<Asset>... pages) {
        var stub = when(jdbcTemplate.query(anyString(), any(Object[].class), any(RowMapper.class)));
        for (List<Asset> page : pages) {
            stub = stub.thenReturn(page);
        }
        stub.thenReturn(List.of());
    }

    @SuppressWarnings("unchecked")
    private ArgumentCaptor<String> captureSql(ArgumentCaptor<Object[]> params) {
        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        verify(jdbcTemplate, atLeastOnce()).query(sql.capture(), params.capture(), any(RowMapper.class));
        return sql;
    }

    @Test
    @DisplayName("should map asset, end user, boundary and the asset's own vendor into the document")
    void toIndexMapsEverything() {
        Asset asset = asset("A-1", "F-1", "v-user");
        asset.setName("Flour Mill 3HP");
        asset.setSystem("AC");
        asset.setWarrantyStartDate(new Date(1000L));
        asset.setWarrantyEndDate(new Date(2000L));
        asset.setAuditDetails(AuditDetails.builder().createdBy("ingest").createdTime(10L).lastModifiedTime(20L).build());

        Map<String, String> labels = Map.of("INDIA_KARNATAKA", "Karnataka", "INDIA_KARNATAKA_KOPPAL", "Koppal",
                "INDIA_KARNATAKA_KOPPAL_YELBURGA", "Yelburga");

        AssetIndex doc = AssetIndexService.toIndex(asset, facility(), vendor(), labels, 99L);

        assertEquals("A-1", doc.getAssetId());
        assertEquals("Flour Mill 3HP", doc.getName());
        assertEquals(1000L, doc.getWarrantyStartDate());
        assertEquals(2000L, doc.getWarrantyEndDate());
        assertEquals("ingest", doc.getCreatedBy());
        assertEquals(20L, doc.getLastModifiedTime());
        assertEquals(99L, doc.getSyncedTime());

        assertEquals("F-1", doc.getEndUser().getFacilityId());
        assertEquals("Ravi Flour Mill", doc.getEndUser().getName());
        assertEquals("INDIVIDUAL", doc.getEndUser().getEndUserType());
        assertEquals("9876543210", doc.getEndUser().getPocPhone(), "phone is stored in full");
        assertEquals(Boolean.TRUE, doc.getEndUser().getIsActive());

        // Same fields and values as the facility index, so Kibana filters apply to both
        assertEquals("F-1", doc.getFacilityId());
        assertEquals("Karnataka", doc.getState());
        assertEquals("Koppal", doc.getDistrict());
        assertEquals("Yelburga", doc.getBlock());
        assertEquals("INDIA", doc.getBoundary().getCountryCode());
        assertEquals("INDIA_KARNATAKA", doc.getBoundary().getStateCode());
        assertEquals("INDIA_KARNATAKA_KOPPAL", doc.getBoundary().getDistrictCode());
        assertEquals("INDIA_KARNATAKA_KOPPAL_YELBURGA", doc.getBoundary().getBlockCode());
        assertEquals("13.34,74.74", doc.getGeoPoint());
        assertEquals("Suresh", doc.getMappedVendorName(), "vendor user's display name, as on the facility index");
        assertEquals("vendor01", doc.getMappedVendorUserName());

        assertEquals("v-user", doc.getVendor().getVendorId());
        assertTrue(doc.getVendor().getIsMapped());
        assertEquals("ORG-1", doc.getVendor().getOrganisationId());
        assertEquals("Sun Solar Pvt Ltd", doc.getVendor().getOrganisationName());
    }

    @Test
    @DisplayName("should keep the facility id and mark the vendor unmapped when nothing resolves")
    void toIndexWithoutFacilityOrVendor() {
        AssetIndex doc = AssetIndexService.toIndex(asset("A-1", "F-404", null), null, null, Map.of(), 1L);

        assertEquals("F-404", doc.getEndUser().getFacilityId());
        assertNull(doc.getEndUser().getName());
        assertNull(doc.getState());
        assertNull(doc.getBoundary());
        assertNull(doc.getGeoPoint());
        assertFalse(doc.getVendor().getIsMapped());
        assertNull(doc.getVendor().getOrganisationName());
        assertNull(doc.getMappedVendorName());
    }

    @Test
    @DisplayName("should fall back to the code's last segment when a boundary label is missing")
    void toIndexLabelFallback() {
        AssetIndex doc = AssetIndexService.toIndex(asset("A-1", "F-1", null), facility(), null, Map.of(), 1L);

        assertEquals("KARNATAKA", doc.getState());
        assertEquals("YELBURGA", doc.getBlock());
    }

    @Test
    @DisplayName("should use the organisation name as mappedVendorName when the vendorId is an organisation")
    void toIndexOrganisationVendor() {
        AssetVendor organisation = AssetVendor.builder().organisationId("ORG-1").organisationName("Sun Solar Pvt Ltd").build();

        AssetIndex doc = AssetIndexService.toIndex(asset("A-1", "F-1", "ORG-1"), null, organisation, Map.of(), 1L);

        assertEquals("Sun Solar Pvt Ltd", doc.getMappedVendorName());
        assertNull(doc.getMappedVendorUserName());
    }

    @Test
    @DisplayName("should push one document per top-level asset to the index topic")
    void indexAsyncPushesTopLevelAssets() {
        when(facilityUtil.searchFacilitiesWithBoundary(any(), eq(TENANT), anyCollection())).thenReturn(Map.of("F-1", facility()));
        when(vendorUtil.resolveVendorsById(any(), eq(TENANT), any())).thenReturn(Map.of("v-user", vendor()));
        when(assetLocalizationService.resolveBoundaryLabels(any(), anyCollection()))
                .thenReturn(Map.of("INDIA_KARNATAKA", "Karnataka"));

        service.indexAsync(List.of(asset("A-1", "F-1", "v-user")), requestInfo);

        verify(facilityUtil).searchFacilitiesWithBoundary(requestInfo, TENANT, Set.of("F-1"));
        verify(vendorUtil).resolveVendorsById(requestInfo, TENANT, Set.of("v-user"));
        verify(assetLocalizationService).resolveBoundaryLabels(requestInfo,
                Set.of("INDIA_KARNATAKA", "INDIA_KARNATAKA_KOPPAL", "INDIA_KARNATAKA_KOPPAL_YELBURGA"));
        List<AssetIndex> docs = pushedDocuments(1);
        assertEquals(1, docs.size());
        assertEquals("Sun Solar Pvt Ltd", docs.get(0).getVendor().getOrganisationName());
        assertEquals("Karnataka", docs.get(0).getState());
    }

    @Test
    @DisplayName("should not index units")
    void indexAsyncSkipsUnits() {
        Asset unit = asset("A-2", "F-1", "v-user");
        unit.setParentId("A-1");

        service.indexAsync(List.of(unit), requestInfo);

        verifyNoInteractions(facilityUtil, vendorUtil, producer);
    }

    @Test
    @DisplayName("should do nothing when the index is disabled")
    void indexAsyncDisabled() {
        when(configuration.isAssetIndexEnabled()).thenReturn(false);

        service.indexAsync(List.of(asset("A-1", "F-1", "v-user")), requestInfo);

        verifyNoInteractions(facilityUtil, vendorUtil, producer);
    }

    @Test
    @DisplayName("should not publish and not throw when the facility lookup fails")
    void indexAsyncSwallowsLookupFailure() {
        when(facilityUtil.searchFacilitiesWithBoundary(any(), any(), anyCollection()))
                .thenThrow(new RuntimeException("facility-service down"));

        assertDoesNotThrow(() -> service.indexAsync(List.of(asset("A-1", "F-1", "v-user")), requestInfo));

        verifyNoInteractions(producer);
    }

    @Test
    @DisplayName("should reindex in batches until a short page")
    void reindexPagesThroughAllAssets() {
        List<Asset> fullPage = IntStream.range(0, AssetIndexService.BATCH_SIZE)
                .mapToObj(i -> asset("A-" + i, "F-1", null)).collect(Collectors.toList());
        stubPages(fullPage, List.of(asset("A-last", "F-1", null)));
        when(facilityUtil.searchFacilitiesWithBoundary(any(), any(), anyCollection())).thenReturn(Map.of());
        when(vendorUtil.resolveVendorsById(any(), any(), any())).thenReturn(Map.of());

        AssetReindexResponse response = service.reindex(AssetReindexRequest.builder().requestInfo(requestInfo).tenantId(TENANT).build());

        assertEquals(AssetIndexService.BATCH_SIZE + 1, response.getScanned());
        assertEquals(AssetIndexService.BATCH_SIZE + 1, response.getReindexed());
        assertEquals(0, response.getFailed());
        verify(producer, times(2)).push(eq(TOPIC), any());

        ArgumentCaptor<Object[]> params = ArgumentCaptor.forClass(Object[].class);
        ArgumentCaptor<String> sql = captureSql(params);
        assertTrue(sql.getValue().contains("parent_id IS NULL"), "only top-level assets");
        Object[] secondPage = params.getAllValues().get(1);
        assertEquals(AssetIndexService.BATCH_SIZE, secondPage[secondPage.length - 1], "second page offset");
    }

    @Test
    @DisplayName("should count a failed batch and report it without stopping")
    void reindexCountsFailures() {
        stubPages(List.of(asset("A-1", "F-1", null)));
        when(facilityUtil.searchFacilitiesWithBoundary(any(), any(), anyCollection()))
                .thenThrow(new RuntimeException("facility-service down"));

        AssetReindexResponse response = service.reindex(AssetReindexRequest.builder().requestInfo(requestInfo).tenantId(TENANT).build());

        assertEquals(1, response.getScanned());
        assertEquals(0, response.getReindexed());
        assertEquals(1, response.getFailed());
        assertEquals(1, response.getErrors().size());
        assertTrue(response.getErrors().get(0).contains("facility-service down"));
        verifyNoInteractions(producer);
    }

    @Test
    @DisplayName("should filter by the organisation id and its users' ids for an organisation reindex")
    void reindexByOrganisation() {
        when(vendorUtil.findVendorIdsForOrganisations(requestInfo, TENANT, List.of("ORG-1")))
                .thenReturn(new LinkedHashSet<>(List.of("ORG-1", "v-user")));
        stubPages();

        service.reindex(AssetReindexRequest.builder().requestInfo(requestInfo).tenantId(TENANT)
                .organisationIds(List.of("ORG-1")).build());

        ArgumentCaptor<Object[]> params = ArgumentCaptor.forClass(Object[].class);
        ArgumentCaptor<String> sql = captureSql(params);
        assertTrue(sql.getValue().contains("vendor_id IN (?,?)"));
        List<Object> values = Arrays.asList(params.getValue());
        assertTrue(values.containsAll(List.of("ORG-1", "v-user")));
    }

    @Test
    @DisplayName("should filter by facility id and treat an empty assetIds list as no filter")
    void reindexByFacility() {
        stubPages();

        service.reindex(AssetReindexRequest.builder().requestInfo(requestInfo).tenantId(TENANT)
                .assetIds(List.of()).facilityIds(List.of("F-1")).build());

        ArgumentCaptor<Object[]> params = ArgumentCaptor.forClass(Object[].class);
        ArgumentCaptor<String> sql = captureSql(params);
        assertTrue(sql.getValue().contains("facility_id IN (?)"));
        assertFalse(sql.getValue().contains("asset_id IN"));
        assertFalse(sql.getValue().contains("1=0"));
        verifyNoInteractions(vendorUtil);
    }

    @Test
    @DisplayName("should reject a reindex when the index is disabled")
    void reindexDisabled() {
        when(configuration.isAssetIndexEnabled()).thenReturn(false);

        CustomException e = assertThrows(CustomException.class, () ->
                service.reindex(AssetReindexRequest.builder().tenantId(TENANT).build()));

        assertEquals("ASSET_INDEX_DISABLED", e.getCode());
        verifyNoInteractions(jdbcTemplate, producer);
    }
}
