package org.selco.e4h.repository;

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
import org.selco.e4h.config.UserAnalyticsProperties;
import org.selco.e4h.util.UpdateUtils;
import org.selco.e4h.web.models.analytics.PeriodActivity;
import org.selco.e4h.web.models.analytics.RoleActivity;
import org.springframework.http.HttpEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class UserAnalyticsRepositoryTest {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final Instant FROM = Instant.parse("2026-12-06T18:30:00Z");
    private static final Instant TO = Instant.parse("2026-12-13T18:30:00Z");
    /** 08 Dec 2026 00:00 IST */
    private static final long DAY_MILLIS = Instant.parse("2026-12-07T18:30:00Z").toEpochMilli();

    @Mock
    private RestTemplate restTemplate;

    @Mock
    private UpdateUtils updateUtils;

    @Mock
    private UserAnalyticsProperties properties;

    @InjectMocks
    private UserAnalyticsRepository repository;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(repository, "esHost", "https://es");
        ReflectionTestUtils.setField(repository, "esPort", 9200);
        when(updateUtils.getESEncodedCredentials()).thenReturn("Basic abc");
        when(properties.getIndex()).thenReturn("user-analytics-report");
        when(properties.getApplication()).thenReturn("LIVELIHOOD");
        when(properties.getEventTimeField()).thenReturn("Data.event_time");
        when(properties.getEventTypeField()).thenReturn("Data.event_type");
        when(properties.getApplicationField()).thenReturn("Data.application");
        when(properties.getPrimaryRoleField()).thenReturn("Data.primary_role");
        when(properties.getUserUuidField()).thenReturn("Data.user.uuid");
        when(properties.getDeviceTypeField()).thenReturn("Data.device_type");
        when(properties.getFailureReasonField()).thenReturn("Data.failure_reason");
        when(properties.getActionField()).thenReturn("Data.action");
        when(properties.getCompositePageSize()).thenReturn(2);
    }

    @Test
    @DisplayName("should filter by tracked event types, application and time window")
    @SuppressWarnings("unchecked")
    void shouldBuildFilteredQuery() {
        when(restTemplate.postForObject(anyString(), any(), eq(Map.class))).thenReturn(Map.of("aggregations", Map.of()));

        repository.fetchPeriodActivity(FROM, TO, IST);

        ArgumentCaptor<HttpEntity<Map<String, Object>>> captor = ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate).postForObject(eq("https://es:9200/user-analytics-report/_search"), captor.capture(), eq(Map.class));
        Map<String, Object> body = captor.getValue().getBody();
        String json = body.toString();
        assertEquals(0, body.get("size"));
        assertTrue(json.contains("Data.event_type=[LOGIN_SUCCESS, LOGIN_FAILED, TICKET_CREATED, TICKET_UPDATED]"));
        assertTrue(json.contains("Data.application=LIVELIHOOD"));
        assertTrue(json.contains("gte=2026-12-06T18:30:00Z"));
        assertTrue(json.contains("lt=2026-12-13T18:30:00Z"));
        assertTrue(json.contains("time_zone=Asia/Kolkata"));
        assertEquals("Basic abc", captor.getValue().getHeaders().getFirst("Authorization"));
    }

    @Test
    @DisplayName("should parse platform, per-role and daily activity")
    void shouldParsePeriodActivity() {
        Map<String, Object> roleBucket = Map.of(
                "key", "VENDOR",
                "by_type", buckets(bucket("LOGIN_SUCCESS", 5), bucket("LOGIN_FAILED", 2), bucket("TICKET_UPDATED", 7)),
                "unique_logged_in", Map.of("doc_count", 5, "unique", Map.of("value", 3)),
                "active_users", Map.of("value", 4),
                "devices", Map.of("by_value", buckets(Map.of("key", "DESKTOP", "doc_count", 5, "unique", Map.of("value", 3)))),
                "failures", Map.of("by_value", buckets(bucket("INVALID_CREDENTIALS", 2))),
                "actions", Map.of("by_value", buckets(bucket("RESOLVE", 7))),
                "daily", buckets(Map.of("key", DAY_MILLIS, "doc_count", 14, "active_users", Map.of("value", 4))));
        Map<String, Object> aggregations = Map.of(
                "by_type", buckets(bucket("LOGIN_SUCCESS", 9), bucket("LOGIN_FAILED", 2), bucket("TICKET_CREATED", 3), bucket("TICKET_UPDATED", 7)),
                "unique_logged_in", Map.of("doc_count", 9, "unique", Map.of("value", 6)),
                "active_users", Map.of("value", 8),
                "by_role", buckets(roleBucket),
                "daily", buckets(Map.of("key", DAY_MILLIS, "doc_count", 21, "active_users", Map.of("value", 8),
                        "by_type", buckets(bucket("LOGIN_SUCCESS", 9), bucket("TICKET_CREATED", 3), bucket("TICKET_UPDATED", 9)))));
        when(restTemplate.postForObject(anyString(), any(), eq(Map.class))).thenReturn(Map.of("aggregations", aggregations));

        PeriodActivity period = repository.fetchPeriodActivity(FROM, TO, IST);

        RoleActivity platform = period.getPlatform();
        assertEquals(9, platform.getLogins());
        assertEquals(2, platform.getFailedLogins());
        assertEquals(6, platform.getUniqueLoggedIn());
        assertEquals(8, platform.getActiveUsers());
        assertEquals(3, platform.getTicketsRaised());
        assertEquals(10, platform.getIncidentActions());

        RoleActivity vendor = period.role("VENDOR");
        assertEquals(3, vendor.getUniqueLoggedIn());
        assertEquals(7, vendor.getIncidentActions());
        assertEquals(0, vendor.getTicketsRaised());
        assertEquals(3L, vendor.getUsersByDevice().get("DESKTOP"));
        assertEquals(2L, vendor.getFailuresByReason().get("INVALID_CREDENTIALS"));
        assertEquals(7L, vendor.getActionsByAction().get("RESOLVE"));
        LocalDate day = LocalDate.of(2026, 12, 8);
        assertEquals(4L, vendor.getDailyActiveUsers().get(day));

        assertEquals(12, period.getDaily().get(day).getIncidentActions());
        assertEquals(3, period.getDaily().get(day).getTicketsRaised());
        assertEquals(0, period.role("END_USER").getLogins());
    }

    @Test
    @DisplayName("should page last logins through the composite after_key")
    void shouldPageLastLogins() {
        long t1 = Instant.parse("2026-12-10T05:00:00Z").toEpochMilli();
        Map<String, Object> page1 = Map.of("aggregations", Map.of("users", Map.of(
                "after_key", Map.of("users", "u2"),
                "buckets", List.of(
                        Map.of("key", Map.of("users", "u1"), "last_login", Map.of("value", t1)),
                        Map.of("key", Map.of("users", "u2"), "last_login", Map.of("value", t1))))));
        Map<String, Object> page2 = Map.of("aggregations", Map.of("users", Map.of(
                "buckets", List.of(Map.of("key", Map.of("users", "u3"), "last_login", Map.of("value", t1))))));
        Map<String, Object> page3 = Map.of("aggregations", Map.of("users", Map.of("buckets", List.of())));
        when(restTemplate.postForObject(anyString(), any(), eq(Map.class))).thenReturn(page1, page2, page3);

        Map<String, Instant> lastLogins = repository.fetchLastLogins(TO);

        assertEquals(3, lastLogins.size());
        assertEquals(Instant.ofEpochMilli(t1), lastLogins.get("u3"));
        verify(restTemplate, times(2)).postForObject(anyString(), any(), eq(Map.class));
    }

    @Test
    @DisplayName("should return active users per role and the platform total")
    void shouldFetchActiveUsersByRole() {
        when(restTemplate.postForObject(anyString(), any(), eq(Map.class))).thenReturn(Map.of("aggregations", Map.of(
                "active_users", Map.of("value", 12),
                "by_role", buckets(Map.of("key", "END_USER", "doc_count", 30, "active_users", Map.of("value", 9))))));

        Map<String, Long> result = repository.fetchActiveUsersByRole(FROM, TO);

        assertEquals(12L, result.get(UserAnalyticsRepository.TOTAL_KEY));
        assertEquals(9L, result.get("END_USER"));
    }

    private static Map<String, Object> bucket(String key, long count) {
        return Map.of("key", key, "doc_count", count);
    }

    @SafeVarargs
    private static Map<String, Object> buckets(Map<String, Object>... buckets) {
        return Map.of("buckets", List.of(buckets));
    }
}
