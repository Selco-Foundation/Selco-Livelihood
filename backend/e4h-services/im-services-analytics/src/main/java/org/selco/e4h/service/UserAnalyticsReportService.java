package org.selco.e4h.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.selco.e4h.config.UserAnalyticsProperties;
import org.selco.e4h.repository.UserAnalyticsRepository;
import org.selco.e4h.web.models.Role;
import org.selco.e4h.web.models.User;
import org.selco.e4h.web.models.analytics.PeriodActivity;
import org.selco.e4h.web.models.analytics.RegisteredUsers;
import org.selco.e4h.web.models.analytics.UserAnalyticsReport;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.selco.e4h.repository.UserAnalyticsRepository.TOTAL_KEY;

/**
 * Builds the weekly Livelihood user-analytics report: event activity from Elasticsearch for the reported
 * and previous week, MAU over the trailing window, and registered users with last-login recency from HRMS.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class UserAnalyticsReportService {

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
        Instant now = clock.instant();
        LocalDate currentWeekStart = LocalDate.ofInstant(now, zone).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate weekStart = resolveWeekStart(weekStartDate, currentWeekStart);
        boolean partialWeek = weekStart.equals(currentWeekStart);

        Instant from = weekStart.atStartOfDay(zone).toInstant();
        Instant to = weekStart.plusWeeks(1).atStartOfDay(zone).toInstant();
        // A partial week is measured up to now, so recency and MAU are relative to the report time.
        Instant asOf = partialWeek ? now : to;
        int daysCovered = partialWeek
                ? (int) ChronoUnit.DAYS.between(weekStart, LocalDate.ofInstant(now, zone)) + 1
                : 7;

        log.info("User analytics: building report for week {} (partial={})", weekStart, partialWeek);
        PeriodActivity current = repository.fetchPeriodActivity(from, to, zone);
        PeriodActivity previous = repository.fetchPeriodActivity(from.minus(7, ChronoUnit.DAYS), from, zone);
        Map<String, Long> monthlyActive = new HashMap<>(
                repository.fetchActiveUsersByRole(asOf.minus(properties.getMauDays(), ChronoUnit.DAYS), asOf));
        Long monthlyActiveTotal = monthlyActive.remove(TOTAL_KEY);
        Map<String, Instant> lastLogins = repository.fetchLastLogins(asOf);

        List<User> employees = userService.searchActiveEmployeesByRoles(requestInfo,
                new ArrayList<>(properties.getPersonaMapping().keySet()), properties.getHrmsPageSize());

        return UserAnalyticsReport.builder()
                .weekStartDate(weekStart)
                .weekEndDate(weekStart.plusDays(6))
                .partialWeek(partialWeek)
                .daysCovered(daysCovered)
                .current(current)
                .previous(previous)
                .monthlyActiveByRole(monthlyActive)
                .monthlyActiveTotal(monthlyActiveTotal != null ? monthlyActiveTotal : 0L)
                .registeredByRole(classifyRegistered(employees, lastLogins, asOf))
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
     * Counts each registered user once, under the first persona of the mapping their roles match, and
     * buckets them by how long before {@code asOf} they last logged in.
     */
    Map<String, RegisteredUsers> classifyRegistered(List<User> employees, Map<String, Instant> lastLogins, Instant asOf) {
        Map<String, RegisteredUsers> byPersona = new HashMap<>();
        Set<String> seen = new HashSet<>();
        for (User user : employees) {
            if (user.getUuid() == null || !seen.add(user.getUuid())) {
                continue;
            }
            String persona = resolvePersona(user.getRoles());
            if (persona == null) {
                continue;
            }
            RegisteredUsers counts = byPersona.computeIfAbsent(persona, p -> new RegisteredUsers());
            counts.setRegistered(counts.getRegistered() + 1);

            Instant lastLogin = lastLogins.get(user.getUuid());
            if (lastLogin == null) {
                counts.setNeverLoggedIn(counts.getNeverLoggedIn() + 1);
                continue;
            }
            long days = Duration.between(lastLogin, asOf).toDays();
            if (days < 7) {
                counts.setLoggedInLast7Days(counts.getLoggedInLast7Days() + 1);
            } else if (days < 30) {
                counts.setLoggedIn8To30Days(counts.getLoggedIn8To30Days() + 1);
            } else {
                counts.setLoggedInOver30Days(counts.getLoggedInOver30Days() + 1);
            }
        }
        return byPersona;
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
