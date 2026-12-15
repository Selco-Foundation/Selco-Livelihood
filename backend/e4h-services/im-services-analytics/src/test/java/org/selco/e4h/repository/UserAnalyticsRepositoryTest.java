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
import org.selco.e4h.web.models.analytics.VendorActivity;
import org.springframework.http.HttpEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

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

    private static final Instant FROM = Instant.parse("2026-12-06T18:30:00Z");
    private static final Instant TO = Instant.parse("2026-12-13T18:30:00Z");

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
        when(properties.getEntityIdField()).thenReturn("Data.entity_id");
        when(properties.getIncidentIndex()).thenReturn("livelihood-incidents");
        when(properties.getIncidentBusinessServiceField()).thenReturn("Data.currentProcessInstance.businessService.keyword");
        when(properties.getIncidentCreatedTimeField()).thenReturn("Data.incident.auditDetails.createdTime");
        when(properties.getIncidentEntryChannelField()).thenReturn("Data.incident.entryChannel.keyword");
        when(properties.getCompositePageSize()).thenReturn(2);
    }

    @Test
    @DisplayName("should filter by tracked event types, application and time window")
    @SuppressWarnings("unchecked")
    void shouldBuildFilteredQuery() {
        when(restTemplate.postForObject(anyString(), any(), eq(Map.class))).thenReturn(Map.of("aggregations", Map.of()));

        repository.fetchPeriodActivity(FROM, TO);

        ArgumentCaptor<HttpEntity<Map<String, Object>>> captor = ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate).postForObject(eq("https://es:9200/user-analytics-report/_search"), captor.capture(), eq(Map.class));
        Map<String, Object> body = captor.getValue().getBody();
        String json = body.toString();
        assertEquals(0, body.get("size"));
        assertTrue(json.contains("Data.event_type=[LOGIN_SUCCESS, LOGIN_FAILED, TICKET_CREATED, TICKET_UPDATED]"));
        assertTrue(json.contains("Data.application=LIVELIHOOD"));
        assertTrue(json.contains("gte=2026-12-06T18:30:00Z"));
        assertTrue(json.contains("lt=2026-12-13T18:30:00Z"));
        assertEquals("Basic abc", captor.getValue().getHeaders().getFirst("Authorization"));
    }

    @Test
    @DisplayName("should parse platform and per-role activity")
    void shouldParsePeriodActivity() {
        Map<String, Object> roleBucket = Map.of(
                "key", "VENDOR",
                "by_type", buckets(bucket("LOGIN_SUCCESS", 5), bucket("LOGIN_FAILED", 2), bucket("TICKET_UPDATED", 7)),
                "unique_logged_in", Map.of("doc_count", 5, "unique", Map.of("value", 3)));
        Map<String, Object> aggregations = Map.of(
                "by_type", buckets(bucket("LOGIN_SUCCESS", 9), bucket("LOGIN_FAILED", 2), bucket("TICKET_CREATED", 3), bucket("TICKET_UPDATED", 7)),
                "unique_logged_in", Map.of("doc_count", 9, "unique", Map.of("value", 6)),
                "by_role", buckets(roleBucket));
        when(restTemplate.postForObject(anyString(), any(), eq(Map.class))).thenReturn(Map.of("aggregations", aggregations));

        PeriodActivity period = repository.fetchPeriodActivity(FROM, TO);

        RoleActivity platform = period.getPlatform();
        assertEquals(9, platform.getLogins());
        assertEquals(2, platform.getFailedLogins());
        assertEquals(6, platform.getUniqueLoggedIn());
        assertEquals(3, platform.getTicketsCreated());
        assertEquals(7, platform.getTicketUpdates());

        RoleActivity vendor = period.role("VENDOR");
        assertEquals(3, vendor.getUniqueLoggedIn());
        assertEquals(7, vendor.getTicketUpdates());
        assertEquals(0, vendor.getTicketsCreated());
        assertEquals(0, period.role("END_USER").getLogins());
    }

    @Test
    @DisplayName("should page logged-in users through the composite after_key")
    void shouldPageLoggedInUsers() {
        Map<String, Object> page1 = Map.of("aggregations", Map.of("users", Map.of(
                "after_key", Map.of("users", "u2"),
                "buckets", List.of(userBucket("u1", 3), userBucket("u2", 1)))));
        Map<String, Object> page2 = Map.of("aggregations", Map.of("users", Map.of(
                "buckets", List.of(userBucket("u3", 2)))));
        when(restTemplate.postForObject(anyString(), any(), eq(Map.class))).thenReturn(page1, page2);

        Set<String> loggedIn = repository.fetchLoggedInUsers(FROM, TO);

        assertEquals(Set.of("u1", "u2", "u3"), loggedIn);
        verify(restTemplate, times(2)).postForObject(anyString(), any(), eq(Map.class));
    }

    @Test
    @DisplayName("should read vendor actions, distinct tickets and last action from vendor ticket updates")
    @SuppressWarnings("unchecked")
    void shouldFetchVendorActivity() {
        long last = Instant.parse("2026-12-12T09:00:00Z").toEpochMilli();
        Map<String, Object> bucket = new java.util.HashMap<>(userBucket("v1", 5));
        bucket.put("tickets", Map.of("value", 3));
        bucket.put("last_action", Map.of("value", last));
        when(restTemplate.postForObject(anyString(), any(), eq(Map.class)))
                .thenReturn(Map.of("aggregations", Map.of("users", Map.of("buckets", List.of(bucket)))));

        List<VendorActivity> vendors = repository.fetchVendorActivity(FROM, TO);

        assertEquals(1, vendors.size());
        assertEquals("v1", vendors.get(0).getUuid());
        assertEquals(5, vendors.get(0).getActions());
        assertEquals(3, vendors.get(0).getTickets());
        assertEquals(Instant.ofEpochMilli(last), vendors.get(0).getLastAction());

        ArgumentCaptor<HttpEntity<Map<String, Object>>> captor = ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate).postForObject(anyString(), captor.capture(), eq(Map.class));
        String json = captor.getValue().getBody().toString();
        assertTrue(json.contains("Data.event_type=[TICKET_UPDATED]"));
        assertTrue(json.contains("Data.primary_role=VENDOR"));
        assertTrue(json.contains("Data.entity_id"));
    }

    @Test
    @DisplayName("should count Livelihood tickets by entry channel from the incident index")
    @SuppressWarnings("unchecked")
    void shouldFetchTicketsBySource() {
        when(restTemplate.postForObject(anyString(), any(), eq(Map.class))).thenReturn(Map.of("aggregations", Map.of(
                "by_channel", buckets(bucket("DIRECT", 4), bucket("RMS", 3), bucket("NOT_RECORDED", 1)))));

        Map<String, Long> bySource = repository.fetchTicketsBySource(FROM, TO);

        assertEquals(Map.of("DIRECT", 4L, "RMS", 3L, "NOT_RECORDED", 1L), bySource);
        ArgumentCaptor<HttpEntity<Map<String, Object>>> captor = ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate).postForObject(eq("https://es:9200/livelihood-incidents/_search"), captor.capture(), eq(Map.class));
        String json = captor.getValue().getBody().toString();
        assertTrue(json.contains("Data.currentProcessInstance.businessService.keyword=LivelihoodIncident"));
        assertTrue(json.contains("gte=" + FROM.toEpochMilli()));
        assertTrue(json.contains("missing=NOT_RECORDED"));
    }

    private static Map<String, Object> userBucket(String uuid, long count) {
        return Map.of("key", Map.of("users", uuid), "doc_count", count);
    }

    private static Map<String, Object> bucket(String key, long count) {
        return Map.of("key", key, "doc_count", count);
    }

    @SafeVarargs
    private static Map<String, Object> buckets(Map<String, Object>... buckets) {
        return Map.of("buckets", List.of(buckets));
    }
}
