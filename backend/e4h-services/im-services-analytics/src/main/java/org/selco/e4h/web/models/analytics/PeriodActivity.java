package org.selco.e4h.web.models.analytics;

import lombok.Data;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.TreeMap;

/**
 * Everything the week query returns: platform totals, per-persona activity and the daily breakdown.
 */
@Data
public class PeriodActivity {

    private RoleActivity platform = new RoleActivity();

    /** persona -> activity. Personas with no events are absent. */
    private Map<String, RoleActivity> byRole = new HashMap<>();

    private Map<LocalDate, DailyActivity> daily = new TreeMap<>();

    public RoleActivity role(String persona) {
        return byRole.getOrDefault(persona, new RoleActivity());
    }
}
