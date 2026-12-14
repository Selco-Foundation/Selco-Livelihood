package org.selco.e4h.web.models.analytics;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

/**
 * The weekly Livelihood user-analytics report: one Monday-to-Sunday week compared with the week before.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserAnalyticsReport {

    private LocalDate weekStartDate;

    /** Sunday, inclusive. */
    private LocalDate weekEndDate;

    /** True when the reported week is the current, unfinished one. */
    private boolean partialWeek;

    /** Days of the week covered so far: 7, or fewer for a partial week. Used to average DAU. */
    private int daysCovered;

    private PeriodActivity current;

    private PeriodActivity previous;

    /** persona -> distinct active users over the trailing MAU window ending with the week. */
    @Builder.Default
    private Map<String, Long> monthlyActiveByRole = new HashMap<>();

    private long monthlyActiveTotal;

    /** persona -> registered users and last-login recency. */
    @Builder.Default
    private Map<String, RegisteredUsers> registeredByRole = new HashMap<>();

    public RegisteredUsers registered(String persona) {
        return registeredByRole.getOrDefault(persona, new RegisteredUsers());
    }

    public RegisteredUsers registeredTotal() {
        RegisteredUsers total = new RegisteredUsers();
        registeredByRole.values().forEach(total::add);
        return total;
    }

    /**
     * Week-on-week growth in percent: null when undefined (nothing last week, something this week).
     */
    public static Double growthPercent(long current, long previous) {
        if (previous == 0) {
            return current == 0 ? 0.0 : null;
        }
        return (current - previous) * 100.0 / previous;
    }
}
