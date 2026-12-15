package org.selco.e4h.web.models.analytics;

import lombok.Data;

/**
 * Event-derived activity of one persona (or the whole platform) over a period.
 */
@Data
public class RoleActivity {

    private long logins;

    private long failedLogins;

    /** Distinct users with at least one successful login. */
    private long uniqueLoggedIn;

    private long ticketsCreated;

    /** Workflow actions on existing tickets ({@code TICKET_UPDATED}). */
    private long ticketUpdates;
}
