package org.egov.rms.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.CenterData;
import org.egov.rms.model.PanelGraphResponse;
import org.egov.rms.model.RmsFinding;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * The four livelihood RMS rules (PRD / story #278):
 * <ul>
 *   <li>Panel / Low Generation: solar below the threshold (10%) of solar + grid on each of the last 7 complete
 *       days. A day with no data, or no consumption at all, breaks the run.</li>
 *   <li>Inverter / Shutdown: no signal from the device for 3 days.</li>
 *   <li>Battery / Disconnected: battery voltage zero (Health's Burnt/Disconnected).</li>
 *   <li>Battery / No Charging: charging vs discharging over 3 days flagged abnormal (Health's Deep
 *       Discharging/Overcharging).</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LivelihoodRuleEngine {

    static final int PANEL_DAYS = 7;

    private final RMSConfiguration config;

    /** Panel / Low Generation for one device, given today's date in the RMS time zone. */
    public Optional<RmsFinding> panelLowGeneration(PanelGraphResponse.PanelFacility device, LocalDate today) {
        String centerId = centerId(device);
        PanelGraphResponse.Consumption consumption = device.getConsumption();
        if (centerId == null || consumption == null || consumption.getCategories() == null) {
            return Optional.empty();
        }
        Map<LocalDate, Double[]> byDay = new HashMap<>();
        List<String> days = consumption.getCategories();
        for (int i = 0; i < days.size(); i++) {
            try {
                byDay.put(LocalDate.parse(days.get(i)),
                        new Double[]{valueAt(consumption.getSolarDatas(), i), valueAt(consumption.getGridDatas(), i)});
            } catch (DateTimeParseException e) {
                log.debug("Unparseable day {} for centerId={}", days.get(i), centerId);
            }
        }

        double threshold = config.getSolarThresholdPercent();
        Map<String, Object> solarPercentByDay = new LinkedHashMap<>();
        // The last 7 complete days, oldest first; today is still in progress and does not count.
        for (int back = PANEL_DAYS; back >= 1; back--) {
            LocalDate day = today.minusDays(back);
            Double[] reading = byDay.get(day);
            if (reading == null || reading[0] == null || reading[1] == null || reading[0] + reading[1] <= 0) {
                return Optional.empty(); // missing data does not count toward the rule
            }
            double solarPercent = reading[0] * 100 / (reading[0] + reading[1]);
            if (solarPercent >= threshold) {
                return Optional.empty();
            }
            solarPercentByDay.put(day.toString(), Math.round(solarPercent * 100) / 100.0);
        }

        Map<String, Object> values = new LinkedHashMap<>();
        values.put("solarPercentByDay", solarPercentByDay);
        values.put("thresholdPercent", threshold);
        return Optional.of(finding(device, "PANEL", "LOW_GENERATION", values));
    }

    /** Inverter / Shutdown: the device has not synced for the configured number of days (3). */
    public Optional<RmsFinding> inverterShutdown(CenterData device, Instant now) {
        if (device == null || device.getCenterId() == null) {
            return Optional.empty();
        }
        Instant lastSync = parseInstant(device.getLastSyncTime());
        if (lastSync == null) {
            log.warn("No usable last_sync_time for centerId={}: {}", device.getCenterId(), device.getLastSyncTime());
            return Optional.empty();
        }
        long daysWithoutSignal = Duration.between(lastSync, now).toDays();
        if (daysWithoutSignal < config.getLivelihoodInverterNoSignalDays()) {
            return Optional.empty();
        }
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("daysWithoutSignal", daysWithoutSignal);
        values.put("thresholdDays", config.getLivelihoodInverterNoSignalDays());
        return Optional.of(RmsFinding.builder()
                .centerId(device.getCenterId())
                .subAssetType("INVERTER")
                .issueSubType("SHUTDOWN")
                .lastSyncTime(device.getLastSyncTime())
                .triggerValues(values)
                .build());
    }

    /** Battery / Disconnected: Elmeasure returned the device for a zero battery voltage today. */
    public Optional<RmsFinding> batteryDisconnected(PanelGraphResponse.PanelFacility device) {
        if (centerId(device) == null) {
            return Optional.empty();
        }
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("lowestBatteryVoltageToday", device.getConsumption() != null
                ? valueAt(device.getConsumption().getVoltageReadings(), 0) : null);
        return Optional.of(finding(device, "BATTERY", "DISCONNECTED", values));
    }

    /** Battery / No Charging: Elmeasure flagged the 3-day charging vs discharging as abnormal. */
    public Optional<RmsFinding> batteryNoCharging(PanelGraphResponse.PanelFacility device) {
        PanelGraphResponse.BatteryHealth health = device.getBatteryHealth();
        if (centerId(device) == null || health == null || !StringUtils.hasText(health.getInfo())) {
            return Optional.empty();
        }
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("batteryCharging3Days", health.getBatteryCharging());
        values.put("batteryDischarging3Days", health.getBatteryDischarging());
        values.put("elmeasureFlag", health.getInfo());
        return Optional.of(finding(device, "BATTERY", "NO_CHARGING", values));
    }

    /** Every rule over the data of one run. */
    public List<RmsFinding> evaluate(List<PanelGraphResponse.PanelFacility> solarVsGrid,
                                     List<CenterData> inactiveDevices,
                                     List<PanelGraphResponse.PanelFacility> batteryVoltageZero,
                                     List<PanelGraphResponse.PanelFacility> batteryChargeAbnormal,
                                     LocalDate today, Instant now) {
        List<RmsFinding> findings = new ArrayList<>();
        solarVsGrid.forEach(device -> panelLowGeneration(device, today).ifPresent(findings::add));
        inactiveDevices.forEach(device -> inverterShutdown(device, now).ifPresent(findings::add));
        batteryVoltageZero.forEach(device -> batteryDisconnected(device).ifPresent(findings::add));
        batteryChargeAbnormal.forEach(device -> batteryNoCharging(device).ifPresent(findings::add));
        return findings;
    }

    private static RmsFinding finding(PanelGraphResponse.PanelFacility device, String subAssetType, String issueSubType,
                                      Map<String, Object> values) {
        return RmsFinding.builder()
                .centerId(centerId(device))
                .subAssetType(subAssetType)
                .issueSubType(issueSubType)
                .lastSyncTime(device.getCenterData() != null ? device.getCenterData().getLastSyncTime() : null)
                .triggerValues(values)
                .build();
    }

    private static String centerId(PanelGraphResponse.PanelFacility device) {
        if (device == null) {
            return null;
        }
        if (device.getCenterData() != null && StringUtils.hasText(device.getCenterData().getCenterId())) {
            return device.getCenterData().getCenterId();
        }
        return StringUtils.hasText(device.getDeviceInstanceId()) ? device.getDeviceInstanceId() : null;
    }

    private static Double valueAt(List<Double> values, int index) {
        return values != null && index < values.size() ? values.get(index) : null;
    }

    /** Elmeasure sends e.g. 2026-10-18T10:30:00+05:30. */
    static Instant parseInstant(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        try {
            return OffsetDateTime.parse(value.trim()).toInstant();
        } catch (DateTimeParseException e) {
            try {
                return Instant.parse(value.trim());
            } catch (DateTimeParseException ignored) {
                return null;
            }
        }
    }
}
