package org.egov.asset.service;

import org.egov.asset.config.Configuration;
import org.egov.asset.util.MdmsUtil;
import org.egov.common.contract.request.RequestInfo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AssetLocalizationServiceTest {

    @Mock
    private RestTemplate restTemplate;
    @Mock
    private Configuration configuration;
    @Mock
    private MdmsUtil mdmsUtil;

    @InjectMocks
    private AssetLocalizationService service;

    @BeforeEach
    void setUp() {
        when(configuration.getLocalizationHost()).thenReturn("http://localization");
        when(configuration.getLocalizationContextPath()).thenReturn("/localization/messages/v1");
        when(configuration.getLocalizationSearchPath()).thenReturn("/_search");
        when(configuration.getLocalizationTenantId()).thenReturn("livelihood");
    }

    @Test
    @DisplayName("should resolve BOUNDARY_<code> labels like the facility index and fall back to the last segment")
    void resolvesLabelsWithFallback() {
        when(restTemplate.postForObject(anyString(), any(), eq(Map.class))).thenReturn(Map.of("messages", List.of(
                Map.of("code", "BOUNDARY_INDIA_KARNATAKA", "message", "Karnataka"),
                Map.of("code", "BOUNDARY_INDIA_KARNATAKA_KOPPAL", "message", "Koppal"))));

        Map<String, String> labels = service.resolveBoundaryLabels(new RequestInfo(),
                List.of("INDIA_KARNATAKA", "INDIA_KARNATAKA_KOPPAL", "INDIA_KARNATAKA_KOPPAL_YELBURGA"));

        assertEquals("Karnataka", labels.get("INDIA_KARNATAKA"));
        assertEquals("Koppal", labels.get("INDIA_KARNATAKA_KOPPAL"));
        assertEquals("YELBURGA", labels.get("INDIA_KARNATAKA_KOPPAL_YELBURGA"), "no localization -> last segment");

        ArgumentCaptor<String> url = ArgumentCaptor.forClass(String.class);
        verify(restTemplate).postForObject(url.capture(), any(), eq(Map.class));
        assertTrue(url.getValue().startsWith("http://localization/localization/messages/v1/_search?"));
        assertTrue(url.getValue().contains("module=rainmaker-livelihood"));
        assertTrue(url.getValue().contains("locale=en_IN"));
        assertTrue(url.getValue().contains("BOUNDARY_INDIA_KARNATAKA_KOPPAL_YELBURGA"));
    }

    @Test
    @DisplayName("should not throw and use the fallback when localization is down")
    void fallsBackWhenLocalizationFails() {
        when(restTemplate.postForObject(anyString(), any(), eq(Map.class))).thenThrow(new RuntimeException("down"));

        Map<String, String> labels = service.resolveBoundaryLabels(new RequestInfo(), List.of("INDIA_KARNATAKA"));

        assertEquals("KARNATAKA", labels.get("INDIA_KARNATAKA"));
    }

    @Test
    @DisplayName("should not call localization for no codes")
    void noCodes() {
        assertTrue(service.resolveBoundaryLabels(new RequestInfo(), List.of()).isEmpty());
        verifyNoInteractions(restTemplate);
    }
}
