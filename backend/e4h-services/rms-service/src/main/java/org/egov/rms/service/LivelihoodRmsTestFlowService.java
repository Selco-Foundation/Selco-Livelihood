package org.egov.rms.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.Alert;
import org.egov.rms.model.LivelihoodTestAlert;
import org.egov.rms.model.LivelihoodTicketResult;
import org.egov.rms.model.RmsFinding;
import org.egov.rms.repository.CenterIdMappingRepository;
import org.springframework.core.io.Resource;
import org.springframework.core.io.ResourceLoader;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Livelihood RMS test flow: instead of reading Elmeasure, raises a ticket for every entry of a fixed file of
 * devices / end users and alerts (rms.livelihood.test.flow.enabled). Each entry goes through the same checks as the
 * daily run (pause, one open RMS ticket per end user) in {@link LivelihoodRmsTicketService}.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LivelihoodRmsTestFlowService {

    private final RMSConfiguration config;
    private final ObjectMapper objectMapper;
    private final ResourceLoader resourceLoader;
    private final CenterIdMappingRepository mappingRepository;
    private final LivelihoodRmsTicketService ticketService;

    public List<LivelihoodTicketResult> run() {
        List<LivelihoodTestAlert> entries = loadEntries();
        log.info("LIVELIHOOD_RMS_TEST_FLOW start entries={} file={}", entries.size(), config.getLivelihoodTestFlowFile());

        RequestInfo requestInfo = ticketService.systemRequestInfo();
        Set<String> raisedThisRun = new HashSet<>();
        List<LivelihoodTicketResult> results = new ArrayList<>();
        for (LivelihoodTestAlert entry : entries) {
            results.add(process(entry, requestInfo, raisedThisRun));
        }

        long created = results.stream().filter(r -> r.getTicketId() != null).count();
        long skipped = results.stream().filter(LivelihoodTicketResult::isSkipped).count();
        log.info("LIVELIHOOD_RMS_TEST_FLOW done entries={} created={} skipped={} failed={}",
                results.size(), created, skipped, results.size() - created - skipped);
        return results;
    }

    LivelihoodTicketResult process(LivelihoodTestAlert entry, RequestInfo requestInfo, Set<String> raisedThisRun) {
        // No facility given: take the one the device was matched to by the end user's mobile (mapping sync).
        if (!StringUtils.hasText(entry.getFacilityId()) && StringUtils.hasText(entry.getDeviceId())) {
            mappingRepository.findFacilityIdByCenterId(entry.getDeviceId().trim()).ifPresent(entry::setFacilityId);
        }

        String[] mapping = subAssetAndIssueSubType(entry.getAlertType(), entry.getAlertSubType());
        if (mapping == null) {
            return LivelihoodTicketResult.builder().facilityId(entry.getFacilityId()).assetId(entry.getAssetId())
                    .error("Alert " + entry.getAlertType() + "/" + entry.getAlertSubType()
                            + " does not raise a livelihood ticket").build();
        }
        if (!StringUtils.hasText(entry.getFacilityId())) {
            return LivelihoodTicketResult.builder().assetId(entry.getAssetId())
                    .subAssetType(mapping[0]).issueSubType(mapping[1])
                    .error("facilityId is required, or a deviceId matched to an end user site").build();
        }

        Map<String, Object> triggerValues = new LinkedHashMap<>();
        triggerValues.put("source", "test file");
        triggerValues.put("alert", entry.getAlertType() + "/" + entry.getAlertSubType());
        RmsFinding finding = RmsFinding.builder()
                .centerId(entry.getDeviceId())
                .subAssetType(mapping[0])
                .issueSubType(mapping[1])
                .lastSyncTime(entry.getLastSyncTime())
                .triggerValues(triggerValues)
                .build();
        return ticketService.raise(finding, entry.getFacilityId().trim(), entry.getAssetId(), entry.getMobileNumber(),
                requestInfo, raisedThisRun);
    }

    /**
     * The sub-asset type and issue sub type (MDMS Incident.IssueSubTypes code) a test-file alert raises a ticket
     * for, or null when the alert is not one of the four livelihood RMS rules.
     */
    static String[] subAssetAndIssueSubType(Alert.AlertType type, Alert.AlertSubType subType) {
        if (type == null || subType == null) {
            return null;
        }
        return switch (subType) {
            case LOW_GENERATION -> type == Alert.AlertType.PANEL ? new String[]{"PANEL", "LOW_GENERATION"} : null;
            case SHUTDOWN -> type == Alert.AlertType.INVERTER ? new String[]{"INVERTER", "SHUTDOWN"} : null;
            case BURNT_DISCONNECTED -> type == Alert.AlertType.BATTERY ? new String[]{"BATTERY", "DISCONNECTED"} : null;
            case DEEP_DISCHARGING, OVERCHARGING ->
                    type == Alert.AlertType.BATTERY ? new String[]{"BATTERY", "NO_CHARGING"} : null;
            default -> null;
        };
    }

    private List<LivelihoodTestAlert> loadEntries() {
        Resource resource = resourceLoader.getResource(config.getLivelihoodTestFlowFile());
        try (InputStream in = resource.getInputStream()) {
            List<LivelihoodTestAlert> entries = objectMapper.readValue(in, new TypeReference<List<LivelihoodTestAlert>>() {});
            return entries != null ? entries : List.of();
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read livelihood RMS test file " + config.getLivelihoodTestFlowFile(), e);
        }
    }
}
