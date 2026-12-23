package org.egov.activity.util;

import org.egov.activity.web.models.BillOfMaterial;

import java.util.Map;

/**
 * What an activity facility installs, read from its own BOM, so the app does not have to guess it:
 * the asset name (bom.name: "Solar", or the machine product from the ICC template), the system type
 * (bom.data.system_type, e.g. AC / DC) and, for solar, the total panel capacity in kWp.
 */
public record AssetIdentity(String assetName, String systemType, Double systemCapacityKwp) {

    static final String SOLAR = "SOLAR";
    static final String SYSTEM_TYPE = "system_type";
    /** "type | watts | volts", e.g. "N-Type TOPCon | 525 | 24". */
    static final String PANEL_CAPACITY = "bom_solar_panel_capacity";
    static final String PANEL_QUANTITY = "bom_solar_panel_quantity";

    public static AssetIdentity of(String componentType, BillOfMaterial bom) {
        if (bom == null) {
            return new AssetIdentity(null, null, null);
        }
        Map<String, Object> data = bom.getData() == null ? Map.of() : bom.getData();
        Double kwp = SOLAR.equals(componentType) ? solarKwp(data) : null;
        return new AssetIdentity(bom.getName(), text(data.get(SYSTEM_TYPE)), kwp);
    }

    /** Panel watts x panel count / 1000, rounded to 2 decimals; null when either is missing or not a number. */
    private static Double solarKwp(Map<String, Object> data) {
        String capacity = text(data.get(PANEL_CAPACITY));
        String[] parts = capacity == null ? new String[0] : capacity.split("\\|");
        Double watts = parts.length > 1 ? number(parts[1]) : null;
        Double quantity = number(text(data.get(PANEL_QUANTITY)));
        if (watts == null || quantity == null) {
            return null;
        }
        return Math.round(watts * quantity / 10.0) / 100.0;
    }

    private static String text(Object value) {
        String s = value == null ? null : value.toString().trim();
        return s == null || s.isEmpty() ? null : s;
    }

    private static Double number(String value) {
        try {
            return value == null ? null : Double.valueOf(value.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
