package org.egov.rms.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.CenterData;
import org.egov.rms.model.LivelihoodRmsRunResult;
import org.egov.rms.model.LivelihoodTicketResult;
import org.egov.rms.model.PanelGraphResponse;
import org.egov.rms.model.RmsAlertOutcome;
import org.egov.rms.model.RmsFinding;
import org.egov.rms.repository.CenterIdMappingRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;

/**
 * The daily livelihood RMS run (rms-rule-engine CronJob → POST /v1/trigger): reads Elmeasure, applies the four
 * PRD rules, finds each device's end user site from the mobile-number mapping, and raises the tickets.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LivelihoodRmsRunService {

    private final RMSConfiguration config;
    private final ElmeasureClient elmeasureClient;
    private final LivelihoodRuleEngine ruleEngine;
    private final CenterIdMappingRepository mappingRepository;
    private final LivelihoodRmsTicketService ticketService;

    public LivelihoodRmsRunResult run() {
        LivelihoodRmsRunResult runResult = new LivelihoodRmsRunResult();
        RequestInfo requestInfo = ticketService.systemRequestInfo();
        Instant now = Instant.now();
        LocalDate today = LocalDate.now(ZoneId.of(config.getLivelihoodZone()));

        List<RmsFinding> findings = ruleEngine.evaluate(
                fetch("solarVsGrid", elmeasureClient::fetchSolarVsGrid, runResult),
                fetch("inactiveDevices", elmeasureClient::fetchInactiveDevices, runResult),
                fetch("batteryVoltageZero", elmeasureClient::fetchBatteryVoltageZeroToday, runResult),
                fetch("batteryChargeVsDischarge", elmeasureClient::fetchBatteryChargeVsDischargeAbnormal, runResult),
                today, now);
        runResult.setFindings(findings.size());

        Set<String> raisedThisRun = new HashSet<>();
        for (RmsFinding finding : findings) {
            Optional<String> facilityId = mappingRepository.findFacilityIdByCenterId(finding.getCenterId());
            if (facilityId.isEmpty()) {
                runResult.setUnmatchedDevices(runResult.getUnmatchedDevices() + 1);
                log.warn("RMS_FINDING_UNMATCHED_DEVICE centerId={} rule={}/{}",
                        finding.getCenterId(), finding.getSubAssetType(), finding.getIssueSubType());
                ticketService.recordAlert(finding, LivelihoodTicketResult.builder()
                        .centerId(finding.getCenterId())
                        .subAssetType(finding.getSubAssetType())
                        .issueSubType(finding.getIssueSubType())
                        .outcome(RmsAlertOutcome.UNMATCHED_DEVICE)
                        .error("Device is not matched to an end user site")
                        .build(), now);
                continue;
            }
            LivelihoodTicketResult result = ticketService.raise(finding, facilityId.get(), null, null,
                    requestInfo, raisedThisRun);
            runResult.getResults().add(result);
            if (result.getTicketId() != null) {
                runResult.setTicketsCreated(runResult.getTicketsCreated() + 1);
            } else if (result.isSkipped()) {
                runResult.setSkipped(runResult.getSkipped() + 1);
            } else {
                runResult.setFailed(runResult.getFailed() + 1);
            }
        }

        log.info("RMS_RUN_DONE findings={} created={} skipped={} unmatched={} failed={} elmeasureErrors={}",
                runResult.getFindings(), runResult.getTicketsCreated(), runResult.getSkipped(),
                runResult.getUnmatchedDevices(), runResult.getFailed(), runResult.getElmeasureErrors());
        return runResult;
    }

    /** One Elmeasure call; when it fails, its rule is skipped this run and the others still run. */
    private <T> List<T> fetch(String name, Supplier<List<T>> call, LivelihoodRmsRunResult runResult) {
        try {
            return call.get();
        } catch (Exception e) {
            log.error("RMS_ELMEASURE_FAILED call={}", name, e);
            runResult.getElmeasureErrors().add(name + ": " + e.getMessage());
            return List.of();
        }
    }
}
