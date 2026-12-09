package org.egov.rms.model;

/**
 * RMS alert names as the test file (and the Health implementation) spells them; the livelihood test flow maps
 * them to a sub-asset and issue sub type.
 */
public final class Alert {

    private Alert() {
    }

    public enum AlertType {
        PANEL,
        INVERTER,
        BATTERY,
        GRID
    }

    public enum AlertSubType {
        // Panel
        LOW_GENERATION,
        // Inverter
        SHUTDOWN,
        HIGH_VOLTAGE,
        // Battery
        BURNT_DISCONNECTED,
        DEEP_DISCHARGING,
        OVERCHARGING,
        // Grid
        VOLTAGE_VARIATION_LOW,
        VOLTAGE_VARIATION_HIGH
    }
}
