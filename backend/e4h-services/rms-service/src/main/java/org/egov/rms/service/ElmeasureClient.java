package org.egov.rms.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.CenterData;
import org.egov.rms.model.ElmeasureCenterDatasResponse;
import org.egov.rms.model.PanelGraphResponse;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.egov.rms.service.RestTemplateSslUtils.restTemplateAcceptingAllCerts;

/**
 * The Elmeasure (RMS vendor) calls the livelihood rules need. Every call is a POST with the Access-Token
 * header; the graph endpoint pages its devices.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ElmeasureClient {

    static final int PAGE_SIZE = 100;

    private final RMSConfiguration config;

    /** Daily solar and grid consumption of every device over the last 7 days (including today, partially). */
    public List<PanelGraphResponse.PanelFacility> fetchSolarVsGrid() {
        return fetchGraph("solarVsGrid_Eb_Diff", "last_seven_days", "deltaSum", null);
    }

    /** Devices whose battery voltage dropped to 0 today (lowest reading of the day). */
    public List<PanelGraphResponse.PanelFacility> fetchBatteryVoltageZeroToday() {
        return fetchGraph("batteryVoltage_Filtered", "today", "min", Map.of("compareFunction", "eq", "compareValue", 0));
    }

    /**
     * Devices whose battery charging vs discharging over the last 3 days is abnormal, as Elmeasure judges it
     * (the Health implementation's deep discharge / overcharge), with the charging and discharging totals.
     */
    public List<PanelGraphResponse.PanelFacility> fetchBatteryChargeVsDischargeAbnormal() {
        return fetchGraph("batteryChargeVsDischarge_Eb_Filtered", "last_three_days", "deltaSum", null);
    }

    /** Devices Elmeasure reports as Inactive (not communicating), with their last sync time. */
    public List<CenterData> fetchInactiveDevices() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", List.of(Map.of("label", "Inactive")));
        body.put("pagination", Map.of("page", 1, "size", 10000));
        ElmeasureCenterDatasResponse response = post(config.getCenterDatasEndpoint(), body, ElmeasureCenterDatasResponse.class);
        return response != null && response.getCenterDatas() != null ? response.getCenterDatas() : List.of();
    }

    private List<PanelGraphResponse.PanelFacility> fetchGraph(String graphType, String period, String aggregation,
                                                              Map<String, Object> filter) {
        List<PanelGraphResponse.PanelFacility> devices = new ArrayList<>();
        for (int page = 1; ; page++) {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("graphType", graphType);
            body.put("time_range", Map.of("time_period", Map.of("value", period), "custom_range", Map.of()));
            body.put("frequency", "daily");
            body.put("aggregation", aggregation);
            if (filter != null) {
                body.put("filters", List.of(filter));
            }
            body.put("pagination", Map.of("page", page, "size", PAGE_SIZE));

            PanelGraphResponse response = post(config.getCenterDetailsEndpoint(), body, PanelGraphResponse.class);
            PanelGraphResponse.PanelData data = response != null ? response.getData() : null;
            List<PanelGraphResponse.PanelFacility> pageDevices =
                    data != null && data.getFacilities() != null ? data.getFacilities() : List.of();
            devices.addAll(pageDevices);

            Integer totalPages = data != null && data.getPagination() != null ? data.getPagination().getTotalPages() : null;
            boolean lastPage = totalPages != null ? page >= totalPages : pageDevices.size() < PAGE_SIZE;
            if (lastPage || pageDevices.isEmpty()) {
                break;
            }
        }
        log.info("ELMEASURE graphType={} period={} devices={}", graphType, period, devices.size());
        return devices;
    }

    private <T> T post(String endpoint, Map<String, Object> body, Class<T> type) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setAccept(List.of(MediaType.APPLICATION_JSON));
        headers.set("Access-Token", config.getRmsApiAccessToken());
        try {
            RestTemplate restTemplate = restTemplateAcceptingAllCerts();
            return restTemplate.exchange(config.getRmsApiBaseUrl() + endpoint, HttpMethod.POST,
                    new HttpEntity<>(body, headers), type).getBody();
        } catch (Exception e) {
            throw new IllegalStateException("Elmeasure call " + endpoint + " failed: " + e.getMessage(), e);
        }
    }
}
