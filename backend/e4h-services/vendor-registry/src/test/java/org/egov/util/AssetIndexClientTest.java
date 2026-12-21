package org.egov.util;

import org.egov.common.contract.request.RequestInfo;
import org.egov.config.Configuration;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AssetIndexClientTest {

    @Mock
    private Configuration configuration;
    @Mock
    private RestTemplate restTemplate;

    @InjectMocks
    private AssetIndexClient client;

    @AfterEach
    void tearDown() {
        client.shutdown();
    }

    @Test
    @DisplayName("should ask asset-registry to reindex assets mapped to the organisations")
    @SuppressWarnings("unchecked")
    void postsOrganisationReindex() {
        when(configuration.getAssetHost()).thenReturn("http://asset-registry:8080");
        when(configuration.getAssetReindexPath()).thenReturn("/asset-registry/v1/asset/_reindex-index");
        when(configuration.getAssetReindexDelayMs()).thenReturn(0L);

        client.reindexOrganisationAssets("livelihood", List.of("ORG-1"), new RequestInfo());

        ArgumentCaptor<Object> payload = ArgumentCaptor.forClass(Object.class);
        verify(restTemplate, timeout(2000)).postForObject(
                eq("http://asset-registry:8080/asset-registry/v1/asset/_reindex-index"), payload.capture(), eq(Map.class));
        Map<String, Object> body = (Map<String, Object>) payload.getValue();
        assertEquals("livelihood", body.get("tenantId"));
        assertEquals(List.of("ORG-1"), body.get("organisationIds"));
    }

    @Test
    @DisplayName("should skip when the asset-registry host is not configured")
    void skipsWithoutHost() {
        when(configuration.getAssetHost()).thenReturn(null);

        client.reindexOrganisationAssets("livelihood", List.of("ORG-1"), new RequestInfo());

        verifyNoInteractions(restTemplate);
    }

    @Test
    @DisplayName("should skip when no organisation ids are given")
    void skipsWithoutOrganisations() {
        when(configuration.getAssetHost()).thenReturn("http://asset-registry:8080");
        when(configuration.getAssetReindexPath()).thenReturn("/asset-registry/v1/asset/_reindex-index");

        client.reindexOrganisationAssets("livelihood", List.of(), new RequestInfo());

        verifyNoInteractions(restTemplate);
    }
}
