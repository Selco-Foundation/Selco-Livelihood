package org.selco.e4h.service;

import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.selco.e4h.config.UserAnalyticsProperties;
import org.selco.e4h.repository.UserAnalyticsRepository;
import org.selco.e4h.web.models.Role;
import org.selco.e4h.web.models.User;
import org.selco.e4h.web.models.analytics.PeriodActivity;
import org.selco.e4h.web.models.analytics.RegisteredUsers;
import org.selco.e4h.web.models.analytics.UserAnalyticsReport;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class UserAnalyticsReportServiceTest {

    private static final String MAPPING =
            "LIVELIHOOD_POC:PROGRAM_POC,VENDOR_ADMIN:VENDOR,LIVELIHOOD_VENDOR:VENDOR,COMPLAINT_RESOLVER:VENDOR,COMPLAINANT:END_USER";
    /** Wednesday 16 Dec 2026, 10:00 IST. Current week starts Monday 14 Dec. */
    private static final Instant NOW = Instant.parse("2026-12-16T04:30:00Z");

    @Mock
    private UserAnalyticsRepository repository;

    @Mock
    private UserService userService;

    @Mock
    private UserAnalyticsProperties properties;

    @InjectMocks
    private UserAnalyticsReportService service;

    @BeforeEach
    void setUp() {
        service.clock = Clock.fixed(NOW, ZoneOffset.UTC);
        when(properties.getZone()).thenReturn("Asia/Kolkata");
        when(properties.getMauDays()).thenReturn(30);
        when(properties.getHrmsPageSize()).thenReturn(500);
        when(properties.getPersonaMapping()).thenReturn(UserAnalyticsProperties.parsePersonaMapping(MAPPING));
        when(repository.fetchPeriodActivity(any(), any(), any())).thenReturn(new PeriodActivity());
        Map<String, Long> mau = new HashMap<>(Map.of(UserAnalyticsRepository.TOTAL_KEY, 20L, "VENDOR", 7L));
        when(repository.fetchActiveUsersByRole(any(), any())).thenReturn(mau);
        when(repository.fetchLastLogins(any())).thenReturn(Map.of());
        when(userService.searchActiveEmployeesByRoles(any(), any(), anyInt())).thenReturn(List.of());
    }

    @Test
    @DisplayName("should default to the last completed week")
    void shouldDefaultToLastCompletedWeek() {
        UserAnalyticsReport report = service.buildReport(null, null);

        assertEquals(LocalDate.of(2026, 12, 7), report.getWeekStartDate());
        assertEquals(LocalDate.of(2026, 12, 13), report.getWeekEndDate());
        assertFalse(report.isPartialWeek());
        assertEquals(7, report.getDaysCovered());
        verify(repository).fetchPeriodActivity(eq(Instant.parse("2026-12-06T18:30:00Z")), eq(Instant.parse("2026-12-13T18:30:00Z")), any());
        verify(repository).fetchPeriodActivity(eq(Instant.parse("2026-11-29T18:30:00Z")), eq(Instant.parse("2026-12-06T18:30:00Z")), any());
        assertEquals(20L, report.getMonthlyActiveTotal());
        assertEquals(7L, report.getMonthlyActiveByRole().get("VENDOR"));
        assertFalse(report.getMonthlyActiveByRole().containsKey(UserAnalyticsRepository.TOTAL_KEY));
    }

    @Test
    @DisplayName("should flag the current week as partial and measure up to now")
    void shouldFlagPartialWeek() {
        UserAnalyticsReport report = service.buildReport("2026-12-14", null);

        assertTrue(report.isPartialWeek());
        assertEquals(3, report.getDaysCovered());
        verify(repository).fetchLastLogins(NOW);
        verify(repository).fetchActiveUsersByRole(NOW.minus(30, ChronoUnit.DAYS), NOW);
    }

    @Test
    @DisplayName("should reject a week start that is not a Monday, unparseable or in the future")
    void shouldRejectInvalidWeekStart() {
        assertThrows(CustomException.class, () -> service.buildReport("2026-12-08", null));
        assertThrows(CustomException.class, () -> service.buildReport("08-12-2026", null));
        assertThrows(CustomException.class, () -> service.buildReport("2026-12-21", null));
    }

    @Test
    @DisplayName("should classify registered users once by persona order and bucket last logins")
    void shouldClassifyRegisteredUsers() {
        Instant asOf = Instant.parse("2026-12-13T18:30:00Z");
        List<User> employees = List.of(
                user("poc", "LIVELIHOOD_POC", "LIVELIHOOD_VENDOR"),
                user("v1", "LIVELIHOOD_VENDOR"),
                user("v1", "LIVELIHOOD_VENDOR"),
                user("v2", "VENDOR_ADMIN"),
                user("e1", "COMPLAINANT"),
                user("e2", "COMPLAINANT"),
                user("admin", "SUPERUSER"));
        Map<String, Instant> lastLogins = Map.of(
                "poc", asOf.minus(2, ChronoUnit.DAYS),
                "v1", asOf.minus(10, ChronoUnit.DAYS),
                "e1", asOf.minus(45, ChronoUnit.DAYS));

        Map<String, RegisteredUsers> result = service.classifyRegistered(employees, lastLogins, asOf);

        assertEquals(1, result.get("PROGRAM_POC").getRegistered());
        assertEquals(1, result.get("PROGRAM_POC").getLoggedInLast7Days());
        assertEquals(2, result.get("VENDOR").getRegistered());
        assertEquals(1, result.get("VENDOR").getLoggedIn8To30Days());
        assertEquals(1, result.get("VENDOR").getNeverLoggedIn());
        assertEquals(2, result.get("END_USER").getRegistered());
        assertEquals(1, result.get("END_USER").getLoggedInOver30Days());
        assertEquals(1, result.get("END_USER").getNeverLoggedIn());
        assertEquals(3, result.size());
    }

    @Test
    @DisplayName("should compute week-on-week growth, undefined when last week was zero")
    void shouldComputeGrowth() {
        assertEquals(50.0, UserAnalyticsReport.growthPercent(15, 10));
        assertEquals(-20.0, UserAnalyticsReport.growthPercent(8, 10));
        assertEquals(0.0, UserAnalyticsReport.growthPercent(0, 0));
        assertNull(UserAnalyticsReport.growthPercent(5, 0));
    }

    private static User user(String uuid, String... roles) {
        User user = new User();
        user.setUuid(uuid);
        user.setRoles(Arrays.stream(roles).map(code -> {
            Role role = new Role();
            role.setCode(code);
            return role;
        }).collect(Collectors.toList()));
        return user;
    }
}
