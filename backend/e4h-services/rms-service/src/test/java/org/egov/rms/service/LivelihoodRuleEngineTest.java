package org.egov.rms.service;

import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.CenterData;
import org.egov.rms.model.PanelGraphResponse;
import org.egov.rms.model.RmsFinding;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

public class LivelihoodRuleEngineTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 8);

    private LivelihoodRuleEngine engine;

    @BeforeEach
    public void setUp() {
        RMSConfiguration config = new RMSConfiguration();
        config.setSolarThresholdPercent(10);
        config.setLivelihoodInverterNoSignalDays(3);
        engine = new LivelihoodRuleEngine(config);
    }

    @Test
    public void lowGenerationWhenSolarIsUnderTenPercentOnEachOfTheLastSevenCompleteDays() {
        // Today (2026-12-08) is partial and high, and the dates arrive out of order: neither matters.
        PanelGraphResponse.PanelFacility device = solarVsGrid(Map.of(
                "2026-12-08", new double[]{5, 1},
                "2026-12-04", new double[]{0.5, 9.5}, "2026-12-01", new double[]{0.2, 4.8},
                "2026-12-07", new double[]{0.9, 9}, "2026-12-02", new double[]{0, 6},
                "2026-12-06", new double[]{0.4, 8}, "2026-12-03", new double[]{0.3, 7},
                "2026-12-05", new double[]{0.1, 3}));

        Optional<RmsFinding> finding = engine.panelLowGeneration(device, TODAY);

        assertTrue(finding.isPresent());
        assertEquals("PANEL", finding.get().getSubAssetType());
        assertEquals("LOW_GENERATION", finding.get().getIssueSubType());
        assertEquals(7, ((Map<?, ?>) finding.get().getTriggerValues().get("solarPercentByDay")).size());
    }

    @Test
    public void noLowGenerationWhenOneDayIsAtOrAboveTenPercent() {
        Map<String, double[]> days = lowWeek();
        days.put("2026-12-05", new double[]{1, 9}); // exactly 10%: not below
        assertTrue(engine.panelLowGeneration(solarVsGrid(days), TODAY).isEmpty());
    }

    @Test
    public void aDayWithMissingDataBreaksTheSevenDayRun() {
        Map<String, double[]> missing = lowWeek();
        missing.remove("2026-12-03");
        assertTrue(engine.panelLowGeneration(solarVsGrid(missing), TODAY).isEmpty());

        Map<String, double[]> noConsumption = lowWeek();
        noConsumption.put("2026-12-03", new double[]{0, 0}); // device off: the shutdown rule's case, not low generation
        assertTrue(engine.panelLowGeneration(solarVsGrid(noConsumption), TODAY).isEmpty());
    }

    @Test
    public void shutdownAfterThreeDaysWithoutSignal() {
        Instant now = Instant.parse("2026-12-08T06:00:00Z");
        CenterData threeDays = CenterData.builder().centerId("DEV-1").lastSyncTime("2026-12-05T10:30:00+05:30").build();
        CenterData twoDays = CenterData.builder().centerId("DEV-2").lastSyncTime("2026-12-06T10:30:00+05:30").build();
        CenterData unknown = CenterData.builder().centerId("DEV-3").lastSyncTime("yesterday").build();

        Optional<RmsFinding> finding = engine.inverterShutdown(threeDays, now);
        assertTrue(finding.isPresent());
        assertEquals("SHUTDOWN", finding.get().getIssueSubType());
        assertEquals("2026-12-05T10:30:00+05:30", finding.get().getLastSyncTime());
        assertTrue(engine.inverterShutdown(twoDays, now).isEmpty());
        assertTrue(engine.inverterShutdown(unknown, now).isEmpty());
    }

    @Test
    public void batteryRulesFollowWhatElmeasureFlags() {
        PanelGraphResponse.PanelFacility zero = device("DEV-1");
        zero.setConsumption(PanelGraphResponse.Consumption.builder().voltageReadings(List.of(0.0)).build());
        assertEquals("DISCONNECTED", engine.batteryDisconnected(zero).orElseThrow().getIssueSubType());

        PanelGraphResponse.PanelFacility flagged = device("DEV-2");
        flagged.setBatteryHealth(PanelGraphResponse.BatteryHealth.builder()
                .batteryCharging(0.1).batteryDischarging(4.2).info("deepDischarge").build());
        RmsFinding noCharging = engine.batteryNoCharging(flagged).orElseThrow();
        assertEquals("NO_CHARGING", noCharging.getIssueSubType());
        assertEquals(4.2, noCharging.getTriggerValues().get("batteryDischarging3Days"));

        PanelGraphResponse.PanelFacility notFlagged = device("DEV-3");
        notFlagged.setBatteryHealth(PanelGraphResponse.BatteryHealth.builder().info("").build());
        assertTrue(engine.batteryNoCharging(notFlagged).isEmpty());
    }

    private static Map<String, double[]> lowWeek() {
        Map<String, double[]> days = new java.util.HashMap<>();
        for (int day = 1; day <= 7; day++) {
            days.put(String.format("2026-12-%02d", day), new double[]{0.5, 9.5});
        }
        return days;
    }

    private static PanelGraphResponse.PanelFacility solarVsGrid(Map<String, double[]> days) {
        List<String> categories = new ArrayList<>();
        List<Double> solar = new ArrayList<>();
        List<Double> grid = new ArrayList<>();
        days.forEach((day, reading) -> {
            categories.add(day);
            solar.add(reading[0]);
            grid.add(reading[1]);
        });
        PanelGraphResponse.PanelFacility device = device("DEV-1");
        device.setConsumption(PanelGraphResponse.Consumption.builder()
                .categories(categories).solarDatas(solar).gridDatas(grid).build());
        return device;
    }

    private static PanelGraphResponse.PanelFacility device(String centerId) {
        return PanelGraphResponse.PanelFacility.builder()
                .centerData(PanelGraphResponse.CenterData.builder().centerId(centerId).build())
                .build();
    }
}
