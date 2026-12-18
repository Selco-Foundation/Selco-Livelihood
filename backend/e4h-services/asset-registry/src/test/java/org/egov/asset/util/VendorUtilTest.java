package org.egov.asset.util;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.asset.config.Configuration;
import org.egov.asset.repository.ServiceRequestRepository;
import org.egov.common.contract.request.RequestInfo;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VendorUtilTest {

    @Mock
    private ServiceRequestRepository serviceRequestRepository;
    @Mock
    private Configuration configuration;
    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();

    @InjectMocks
    private VendorUtil vendorUtil;

    @Test
    @DisplayName("should return the organisation ids plus the UUIDs of their users")
    @SuppressWarnings("unchecked")
    void findVendorIdsForOrganisations() {
        when(configuration.getVendorHost()).thenReturn("http://vendor");
        when(configuration.getVendorOrgUserSearchPath()).thenReturn("/vendor/organisation/v1/user/_search");
        when(serviceRequestRepository.fetchResult(any(StringBuilder.class), any(), eq(Map.class))).thenReturn(Map.of(
                "OrgUsers", List.of(
                        Map.of("userId", "u-1"),
                        Map.of("user", Map.of("uuid", "u-2")),
                        Map.of("isDeleted", true, "userId", "u-3"))));

        Set<String> vendorIds = vendorUtil.findVendorIdsForOrganisations(new RequestInfo(), "livelihood", List.of("ORG-1"));

        assertEquals(List.of("ORG-1", "u-1", "u-2", "u-3"), List.copyOf(vendorIds), "deleted users are kept: assets may still point at them");
        ArgumentCaptor<Object> body = ArgumentCaptor.forClass(Object.class);
        verify(serviceRequestRepository).fetchResult(any(StringBuilder.class), body.capture(), eq(Map.class));
        Map<String, Object> criteria = (Map<String, Object>) ((Map<String, Object>) body.getValue()).get("OrgUser");
        assertEquals(List.of("ORG-1"), criteria.get("organizationIds"));
    }

    @Test
    @DisplayName("should not call vendor-registry for no organisations")
    void findVendorIdsForNoOrganisations() {
        assertTrue(vendorUtil.findVendorIdsForOrganisations(new RequestInfo(), "livelihood", List.of()).isEmpty());
        verifyNoInteractions(serviceRequestRepository);
    }
}
