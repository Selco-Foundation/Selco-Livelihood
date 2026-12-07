package org.egov.rms.web.controller;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.rms.service.CenterIdMappingService;
import org.egov.rms.service.LivelihoodRmsTestFlowService;
import org.egov.rms.service.PauseAccessDeniedException;
import org.egov.rms.service.LivelihoodRmsRunService;
import org.egov.rms.service.LivelihoodRmsTicketService;
import org.egov.rms.service.TicketPauseService;
import org.egov.rms.model.TicketPauseManageRequest;
import org.egov.rms.model.TicketPauseExpiryRequest;
import org.egov.rms.model.TicketPauseExpiryResponse;
import org.egov.rms.model.TicketPauseBulkResponse;
import org.egov.rms.model.TicketPauseHistorySearchRequest;
import org.egov.rms.model.TicketPauseHistorySearchResponse;
import org.egov.rms.model.TicketPauseResponse;
import org.egov.rms.model.TicketPauseSearchRequest;
import org.egov.rms.model.TicketPausedFacilityListRequest;
import org.egov.rms.model.TicketPausedFacilityListResponse;
import org.egov.rms.model.MappingSearchRequest;
import org.egov.rms.model.MappingSyncSummary;
import org.egov.rms.model.TicketStatusUpdateRequest;
import org.egov.rms.model.TicketStatusUpdateResponse;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.repository.RmsTicketRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/v1")
@RequiredArgsConstructor
public class RMSController {

    private final CenterIdMappingService mappingService;
    private final LivelihoodRmsRunService livelihoodRmsRunService;
    private final RmsTicketRepository rmsTicketRepository;
    private final TicketPauseService ticketPauseService;
    private final RMSConfiguration config;
    private final LivelihoodRmsTestFlowService livelihoodRmsTestFlowService;

