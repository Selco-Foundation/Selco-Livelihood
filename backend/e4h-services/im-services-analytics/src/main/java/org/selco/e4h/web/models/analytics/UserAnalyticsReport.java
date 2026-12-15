package org.selco.e4h.web.models.analytics;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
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

    private PeriodActivity current;

    private PeriodActivity previous;

    /** persona -> registered users and how many logged in during the week. */
    @Builder.Default
    private Map<String, RegisteredUsers> registeredByRole = new HashMap<>();

    /** Incident entry channel -> tickets raised during the week, all creators included (RMS, IVR, ...). */
    @Builder.Default
    private Map<String, Long> ticketsBySource = new LinkedHashMap<>();

    private long previousTicketsRaised;

    /** Vendor users with at least one ticket action, most active first. */
    @Builder.Default
    private List<VendorActivity> vendorActivity = new ArrayList<>();

    /** Registered vendor users with no ticket action during the week. */
    private long inactiveVendors;

    public RegisteredUsers registered(String persona) {
        return registeredByRole.getOrDefault(persona, new RegisteredUsers());
    }

    public RegisteredUsers registeredTotal() {
        RegisteredUsers total = new RegisteredUsers();
        registeredByRole.values().forEach(total::add);
        return total;
    }

    public long ticketsRaised() {
        return ticketsBySource.values().stream().mapToLong(Long::longValue).sum();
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
