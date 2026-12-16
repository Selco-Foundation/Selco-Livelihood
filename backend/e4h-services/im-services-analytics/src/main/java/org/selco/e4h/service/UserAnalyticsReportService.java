package org.selco.e4h.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.selco.e4h.config.UserAnalyticsProperties;
import org.selco.e4h.repository.UserAnalyticsRepository;
import org.selco.e4h.web.models.Role;
import org.selco.e4h.web.models.User;
import org.selco.e4h.web.models.analytics.RegisteredUsers;
import org.selco.e4h.web.models.analytics.UserAnalyticsReport;
import org.selco.e4h.web.models.analytics.VendorActivity;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.selco.e4h.util.UserAnalyticsConstants.PERSONA_VENDOR;

/**
 * Builds the weekly Livelihood user-analytics report: event activity from Elasticsearch for the reported and
 * previous week, tickets raised by entry channel from the incident index, registered users from HRMS and
 * how many of them logged in, and the vendor activity list.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class UserAnalyticsReportService {

    private static final Comparator<VendorActivity> MOST_ACTIVE_FIRST = Comparator
            .comparingLong(VendorActivity::getActions).reversed()
            .thenComparing(Comparator.comparingLong(VendorActivity::getTickets).reversed())
            .thenComparing(v -> v.getName() != null ? v.getName() : v.getUuid(), String.CASE_INSENSITIVE_ORDER);

    private final UserAnalyticsRepository repository;
    private final UserService userService;
    private final UserAnalyticsProperties properties;

    /** Overridable in tests. */
    Clock clock = Clock.systemUTC();

    /**
     * @param weekStartDate the Monday of the reported week (ISO date), or blank for the last completed week
     */
    public UserAnalyticsReport buildReport(String weekStartDate, RequestInfo requestInfo) {
        ZoneId zone = ZoneId.of(properties.getZone());
        LocalDate currentWeekStart = LocalDate.ofInstant(clock.instant(), zone).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate weekStart = resolveWeekStart(weekStartDate, currentWeekStart);
        boolean partialWeek = weekStart.equals(currentWeekStart);

        Instant from = weekStart.atStartOfDay(zone).toInstant();
        Instant to = weekStart.plusWeeks(1).atStartOfDay(zone).toInstant();
        Instant previousFrom = from.minus(7, ChronoUnit.DAYS);

        log.info("User analytics: building report for week {} (partial={})", weekStart, partialWeek);
        Map<String, Long> ticketsBySource = repository.fetchTicketsBySource(from, to);
        long previousTicketsRaised = repository.fetchTicketsBySource(previousFrom, from).values().stream()
                .mapToLong(Long::longValue).sum();

        List<User> employees = userService.searchActiveEmployeesByRoles(requestInfo,
                new ArrayList<>(properties.getPersonaMapping().keySet()), properties.getHrmsPageSize());
        Map<String, User> usersByUuid = new HashMap<>();
        employees.stream().filter(user -> user.getUuid() != null).forEach(user -> usersByUuid.putIfAbsent(user.getUuid(), user));
        Map<String, String> personaByUser = classifyRegistered(employees);
        List<VendorActivity> vendorActivity = vendorActivity(repository.fetchVendorActivity(from, to), personaByUser, usersByUuid);

        return UserAnalyticsReport.builder()
                .weekStartDate(weekStart)
                .weekEndDate(weekStart.plusDays(6))
                .partialWeek(partialWeek)
                .current(repository.fetchPeriodActivity(from, to))
                .previous(repository.fetchPeriodActivity(previousFrom, from))
                .registeredByRole(countRegistered(personaByUser, repository.fetchLoggedInUsers(from, to)))
                .ticketsBySource(ticketsBySource)
                .previousTicketsRaised(previousTicketsRaised)
                .vendorActivity(vendorActivity)
                .inactiveVendors(countInactiveVendors(personaByUser, vendorActivity))
                .build();
    }

    LocalDate resolveWeekStart(String weekStartDate, LocalDate currentWeekStart) {
        if (weekStartDate == null || weekStartDate.isBlank()) {
            return currentWeekStart.minusWeeks(1);
        }
        LocalDate weekStart;
        try {
            weekStart = LocalDate.parse(weekStartDate.trim());
        } catch (DateTimeParseException e) {
            throw new CustomException("INVALID_WEEK_START_DATE", "weekStartDate must be an ISO date such as 2026-12-07");
        }
        if (weekStart.getDayOfWeek() != DayOfWeek.MONDAY) {
            throw new CustomException("INVALID_WEEK_START_DATE", "weekStartDate must be a Monday");
        }
        if (weekStart.isAfter(currentWeekStart)) {
            throw new CustomException("INVALID_WEEK_START_DATE", "weekStartDate must not be in the future");
        }
        return weekStart;
    }

    /**
     * Maps each registered user, once, to the first persona of the mapping their roles match. Users with no
     * tracked role are left out.
     */
    Map<String, String> classifyRegistered(List<User> employees) {
        Map<String, String> personaByUser = new LinkedHashMap<>();
        for (User user : employees) {
            if (user.getUuid() == null || personaByUser.containsKey(user.getUuid())) {
                continue;
            }
            String persona = resolvePersona(user.getRoles());
            if (persona != null) {
                personaByUser.put(user.getUuid(), persona);
            }
        }
        return personaByUser;
    }

    Map<String, RegisteredUsers> countRegistered(Map<String, String> personaByUser, Set<String> loggedIn) {
        Map<String, RegisteredUsers> byPersona = new HashMap<>();
        personaByUser.forEach((uuid, persona) -> {
            RegisteredUsers counts = byPersona.computeIfAbsent(persona, p -> new RegisteredUsers());
            counts.setRegistered(counts.getRegistered() + 1);
            if (loggedIn.contains(uuid)) {
                counts.setLoggedIn(counts.getLoggedIn() + 1);
            }
        });
        return byPersona;
    }

    /**
     * Adds every registered vendor without an action as a zero row, fills in HRMS names and sorts most active
     * first, then by name.
     */
    List<VendorActivity> vendorActivity(List<VendorActivity> vendors, Map<String, String> personaByUser,
                                        Map<String, User> usersByUuid) {
        List<VendorActivity> named = new ArrayList<>(vendors);
        Set<String> active = new HashSet<>();
        vendors.forEach(vendor -> active.add(vendor.getUuid()));
        personaByUser.forEach((uuid, persona) -> {
            if (PERSONA_VENDOR.equals(persona) && !active.contains(uuid)) {
                named.add(VendorActivity.builder().uuid(uuid).build());
            }
        });
        for (VendorActivity vendor : named) {
            User user = usersByUuid.get(vendor.getUuid());
            if (user != null) {
                vendor.setName(user.getName());
                vendor.setUserName(user.getUserName());
            }
        }
        named.sort(MOST_ACTIVE_FIRST);
        return named;
    }

    long countInactiveVendors(Map<String, String> personaByUser, List<VendorActivity> vendorActivity) {
        Set<String> active = new HashSet<>();
        vendorActivity.stream().filter(vendor -> vendor.getActions() > 0).forEach(vendor -> active.add(vendor.getUuid()));
        return personaByUser.entrySet().stream()
                .filter(entry -> PERSONA_VENDOR.equals(entry.getValue()) && !active.contains(entry.getKey()))
                .count();
    }

    private String resolvePersona(List<Role> roles) {
        if (roles == null || roles.isEmpty()) {
            return null;
        }
        Set<String> codes = new HashSet<>();
        roles.forEach(role -> codes.add(role.getCode()));
        for (Map.Entry<String, String> entry : properties.getPersonaMapping().entrySet()) {
            if (codes.contains(entry.getKey())) {
                return entry.getValue();
            }
        }
        return null;
    }
}
