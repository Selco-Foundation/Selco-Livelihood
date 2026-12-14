package org.selco.e4h.web.models.analytics;

import lombok.Data;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.TreeMap;

/**
 * Event-derived activity of one persona (or the whole platform) over a period.
 */
@Data
public class RoleActivity {

    private long logins;

    private long failedLogins;

    /** Distinct users with at least one successful login. */
    private long uniqueLoggedIn;

    /** Distinct users with any event (login or incident action). */
    private long activeUsers;

    private long incidentActions;

    private long ticketsRaised;

    /** device type -> distinct users who logged in from it. */
    private Map<String, Long> usersByDevice = new LinkedHashMap<>();

    /** failure reason -> failed logins. */
    private Map<String, Long> failuresByReason = new LinkedHashMap<>();

    /** workflow action -> count. */
    private Map<String, Long> actionsByAction = new LinkedHashMap<>();

    /** day -> distinct active users. */
    private Map<LocalDate, Long> dailyActiveUsers = new TreeMap<>();

    public long loginAttempts() {
        return logins + failedLogins;
    }
}
