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
import org.selco.e4h.web.models.analytics.VendorActivity;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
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
        when(properties.getHrmsPageSize()).thenReturn(500);
        when(properties.getPersonaMapping()).thenReturn(UserAnalyticsProperties.parsePersonaMapping(MAPPING));
        when(repository.fetchPeriodActivity(any(), any())).thenReturn(new PeriodActivity());
        when(repository.fetchLoggedInUsers(any(), any())).thenReturn(Set.of());
        when(repository.fetchVendorActivity(any(), any())).thenReturn(List.of());
        when(repository.fetchTicketsBySource(any(), any())).thenReturn(Map.of());
        when(userService.searchActiveEmployeesByRoles(any(), any(), anyInt())).thenReturn(List.of());
    }

    @Test
    @DisplayName("should default to the last completed week and query it and the week before")
    void shouldDefaultToLastCompletedWeek() {
        Instant from = Instant.parse("2026-12-06T18:30:00Z");
        Instant to = Instant.parse("2026-12-13T18:30:00Z");
        Instant previousFrom = Instant.parse("2026-11-29T18:30:00Z");
        when(repository.fetchTicketsBySource(from, to)).thenReturn(Map.of("DIRECT", 4L, "RMS", 3L));
        when(repository.fetchTicketsBySource(previousFrom, from)).thenReturn(Map.of("DIRECT", 2L, "IVR_WHATSAPP", 3L));

        UserAnalyticsReport report = service.buildReport(null, null);

        assertEquals(LocalDate.of(2026, 12, 7), report.getWeekStartDate());
        assertEquals(LocalDate.of(2026, 12, 13), report.getWeekEndDate());
        assertFalse(report.isPartialWeek());
        verify(repository).fetchPeriodActivity(from, to);
        verify(repository).fetchPeriodActivity(previousFrom, from);
        verify(repository).fetchLoggedInUsers(from, to);
        verify(repository).fetchVendorActivity(from, to);
        assertEquals(7, report.ticketsRaised());
        assertEquals(5, report.getPreviousTicketsRaised());
    }

    @Test
    @DisplayName("should flag the current week as partial")
    void shouldFlagPartialWeek() {
        UserAnalyticsReport report = service.buildReport("2026-12-14", null);

        assertTrue(report.isPartialWeek());
        verify(repository).fetchLoggedInUsers(Instant.parse("2026-12-13T18:30:00Z"), Instant.parse("2026-12-20T18:30:00Z"));
    }

    @Test
    @DisplayName("should reject a week start that is not a Monday, unparseable or in the future")
    void shouldRejectInvalidWeekStart() {
        assertThrows(CustomException.class, () -> service.buildReport("2026-12-08", null));
        assertThrows(CustomException.class, () -> service.buildReport("08-12-2026", null));
        assertThrows(CustomException.class, () -> service.buildReport("2026-12-21", null));
    }

    @Test
    @DisplayName("should count registered users once by persona order and how many logged in")
    void shouldCountRegisteredUsers() {
        List<User> employees = List.of(
                user("poc", "LIVELIHOOD_POC", "LIVELIHOOD_VENDOR"),
                user("v1", "LIVELIHOOD_VENDOR"),
                user("v1", "LIVELIHOOD_VENDOR"),
                user("v2", "VENDOR_ADMIN"),
                user("e1", "COMPLAINANT"),
                user("e2", "COMPLAINANT"),
                user("admin", "SUPERUSER"));

        Map<String, String> personaByUser = service.classifyRegistered(employees);
        Map<String, RegisteredUsers> result = service.countRegistered(personaByUser, Set.of("poc", "v1", "e1", "admin"));

        assertEquals(5, personaByUser.size());
        assertEquals(1, result.get("PROGRAM_POC").getRegistered());
        assertEquals(1, result.get("PROGRAM_POC").getLoggedIn());
        assertEquals(2, result.get("VENDOR").getRegistered());
        assertEquals(1, result.get("VENDOR").getLoggedIn());
        assertEquals(1, result.get("VENDOR").notLoggedIn());
        assertEquals(2, result.get("END_USER").getRegistered());
        assertEquals(1, result.get("END_USER").notLoggedIn());
        assertEquals(3, result.size());
    }

    @Test
    @DisplayName("should list every registered vendor, zeros included, most active first, and count inactive vendors")
    void shouldBuildVendorActivity() {
        User ravi = user("v1", "LIVELIHOOD_VENDOR");
        ravi.setName("Ravi");
        ravi.setUserName("VEN_RAVI");
        User anil = user("v2", "VENDOR_ADMIN");
        anil.setName("Anil");
        User idle = user("v3", "COMPLAINT_RESOLVER");
        when(userService.searchActiveEmployeesByRoles(any(), any(), anyInt())).thenReturn(List.of(ravi, anil, idle, user("e1", "COMPLAINANT")));
        when(repository.fetchVendorActivity(any(), any())).thenReturn(List.of(
                VendorActivity.builder().uuid("gone").actions(9).tickets(2).build(),
                VendorActivity.builder().uuid("v2").actions(4).tickets(4).build(),
                VendorActivity.builder().uuid("v1").actions(4).tickets(2).build()));

        UserAnalyticsReport report = service.buildReport(null, null);

        List<VendorActivity> vendors = report.getVendorActivity();
        assertEquals(List.of("gone", "v2", "v1", "v3"), vendors.stream().map(VendorActivity::getUuid).collect(Collectors.toList()));
        assertEquals(0, vendors.get(3).getActions());
        assertNull(vendors.get(3).getLastAction());
        assertNull(vendors.get(0).getName());
        assertEquals("Anil", vendors.get(1).getName());
        assertEquals("VEN_RAVI", vendors.get(2).getUserName());
        assertEquals(1, report.getInactiveVendors());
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
