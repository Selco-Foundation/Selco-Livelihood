package org.egov.im.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.im.config.IMConfiguration;
import org.egov.im.producer.Producer;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.UserAnalyticsEvent;
import org.egov.im.web.models.Workflow;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class UserAnalyticsServiceTest {

    private static final String TENANT = "livelihood";
    private static final String TOPIC = "user-analytics-event";
    private static final String MAPPING =
            "LIVELIHOOD_POC:PROGRAM_POC,VENDOR_ADMIN:VENDOR,LIVELIHOOD_VENDOR:VENDOR,COMPLAINT_RESOLVER:VENDOR,COMPLAINANT:END_USER";
    private static final String DESKTOP_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

    @Mock
    private Producer producer;

    @Mock
    private IMConfiguration config;

    private UserAnalyticsService service;

    @BeforeEach
    void setUp() {
        when(config.getUserAnalyticsEnabled()).thenReturn(true);
        when(config.getUserAnalyticsTopic()).thenReturn(TOPIC);
        when(config.getUserAnalyticsApplication()).thenReturn("LIVELIHOOD");
        when(config.getUserAnalyticsPersonaMapping()).thenReturn(MAPPING);
        service = new UserAnalyticsService(producer, config);
        service.init();
    }

    @AfterEach
    void tearDown() {
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    @DisplayName("should publish CREATE with END_USER persona when a complainant raises a ticket")
    void shouldPublishCreateForEndUser() {
        withUserAgent(DESKTOP_UA);

        service.publishIncidentCreate(request(actor("CITIZEN", "COMPLAINANT"), "PENDINGFORASSIGNMENT", null));

        UserAnalyticsEvent event = captureEvent();
        assertEquals("TICKET_CREATED", event.getEventType());
        assertEquals("CREATE", event.getAction());
        assertEquals("END_USER", event.getPrimaryRole());
        assertEquals("COMPLAINANT", event.getSystemRole());
        assertEquals("CITIZEN", event.getUserCategory());
        assertEquals("IM", event.getModule());
        assertEquals("INCIDENT", event.getEntityType());
        assertEquals("INC-001", event.getEntityId());
        assertNull(event.getFromStatus());
        assertEquals("PENDINGFORASSIGNMENT", event.getToStatus());
        assertEquals("WEB", event.getChannel());
        assertEquals("DESKTOP", event.getDeviceType());
        assertEquals("Chrome", event.getBrowser());
        assertNotNull(event.getEventId());
        assertNotNull(event.getEventTime());
    }

    @Test
    @DisplayName("should publish workflow action with from/to status for a vendor update")
    void shouldPublishUpdateForVendor() {
        service.publishIncidentUpdate(request(actor("EMPLOYEE", "LIVELIHOOD_VENDOR"), "RESOLVED", "RESOLVE"),
                "PENDINGFORRESOLUTION");

        UserAnalyticsEvent event = captureEvent();
        assertEquals("TICKET_UPDATED", event.getEventType());
        assertEquals("RESOLVE", event.getAction());
        assertEquals("VENDOR", event.getPrimaryRole());
        assertEquals("PENDINGFORRESOLUTION", event.getFromStatus());
        assertEquals("RESOLVED", event.getToStatus());
    }

    @Test
    @DisplayName("should resolve PROGRAM_POC before VENDOR by mapping order")
    void shouldPreferProgramPoc() {
        service.publishIncidentUpdate(request(actor("EMPLOYEE", "LIVELIHOOD_VENDOR", "LIVELIHOOD_POC"), "CLOSED", "CLOSE"),
                "RESOLVED");

        assertEquals("PROGRAM_POC", captureEvent().getPrimaryRole());
    }

    @Test
    @DisplayName("should not publish for actors without a tracked role")
    void shouldSkipUntrackedActor() {
        service.publishIncidentUpdate(request(actor("EMPLOYEE", "SUPERUSER"), "RESOLVED", "RESOLVE"), "PENDINGFORRESOLUTION");

        verify(producer, never()).push(anyString(), anyString(), any());
    }

    @Test
    @DisplayName("should not publish for SYSTEM actors even if they hold a tracked role")
    void shouldSkipSystemActor() {
        service.publishIncidentCreate(request(actor("SYSTEM", "SYSTEM_USER", "COMPLAINANT"), "PENDINGFORASSIGNMENT", null));
        service.publishIncidentCreate(request(actor("EMPLOYEE", "SYSTEM_USER", "COMPLAINANT"), "PENDINGFORASSIGNMENT", null));

        verify(producer, never()).push(anyString(), anyString(), any());
    }

    @Test
    @DisplayName("should not publish when disabled")
    void shouldSkipWhenDisabled() {
        when(config.getUserAnalyticsEnabled()).thenReturn(false);

        service.publishIncidentCreate(request(actor("CITIZEN", "COMPLAINANT"), "PENDINGFORASSIGNMENT", null));

        verify(producer, never()).push(anyString(), anyString(), any());
    }

    @Test
    @DisplayName("should handle an update without a workflow and without a request context")
    void shouldHandleNullWorkflowAndNoRequestContext() {
        service.publishIncidentUpdate(request(actor("EMPLOYEE", "LIVELIHOOD_POC"), "RESOLVED", null), "RESOLVED");

        UserAnalyticsEvent event = captureEvent();
        assertNull(event.getAction());
        assertEquals("UNKNOWN", event.getDeviceType());
    }

    @Test
    @DisplayName("should swallow producer errors")
    void shouldSwallowProducerErrors() {
        doThrow(new RuntimeException("kafka down")).when(producer).push(anyString(), anyString(), any());

        service.publishIncidentCreate(request(actor("CITIZEN", "COMPLAINANT"), "PENDINGFORASSIGNMENT", null));
    }

    @Test
    @DisplayName("should not carry PII of the actor")
    void shouldNotCarryPii() throws Exception {
        service.publishIncidentCreate(request(actor("CITIZEN", "COMPLAINANT"), "PENDINGFORASSIGNMENT", null));

        String json = new ObjectMapper().writeValueAsString(captureEvent());
        assertFalse(json.contains("9999999999"));
        assertFalse(json.contains("someone@example.com"));
    }

    @Test
    @DisplayName("should serialise null fields instead of dropping them")
    void shouldSerialiseNullFields() throws Exception {
        service.publishIncidentCreate(request(actor("CITIZEN", "COMPLAINANT"), "PENDINGFORASSIGNMENT", null));

        String json = new ObjectMapper().writeValueAsString(captureEvent());
        assertTrue(json.contains("\"state\":null"));
    }

    private UserAnalyticsEvent captureEvent() {
        ArgumentCaptor<Object> captor = ArgumentCaptor.forClass(Object.class);
        verify(producer).push(eq(TENANT), eq(TOPIC), captor.capture());
        return (UserAnalyticsEvent) captor.getValue();
    }

    private static void withUserAgent(String userAgent) {
        MockHttpServletRequest httpRequest = new MockHttpServletRequest();
        httpRequest.addHeader("User-Agent", userAgent);
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(httpRequest));
    }

    private static User actor(String type, String... roleCodes) {
        List<Role> roles = Arrays.stream(roleCodes)
                .map(code -> Role.builder().code(code).tenantId(TENANT).build())
                .collect(Collectors.toList());
        return User.builder().uuid("uuid-1").userName("user1").type(type).tenantId(TENANT)
                .mobileNumber("9999999999").emailId("someone@example.com").roles(roles).build();
    }

    private static IncidentRequest request(User actor, String toStatus, String action) {
        Incident incident = new Incident();
        incident.setTenantId(TENANT);
        incident.setIncidentId("INC-001");
        incident.setApplicationStatus(toStatus);
        Workflow workflow = null;
        if (action != null) {
            workflow = new Workflow();
            workflow.setAction(action);
        }
        return IncidentRequest.builder()
                .requestInfo(RequestInfo.builder().userInfo(actor).build())
                .incident(incident)
                .workflow(workflow)
                .build();
    }
}
