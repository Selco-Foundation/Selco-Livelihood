package org.egov.user.domain.service;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Map;

import javax.servlet.http.HttpServletRequest;

import org.egov.tracer.kafka.CustomKafkaTemplate;
import org.egov.user.domain.model.Role;
import org.egov.user.domain.model.User;
import org.egov.user.domain.model.analytics.UserAnalyticsEvent;
import org.egov.user.domain.model.enums.UserType;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.runners.MockitoJUnitRunner;
import org.springframework.test.util.ReflectionTestUtils;

import com.fasterxml.jackson.databind.ObjectMapper;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.mockito.Matchers.any;
import static org.mockito.Matchers.anyString;
import static org.mockito.Matchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@RunWith(MockitoJUnitRunner.class)
public class LoginAnalyticsServiceTest {

    private static final String TOPIC = "user-analytics-event";
    private static final String MAPPING =
            "LIVELIHOOD_POC:PROGRAM_POC,VENDOR_ADMIN:VENDOR,LIVELIHOOD_VENDOR:VENDOR,COMPLAINT_RESOLVER:VENDOR,COMPLAINANT:END_USER";
    private static final String ANDROID_UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) Chrome/120.0.0.0 Mobile Safari/537.36";

    @InjectMocks
    private LoginAnalyticsService service;

    @Mock
    private CustomKafkaTemplate<String, Object> kafkaTemplate;

    private HttpServletRequest request;

    @Before
    public void setUp() {
        ReflectionTestUtils.setField(service, "userAnalyticsTopic", TOPIC);
        ReflectionTestUtils.setField(service, "enabled", true);
        ReflectionTestUtils.setField(service, "application", "LIVELIHOOD");
        ReflectionTestUtils.setField(service, "personaMapping", MAPPING);
        service.init();
        request = mock(HttpServletRequest.class);
        when(request.getHeader("User-Agent")).thenReturn(ANDROID_UA);
    }

    @Test
    public void test_should_publish_login_success_for_end_user() {
        service.publishLoginSuccess(user(UserType.CITIZEN, "COMPLAINANT"), request);

        UserAnalyticsEvent event = captureEvent();
        assertEquals("LOGIN_SUCCESS", event.getEventType());
        assertEquals("END_USER", event.getPrimaryRole());
        assertEquals("COMPLAINANT", event.getSystemRole());
        assertEquals("CITIZEN", event.getUserCategory());
        assertEquals("LIVELIHOOD", event.getApplication());
        assertEquals("USER", event.getModule());
        assertEquals("USER", event.getEntityType());
        assertEquals("uuid-1", event.getEntityId());
        assertEquals("MOBILE", event.getDeviceType());
        assertEquals("WEB", event.getChannel());
        assertNull(event.getFailureReason());
        assertNotNull(event.getEventId());
        assertNotNull(event.getEventTime());
    }

    @Test
    public void test_should_prefer_program_poc_over_vendor_by_mapping_order() {
        service.publishLoginSuccess(user(UserType.EMPLOYEE, "LIVELIHOOD_VENDOR", "LIVELIHOOD_POC"), request);

        UserAnalyticsEvent event = captureEvent();
        assertEquals("PROGRAM_POC", event.getPrimaryRole());
        assertEquals("LIVELIHOOD_POC", event.getSystemRole());
    }

    @Test
    public void test_should_publish_failure_reason() {
        service.publishLoginFailure(LoginAnalyticsService.REASON_INVALID_CREDENTIALS,
                user(UserType.EMPLOYEE, "VENDOR_ADMIN"), request);

        UserAnalyticsEvent event = captureEvent();
        assertEquals("LOGIN_FAILED", event.getEventType());
        assertEquals("VENDOR", event.getPrimaryRole());
        assertEquals("INVALID_CREDENTIALS", event.getFailureReason());
    }

    @Test
    public void test_should_not_publish_for_untracked_roles() {
        service.publishLoginSuccess(user(UserType.EMPLOYEE, "SUPERUSER", "FIELD_STAFF"), request);

        verify(kafkaTemplate, never()).send(anyString(), any());
    }

    @Test
    public void test_should_not_publish_for_unknown_user() {
        service.publishLoginFailure(LoginAnalyticsService.REASON_INVALID_CREDENTIALS, null, request);

        verify(kafkaTemplate, never()).send(anyString(), any());
    }

    @Test
    public void test_should_not_publish_when_disabled() {
        ReflectionTestUtils.setField(service, "enabled", false);

        service.publishLoginSuccess(user(UserType.CITIZEN, "COMPLAINANT"), request);

        verify(kafkaTemplate, never()).send(anyString(), any());
    }

    @Test
    public void test_should_swallow_kafka_errors() {
        doThrow(new RuntimeException("kafka down")).when(kafkaTemplate).send(anyString(), any());

        service.publishLoginSuccess(user(UserType.CITIZEN, "COMPLAINANT"), request);
    }

    @Test
    public void test_should_not_carry_pii_in_event_user() throws Exception {
        service.publishLoginSuccess(user(UserType.CITIZEN, "COMPLAINANT"), request);

        String json = new ObjectMapper().writeValueAsString(captureEvent());
        assertFalse(json.contains("9999999999"));
        assertFalse(json.contains("someone@example.com"));
        assertFalse(json.contains("secret"));
    }

    @Test
    public void test_should_serialise_null_fields() throws Exception {
        service.publishLoginSuccess(user(UserType.CITIZEN, "COMPLAINANT"), request);

        String json = new ObjectMapper().writeValueAsString(captureEvent());
        assertTrue(json.contains("\"failure_reason\":null"));
    }

    @Test
    public void test_should_ignore_malformed_mapping_entries() {
        Map<String, String> mapping = LoginAnalyticsService.parsePersonaMapping("A:X, bad ,B:Y,:Z");
        assertEquals(2, mapping.size());
        assertEquals("X", mapping.get("A"));
        assertEquals("Y", mapping.get("B"));
    }

    private UserAnalyticsEvent captureEvent() {
        ArgumentCaptor<Object> captor = ArgumentCaptor.forClass(Object.class);
        verify(kafkaTemplate).send(eq(TOPIC), captor.capture());
        return (UserAnalyticsEvent) captor.getValue();
    }

    private static User user(UserType type, String... roleCodes) {
        HashSet<Role> roles = new HashSet<>();
        for (String code : Arrays.asList(roleCodes)) {
            roles.add(Role.builder().code(code).tenantId("livelihood").build());
        }
        return User.builder().uuid("uuid-1").username("user1").tenantId("livelihood").type(type)
                .mobileNumber("9999999999").emailId("someone@example.com").password("secret")
                .roles(roles).build();
    }
}
