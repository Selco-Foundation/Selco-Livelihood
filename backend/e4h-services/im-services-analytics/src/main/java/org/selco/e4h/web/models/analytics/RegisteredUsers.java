package org.selco.e4h.web.models.analytics;

import lombok.Data;

/**
 * Registered (active HRMS) users of one persona and how many of them logged in during the week.
 */
@Data
public class RegisteredUsers {

    private long registered;

    private long loggedIn;

    public long notLoggedIn() {
        return registered - loggedIn;
    }

    public void add(RegisteredUsers other) {
        registered += other.registered;
        loggedIn += other.loggedIn;
    }
}