    /**
     * The daily livelihood RMS run (rms-rule-engine CronJob): Elmeasure data → PRD rules → tickets. With
     * rms.livelihood.test.flow.enabled the alerts come from the test file instead of Elmeasure.
     */
    @PostMapping("/trigger")
    public ResponseEntity<?> triggerWorkflow() {
        try {
            if (Boolean.TRUE.equals(config.getLivelihoodTestFlowEnabled())) {
                log.info("RMS trigger: running the livelihood RMS test flow");
                return ResponseEntity.ok(livelihoodRmsTestFlowService.run());
            }
            log.info("RMS trigger: running the livelihood RMS rules");
            return ResponseEntity.ok(livelihoodRmsRunService.run());
        } catch (Exception e) {
            log.error("Error running the livelihood RMS rules", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Error running the livelihood RMS rules: " + e.getMessage()));
        }
    }

    /**
     * Syncs RMS devices from the vendor's get_center_details and matches each to a livelihood end user site by
     * the end user's mobile number. Called weekly by the rms-mapping-sync CronJob; returns what it did.
     */
    @PostMapping("/mapping/sync")
    public ResponseEntity<MappingSyncSummary> syncMappings() {
        log.info("Manual trigger received for mapping sync from RMS API");
        MappingSyncSummary summary = mappingService.syncMappingsFromApi();
        return summary.getError() != null
                ? ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(summary)
                : ResponseEntity.ok(summary);
    }

    /**
     * Re-checks mappings not validated for rms.mapping.validation.days days (rms-mapping-validate CronJob).
     */
    @PostMapping("/mapping/validate")
    public ResponseEntity<MappingSyncSummary> validateMappings() {
        log.info("Manual trigger received for mapping validation");
        return ResponseEntity.ok(mappingService.validateMappings(config.getMappingValidationDays()));
    }

    /**
     * RMS devices with their matched livelihood facility, filterable by match status (e.g. NO_MATCH and
     * MULTIPLE_MATCH, the devices whose end user mobile has to be fixed). Mobile numbers are masked.
     */
    @PostMapping("/mapping/_search")
    public ResponseEntity<?> searchMappings(@RequestBody(required = false) MappingSearchRequest request) {
        try {
            return ResponseEntity.ok(mappingService.searchMappings(request));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Webhook from im-services when a ticket's status changes to resolved or closed.
     */
    @PostMapping("/ticket/status/update")
    public ResponseEntity<TicketStatusUpdateResponse> updateTicketStatus(@RequestBody TicketStatusUpdateRequest request) {
        if (request == null || request.getIncidentId() == null || request.getApplicationStatus() == null) {
            return ResponseEntity.badRequest().body(TicketStatusUpdateResponse.error(
                    "Invalid request: incidentId and applicationStatus are required"));
        }
        // im-services calls this when a ticket is resolved or closed; a closed RMS ticket frees the end user for
        // a new RMS ticket (SPL-02). Other statuses change nothing.
        boolean closed = LivelihoodRmsTicketService.isClosed(request.getApplicationStatus());
        if (closed) {
            rmsTicketRepository.markClosed(request.getIncidentId());
        }
        log.info("Ticket status update received - Ticket ID: {}, Status: {}, closed: {}",
                request.getIncidentId(), request.getApplicationStatus(), closed);
        return ResponseEntity.ok(TicketStatusUpdateResponse.success(
                request.getIncidentId(), request.getApplicationStatus(), closed ? 1 : 0, closed));
    }

    /**
     * Manage facility pause/resume for RMS auto-ticket creation.
     */
    @PostMapping("/ticket/pause")
    public ResponseEntity<?> manageTicketPause(@RequestBody TicketPauseManageRequest request) {
        boolean bulk = request != null && request.getTicketPauses() != null && !request.getTicketPauses().isEmpty();
        try {
            // PauseFacilities changes several facilities at once (all or none); PauseFacility one.
            if (bulk) {
                return ResponseEntity.ok(ticketPauseService.managePauses(request));
            }
            TicketPauseResponse response = ticketPauseService.managePause(request);
            return ResponseEntity.ok(response);
        } catch (PauseAccessDeniedException e) {
            log.warn("Ticket pause manage denied: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(bulk
                    ? TicketPauseBulkResponse.error(e.getCode(), e.getMessage())
                    : TicketPauseResponse.error(e.getCode(), e.getMessage()));
        } catch (IllegalArgumentException e) {
            log.warn("Invalid ticket pause manage request: {}", e.getMessage());
            return ResponseEntity.badRequest().body(bulk
                    ? TicketPauseBulkResponse.error("VALIDATION_ERROR", e.getMessage())
                    : TicketPauseResponse.error("VALIDATION_ERROR", e.getMessage()));
        } catch (Exception e) {
            log.error("Error managing ticket pause", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(TicketPauseResponse.error("INTERNAL_SERVER_ERROR",
                            "Error managing ticket pause: " + e.getMessage()));
        }
    }

    /**
     * Fetch pause state for a facility.
     */
    @PostMapping("/ticket/pause/_search")
    public ResponseEntity<TicketPauseResponse> searchTicketPause(@RequestBody TicketPauseSearchRequest request) {
        try {
            TicketPauseResponse response = ticketPauseService.getPauseState(request);
            return ResponseEntity.ok(response);
        } catch (PauseAccessDeniedException e) {
            log.warn("Ticket pause search denied: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(TicketPauseResponse.error(e.getCode(), e.getMessage()));
        } catch (IllegalArgumentException e) {
            log.warn("Invalid ticket pause search request: {}", e.getMessage());
            return ResponseEntity.badRequest().body(TicketPauseResponse.error("VALIDATION_ERROR", e.getMessage()));
        } catch (Exception e) {
            log.error("Error searching ticket pause", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(TicketPauseResponse.error("INTERNAL_SERVER_ERROR",
                            "Error searching ticket pause: " + e.getMessage()));
        }
    }

    /**
     * Fetch paused facilities list for given boundaries.
     */
    @PostMapping("/ticket/paused_facility")
    public ResponseEntity<TicketPausedFacilityListResponse> searchPausedFacilities(@RequestBody TicketPausedFacilityListRequest request) {
        try {
            TicketPausedFacilityListResponse response = ticketPauseService.listPausedFacilities(request);
            return ResponseEntity.ok(response);
        } catch (PauseAccessDeniedException e) {
            log.warn("Paused facility list denied: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(TicketPausedFacilityListResponse.error(e.getCode(), e.getMessage()));
        } catch (IllegalArgumentException e) {
            log.warn("Invalid paused facility list request: {}", e.getMessage());
            return ResponseEntity.badRequest().body(TicketPausedFacilityListResponse.error("VALIDATION_ERROR", e.getMessage()));
        } catch (Exception e) {
            log.error("Error searching paused facilities", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(TicketPausedFacilityListResponse.error("INTERNAL_SERVER_ERROR",
                            "Error searching paused facilities: " + e.getMessage()));
        }
    }

    /**
     * Pause / resume history of a facility (who, when, old and new status), newest first.
     */
    @PostMapping("/ticket/pause/history/_search")
    public ResponseEntity<TicketPauseHistorySearchResponse> searchTicketPauseHistory(
            @RequestBody TicketPauseHistorySearchRequest request) {
        try {
            return ResponseEntity.ok(ticketPauseService.searchHistory(request));
        } catch (PauseAccessDeniedException e) {
            log.warn("Ticket pause history search denied: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(TicketPauseHistorySearchResponse.error(e.getCode(), e.getMessage()));
        } catch (IllegalArgumentException e) {
            log.warn("Invalid ticket pause history search request: {}", e.getMessage());
            return ResponseEntity.badRequest().body(TicketPauseHistorySearchResponse.error("VALIDATION_ERROR", e.getMessage()));
        } catch (Exception e) {
            log.error("Error searching ticket pause history", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(TicketPauseHistorySearchResponse.error("INTERNAL_SERVER_ERROR",
                            "Error searching ticket pause history: " + e.getMessage()));
        }
    }

    /**
     * Reconcile expired paused facilities (for Kubernetes CronJob trigger).
     */
    @PostMapping("/ticket/pause/_expire")
    public ResponseEntity<TicketPauseExpiryResponse> reconcileExpiredPauses(@RequestBody(required = false) TicketPauseExpiryRequest request) {
        try {
            TicketPauseExpiryResponse response = ticketPauseService.reconcileExpiredPauses(request);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            log.warn("Invalid pause expiry reconciliation request: {}", e.getMessage());
            return ResponseEntity.badRequest().body(TicketPauseExpiryResponse.error("VALIDATION_ERROR", e.getMessage()));
        } catch (Exception e) {
            log.error("Error reconciling expired paused facilities", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(TicketPauseExpiryResponse.error("INTERNAL_SERVER_ERROR",
                            "Error reconciling expired paused facilities: " + e.getMessage()));
        }
    }
}

