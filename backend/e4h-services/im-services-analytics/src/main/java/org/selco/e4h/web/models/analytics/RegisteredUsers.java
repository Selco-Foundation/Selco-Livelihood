package org.selco.e4h.web.models.analytics;

import lombok.Data;

/**
 * Registered (active HRMS) users of one persona and how recently they last logged in.
 */
@Data
public class RegisteredUsers {

    private long registered;

    private long loggedInLast7Days;

    private long loggedIn8To30Days;

    private long loggedInOver30Days;

    private long neverLoggedIn;

    public void add(RegisteredUsers other) {
        registered += other.registered;
        loggedInLast7Days += other.loggedInLast7Days;
        loggedIn8To30Days += other.loggedIn8To30Days;
        loggedInOver30Days += other.loggedInOver30Days;
        neverLoggedIn += other.neverLoggedIn;
    }
}
