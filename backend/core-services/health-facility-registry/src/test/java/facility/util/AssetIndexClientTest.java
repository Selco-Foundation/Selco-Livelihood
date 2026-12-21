package facility.util;

import facility.config.Configuration;
import org.egov.common.contract.request.RequestInfo;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AssetIndexClientTest {

    @Mock
    private Configuration configs;
    @Mock
    private RestTemplate restTemplate;

    @InjectMocks
    private AssetIndexClient client;

    @AfterEach
    void tearDown() {
        client.shutdown();
    }

    @Test
    @DisplayName("should ask asset-registry to reindex the facility's assets")
    @SuppressWarnings("unchecked")
    void postsFacilityReindex() {
        when(configs.getAssetRegistryHost()).thenReturn("http://asset-registry:8080");
        when(configs.getAssetReindexPath()).thenReturn("/asset-registry/v1/asset/_reindex-index");
        when(configs.getAssetReindexDelayMs()).thenReturn(0L);
        RequestInfo requestInfo = new RequestInfo();

        client.reindexFacilityAssets("livelihood", "F-1", requestInfo);

        ArgumentCaptor<Object> payload = ArgumentCaptor.forClass(Object.class);
        verify(restTemplate, timeout(2000)).postForObject(
                eq("http://asset-registry:8080/asset-registry/v1/asset/_reindex-index"), payload.capture(), eq(Map.class));
        Map<String, Object> body = (Map<String, Object>) payload.getValue();
        assertEquals("livelihood", body.get("tenantId"));
        assertEquals(List.of("F-1"), body.get("facilityIds"));
        assertEquals(requestInfo, body.get("RequestInfo"));
    }

    @Test
    @DisplayName("should skip when the asset-registry host is not configured")
    void skipsWithoutHost() {
        when(configs.getAssetRegistryHost()).thenReturn("");

        client.reindexFacilityAssets("livelihood", "F-1", new RequestInfo());

        verifyNoInteractions(restTemplate);
    }

    @Test
    @DisplayName("should not fail the caller when asset-registry is down")
    void swallowsFailure() {
        when(configs.getAssetRegistryHost()).thenReturn("http://asset-registry:8080");
        when(configs.getAssetReindexPath()).thenReturn("/asset-registry/v1/asset/_reindex-index");
        when(configs.getAssetReindexDelayMs()).thenReturn(0L);
        when(restTemplate.postForObject(any(String.class), any(), eq(Map.class))).thenThrow(new RuntimeException("down"));

        assertDoesNotThrow(() -> client.reindexFacilityAssets("livelihood", "F-1", new RequestInfo()));

        verify(restTemplate, timeout(2000)).postForObject(any(String.class), any(), eq(Map.class));
    }
}
