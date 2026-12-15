package org.selco.e4h.web.models.analytics;

import lombok.Data;

import java.util.HashMap;
import java.util.Map;

/**
 * Everything the week query returns: platform totals and per-persona activity.
 */
@Data
public class PeriodActivity {

    private RoleActivity platform = new RoleActivity();

    /** persona -> activity. Personas with no events are absent. */
    private Map<String, RoleActivity> byRole = new HashMap<>();

    public RoleActivity role(String persona) {
        return byRole.getOrDefault(persona, new RoleActivity());
    }
}
