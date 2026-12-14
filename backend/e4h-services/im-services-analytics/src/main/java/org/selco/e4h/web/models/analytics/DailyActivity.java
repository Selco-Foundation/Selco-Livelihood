package org.selco.e4h.web.models.analytics;

import lombok.Data;

import java.time.LocalDate;

/**
 * Platform-wide activity of one day.
 */
@Data
public class DailyActivity {

    private LocalDate date;

    private long logins;

    private long failedLogins;

    private long activeUsers;

    private long ticketsRaised;

    private long incidentActions;
}
