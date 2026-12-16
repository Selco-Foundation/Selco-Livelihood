package org.selco.e4h.web.models.analytics;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Ticket update actions of one vendor user over the week.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VendorActivity {

    private String uuid;

    /** HRMS display name; null when the user is no longer a registered vendor. */
    private String name;

    private String userName;

    private long actions;

    /** Distinct tickets acted on. */
    private long tickets;

    private Instant lastAction;
}
