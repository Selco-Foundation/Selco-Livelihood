package org.egov.rms.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.FacilityDetails;
import org.egov.rms.model.PausedFacilityItem;
import org.egov.rms.model.TicketPauseBulkResponse;
import org.egov.rms.model.TicketPauseHistoryItem;
import org.egov.rms.model.TicketPauseHistorySearchRequest;
import org.egov.rms.model.TicketPauseHistorySearchResponse;
import org.egov.rms.model.TicketPauseManageRequest;
import org.egov.rms.model.TicketPausePayload;
import org.egov.rms.model.TicketPauseExpiryRequest;
import org.egov.rms.model.TicketPauseExpiryResponse;
import org.egov.rms.model.TicketPauseResponse;
import org.egov.rms.model.TicketPauseSearchRequest;
import org.egov.rms.model.TicketPausedFacilityListRequest;
import org.egov.rms.model.TicketPausedFacilityListResponse;
import org.egov.rms.repository.TicketPauseRepository;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class TicketPauseService {

    private static final int DEFAULT_LIMIT = 50;
    private static final int MAX_LIMIT = 200;
    private static final int DEFAULT_EXPIRE_BATCH_LIMIT = 200;
    private static final int MAX_EXPIRE_BATCH_LIMIT = 1000;

    private final TicketPauseRepository ticketPauseRepository;
    private final RMSConfiguration config;
    private final TicketPauseAuditEventPublisher ticketPauseAuditEventPublisher;
    private final UserDirectoryService userDirectoryService;
    private final PocJurisdictionService pocJurisdictionService;
    private final FacilityServiceClient facilityServiceClient;

    /**
     * Pauses or resumes RMS auto-ticket creation for one facility (PauseFacility). Only a Program PoC may do
     * this, and only for facilities in their HRMS state jurisdictions.
     */
    public TicketPauseResponse managePause(TicketPauseManageRequest request) {
        if (request == null || request.getTicketPause() == null) {
            throw new IllegalArgumentException("PauseFacility is required");
        }
        List<PreparedChange> changes = prepareChanges(request.getRequestInfo(), List.of(request.getTicketPause()));
        return apply(request.getRequestInfo(), changes.get(0));
    }

    /**
     * Pauses or resumes several facilities (PauseFacilities). Every facility is validated, including the PoC's
     * jurisdiction, before any is changed: one invalid facility rejects the whole request.
     */
    public TicketPauseBulkResponse managePauses(TicketPauseManageRequest request) {
        if (request == null || request.getTicketPauses() == null || request.getTicketPauses().isEmpty()) {
            throw new IllegalArgumentException("PauseFacilities is required");
        }
        if (request.getTicketPauses().size() > MAX_LIMIT) {
            throw new IllegalArgumentException("At most " + MAX_LIMIT + " facilities can be changed at once");
        }
        List<PreparedChange> changes = prepareChanges(request.getRequestInfo(), request.getTicketPauses());
        List<TicketPauseResponse> results = new ArrayList<>();
        for (PreparedChange change : changes) {
            results.add(apply(request.getRequestInfo(), change));
        }
        return TicketPauseBulkResponse.builder().success(true).results(results).build();
    }

    /** Validates every payload and resolves its facility; throws before anything is written. */
    private List<PreparedChange> prepareChanges(RequestInfo requestInfo, List<TicketPausePayload> payloads) {
        if (!isPauseEnabled()) {
            log.warn("Ticket pause manage requested while feature is disabled; ignoring request");
            throw new IllegalArgumentException("RMS ticket pause feature is disabled");
        }
        if (!pocJurisdictionService.isPoc(requestInfo)) {
            throw new PauseAccessDeniedException(PauseAccessDeniedException.ACCESS_DENIED,
                    "Only a Program PoC can enable or disable RMS auto ticket generation");
        }
        List<String> pocStates = pocJurisdictionService.getStateBoundaryCodes(requestInfo);

        Instant now = Instant.now();
        Set<String> seen = new LinkedHashSet<>();
        List<PreparedChange> changes = new ArrayList<>();
        for (TicketPausePayload payload : payloads) {
            if (payload == null || payload.getAction() == null) {
                throw new IllegalArgumentException("action is required");
            }
            validateFacilityId(payload.getFacilityId());
            String facilityId = payload.getFacilityId().trim();
            if (!seen.add(facilityId)) {
                throw new IllegalArgumentException("Facility " + facilityId + " appears more than once");
            }
            if (payload.getAction() == TicketPauseManageRequest.Action.PAUSE) {
                if (payload.getPausedUntil() == null) {
                    throw new IllegalArgumentException("pausedUntil is required when action is PAUSE");
                }
                if (!payload.getPausedUntil().isAfter(now)) {
                    throw new IllegalArgumentException("pausedUntil must be a future timestamp when action is PAUSE");
                }
            }
            FacilityDetails facility = facilityServiceClient.getFacilityById(facilityId);
            if (facility == null) {
                throw new IllegalArgumentException("Facility not found: " + facilityId);
            }
            assertInStates(facilityId, facility.getBoundaryCode(), pocStates);
            changes.add(new PreparedChange(payload, facilityId, facility));
        }
        log.info("Ticket pause manage request validated: count={}, requestedBy={}",
                changes.size(), extractRequestedBy(requestInfo));
        return changes;
    }

    private TicketPauseResponse apply(RequestInfo requestInfo, PreparedChange change) {
        if (change.payload.getAction() == TicketPauseManageRequest.Action.PAUSE) {
            return pause(requestInfo, change);
        }
        if (change.payload.getAction() == TicketPauseManageRequest.Action.RESUME) {
            return resume(requestInfo, change);
        }
        throw new IllegalArgumentException("Unsupported action: " + change.payload.getAction());
    }

    private TicketPauseResponse resume(RequestInfo requestInfo, PreparedChange change) {
        TicketPausePayload payload = change.payload;
        String facilityId = change.facilityId;
        Optional<TicketPauseRepository.TicketPauseRecord> existingPause =
                ticketPauseRepository.findActivePauseByFacility(facilityId, Instant.now());
        String tenantId = extractTenantId(requestInfo, payload.getTenantId());
        if (!existingPause.isPresent()) {
            log.info("Ticket resume skipped: no active pause found for facilityId={}", facilityId);
            return TicketPauseResponse.success(facilityId, false, null, 0L, null, "Facility was not paused");
        }

        TicketPauseRepository.TicketPauseRecord record = existingPause.get();
        int updated = ticketPauseRepository.deactivatePause(facilityId, record.getPausedUntil());
        log.info("Ticket resume processed: facilityId={}, updatedRows={}, pausedUntilSnapshot={}",
                facilityId, updated, record.getPausedUntil());
        String facilityName = firstText(change.facility.getFacilityName(), record.getFacilityName());
        String boundaryCode = firstText(change.facility.getBoundaryCode(), record.getBoundaryCode());
        recordHistorySafely(TicketPauseHistoryItem.builder()
                .tenantId(tenantId)
                .facilityId(facilityId)
                .facilityName(facilityName)
                .boundaryCode(boundaryCode)
                .action(TicketPauseManageRequest.Action.RESUME.name())
                .oldStatus(TicketPauseHistoryItem.STATUS_PAUSED)
                .newStatus(TicketPauseHistoryItem.STATUS_ACTIVE)
                .oldPausedUntil(record.getPausedUntil())
                .reason(normalize(payload.getReason()))
                .changedBy(extractRequestedBy(requestInfo))
                .changedByName(extractRequestedByForAudit(requestInfo))
                .build());
        publishPauseAuditSafely(
                requestInfo,
                TicketPauseManageRequest.Action.RESUME,
                facilityId,
                facilityName,
                boundaryCode,
                null,
                normalize(payload.getReason()),
                extractRequestedByForAudit(requestInfo),
                false,
                tenantId,
                existingPause
        );
        return TicketPauseResponse.success(
                facilityId,
                false,
                null,
                null,
                null,
                "Auto ticket creation resumed successfully"
        );
    }

    /** Pause history of a facility, newest first. A PoC may only read facilities in their states. */
    public TicketPauseHistorySearchResponse searchHistory(TicketPauseHistorySearchRequest request) {
        if (request == null || request.getHistorySearch() == null) {
            throw new IllegalArgumentException("HistorySearch is required");
        }
        validateFacilityId(request.getHistorySearch().getFacilityId());
        String facilityId = request.getHistorySearch().getFacilityId().trim();
        assertPocCanAccessFacility(request.getRequestInfo(), facilityId);

        int offset = request.getHistorySearch().getOffset() == null
                ? 0 : Math.max(0, request.getHistorySearch().getOffset());
        int limit = request.getHistorySearch().getLimit() == null
                ? DEFAULT_LIMIT : request.getHistorySearch().getLimit();
        if (limit <= 0) {
            throw new IllegalArgumentException("limit must be positive");
        }
        limit = Math.min(limit, MAX_LIMIT);
        return TicketPauseHistorySearchResponse.success(
                ticketPauseRepository.countHistory(facilityId),
                ticketPauseRepository.searchHistory(facilityId, offset, limit));
    }

    /** A PoC may only see or change facilities inside their HRMS states; other callers are not scoped. */
    private void assertPocCanAccessFacility(RequestInfo requestInfo, String facilityId) {
        if (!pocJurisdictionService.isPoc(requestInfo)) {
            return;
        }
        List<String> pocStates = pocJurisdictionService.getStateBoundaryCodes(requestInfo);
        FacilityDetails facility = facilityServiceClient.getFacilityById(facilityId);
        if (facility == null) {
            throw new IllegalArgumentException("Facility not found: " + facilityId);
        }
        assertInStates(facilityId, facility.getBoundaryCode(), pocStates);
    }

    private static void assertInStates(String facilityId, String boundaryCode, List<String> pocStates) {
        if (!PocJurisdictionService.isInStates(boundaryCode, pocStates)) {
            throw new PauseAccessDeniedException(PauseAccessDeniedException.POC_ACCESS_DENIED,
                    "Access denied: facility " + facilityId + " is outside your assigned state jurisdiction");
        }
    }

    private void recordHistorySafely(TicketPauseHistoryItem item) {
        try {
            ticketPauseRepository.insertHistory(item);
        } catch (Exception e) {
            log.error("Failed to record pause history for facilityId={} action={}",
                    item.getFacilityId(), item.getAction(), e);
        }
    }

    private static String firstText(String preferred, String fallback) {
        return StringUtils.hasText(preferred) ? preferred.trim() : fallback;
    }

    private record PreparedChange(TicketPausePayload payload, String facilityId, FacilityDetails facility) {
    }

    public TicketPauseResponse getPauseState(TicketPauseSearchRequest request) {
        if (!isPauseEnabled()) {
            log.warn("Ticket pause search requested while feature is disabled; treating as not paused");
            if (request != null && request.getTicketPause() != null
                    && StringUtils.hasText(request.getTicketPause().getFacilityId())) {
                String facilityId = request.getTicketPause().getFacilityId().trim();
                return TicketPauseResponse.success(
                        facilityId,
                        false,
                        null,
                        0L,
                        null,
                        "Facility is not paused"
                );
            }
            throw new IllegalArgumentException("RMS ticket pause feature is disabled");
        }
        if (request == null || request.getTicketPause() == null) {
            throw new IllegalArgumentException("request is required");
        }
        validateFacilityId(request.getTicketPause().getFacilityId());
        String facilityId = request.getTicketPause().getFacilityId().trim();
        assertPocCanAccessFacility(request.getRequestInfo(), facilityId);
        log.debug("Pause state lookup started: facilityId={}", facilityId);
        Optional<TicketPauseRepository.TicketPauseRecord> record = ticketPauseRepository.findActivePauseByFacility(facilityId, Instant.now());
        if (!record.isPresent()) {
            log.debug("Pause state lookup result: facilityId={}, isPaused=false", facilityId);
            return TicketPauseResponse.success(
                    facilityId,
                    false,
                    null,
                    0L,
                    null,
                    "Facility is not paused"
            );
        }
        TicketPauseRepository.TicketPauseRecord row = record.get();
        long daysLeft = Math.max(0, ChronoUnit.DAYS.between(Instant.now(), row.getPausedUntil()));
        log.debug("Pause state lookup result: facilityId={}, isPaused=true, pausedUntil={}, daysLeft={}",
                facilityId, row.getPausedUntil(), daysLeft);
        return TicketPauseResponse.success(
                facilityId,
                true,
                row.getPausedUntil(),
                daysLeft,
                row.getReason(),
                "Facility is paused"
        );
    }

    public TicketPausedFacilityListResponse listPausedFacilities(TicketPausedFacilityListRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("request is required");
        }
        if (request.getFacility() == null) {
            throw new IllegalArgumentException("Facility is required");
        }
        List<String> boundaryCodes = extractBoundaryFilters(request);
        if (pocJurisdictionService.isPoc(request.getRequestInfo())) {
            // A PoC only ever sees their own states: no filter means all of them, and filters outside are dropped.
            List<String> pocStates = pocJurisdictionService.getStateBoundaryCodes(request.getRequestInfo());
            if (boundaryCodes.isEmpty()) {
                boundaryCodes = pocStates;
            } else {
                boundaryCodes = boundaryCodes.stream()
                        .filter(code -> PocJurisdictionService.isInStates(code, pocStates))
                        .collect(Collectors.toList());
                if (boundaryCodes.isEmpty()) {
                    return TicketPausedFacilityListResponse.success(0L, new ArrayList<>());
                }
            }
        }
        if (boundaryCodes.isEmpty()) {
            throw new IllegalArgumentException("At least one of Facility.state, Facility.district, Facility.block or Facility.boundaryCodes is required");
        }
        int offset = extractOffset(request);
        int limit = extractLimit(request);
        if (limit <= 0) {
            throw new IllegalArgumentException("limit must be positive");
        }
        limit = Math.min(limit, MAX_LIMIT);
        log.info("Paused facilities list request: boundaryFiltersCount={}, offset={}, limit={}",
                boundaryCodes.size(), offset, limit);

        List<PausedFacilityItem> items = ticketPauseRepository.listActivePausedFacilities(boundaryCodes, offset, limit);
        enrichPausedByDisplayNames(request, items);
        long totalCount = ticketPauseRepository.countActivePausedFacilities(boundaryCodes);
        log.info("Paused facilities list response: totalCount={}, returnedCount={}", totalCount, items.size());
        return TicketPausedFacilityListResponse.success(totalCount, items);
    }

    public TicketPauseExpiryResponse reconcileExpiredPauses(TicketPauseExpiryRequest request) {
        int limit = DEFAULT_EXPIRE_BATCH_LIMIT;
        if (request != null && request.getLimit() != null) {
            if (request.getLimit() <= 0) {
                throw new IllegalArgumentException("limit must be positive");
            }
            limit = Math.min(request.getLimit(), MAX_EXPIRE_BATCH_LIMIT);
        }
        Instant now = Instant.now();
        List<TicketPauseRepository.TicketPauseRecord> expiredRows =
                ticketPauseRepository.findExpiredActivePauses(now, limit);

        if (expiredRows.isEmpty()) {
            return TicketPauseExpiryResponse.success(0, 0, 0, "No expired paused facilities found");
        }

        int resumedCount = 0;
        int skippedCount = 0;
        for (TicketPauseRepository.TicketPauseRecord row : expiredRows) {
            int updated = ticketPauseRepository.deactivatePause(row.getFacilityId(), row.getPausedUntil());
            if (updated > 0) {
                resumedCount += 1;
                String tenantId = StringUtils.hasText(row.getTenantId())
                        ? row.getTenantId().trim()
                        : extractTenantId(request != null ? request.getRequestInfo() : null, null);
                recordHistorySafely(TicketPauseHistoryItem.builder()
                        .tenantId(tenantId)
                        .facilityId(row.getFacilityId())
                        .facilityName(row.getFacilityName())
                        .boundaryCode(row.getBoundaryCode())
                        .action(TicketPauseHistoryItem.ACTION_AUTO_RESUME)
                        .oldStatus(TicketPauseHistoryItem.STATUS_PAUSED)
                        .newStatus(TicketPauseHistoryItem.STATUS_ACTIVE)
                        .oldPausedUntil(row.getPausedUntil())
                        .reason("Pause expired")
                        .changedBy("SYSTEM_AUTO_RESUME")
                        .changedByName("System (pause expired)")
                        .build());
                publishPauseAuditSafely(
                        request != null ? request.getRequestInfo() : null,
                        TicketPauseManageRequest.Action.RESUME,
                        row.getFacilityId(),
                        row.getFacilityName(),
                        row.getBoundaryCode(),
                        null,
                        row.getReason(),
                        "SYSTEM_AUTO_RESUME",
                        false,
                        tenantId,
                        Optional.of(row)
                );
            } else {
                skippedCount += 1;
            }
        }

        int processedCount = expiredRows.size();
        log.info("Expired pause reconciliation completed: processedCount={}, resumedCount={}, skippedCount={}",
                processedCount, resumedCount, skippedCount);
        return TicketPauseExpiryResponse.success(
                processedCount,
                resumedCount,
                skippedCount,
                "Expired paused facilities reconciled successfully"
        );
    }

    private int extractOffset(TicketPausedFacilityListRequest request) {
        return request.getFacility().getOffset() == null ? 0 : Math.max(0, request.getFacility().getOffset());
    }

    private int extractLimit(TicketPausedFacilityListRequest request) {
        return request.getFacility().getLimit() == null ? DEFAULT_LIMIT : request.getFacility().getLimit();
    }

    private List<String> extractBoundaryFilters(TicketPausedFacilityListRequest request) {
        // Use most-specific boundary level to avoid over-broad OR queries:
        // boundaryCodes > block > district > state
        List<String> boundaryCodes = normalizeBoundaryCodes(request.getFacility().getBoundaryCodes());
        if (!boundaryCodes.isEmpty()) {
            return new ArrayList<>(new LinkedHashSet<>(boundaryCodes));
        }

        List<String> blockCodes = normalizeBoundaryCodes(request.getFacility().getBlock());
        if (!blockCodes.isEmpty()) {
            return new ArrayList<>(new LinkedHashSet<>(blockCodes));
        }

        List<String> districtCodes = normalizeBoundaryCodes(request.getFacility().getDistrict());
        if (!districtCodes.isEmpty()) {
            return new ArrayList<>(new LinkedHashSet<>(districtCodes));
        }

        List<String> stateCodes = normalizeBoundaryCodes(request.getFacility().getState());
        return new ArrayList<>(new LinkedHashSet<>(stateCodes));
    }

    public boolean isFacilityPaused(String facilityId, Instant now) {
        if (!isPauseEnabled() || !StringUtils.hasText(facilityId)) {
            return false;
        }
        boolean paused = ticketPauseRepository.findActivePauseByFacility(facilityId.trim(), now != null ? now : Instant.now()).isPresent();
        if (paused) {
            log.debug("Facility pause check matched active pause: facilityId={}", facilityId);
        }
        return paused;
    }

    private TicketPauseResponse pause(RequestInfo requestInfo, PreparedChange change) {
        TicketPausePayload payload = change.payload;
        Instant now = Instant.now();
        Instant pausedUntil = payload.getPausedUntil();
        String facilityId = change.facilityId;
        Optional<TicketPauseRepository.TicketPauseRecord> previous =
                ticketPauseRepository.findActivePauseByFacility(facilityId, now);

        String tenantId = extractTenantId(requestInfo, payload.getTenantId());
        String requestedBy = extractRequestedBy(requestInfo);
        String requestedByDisplay = extractRequestedByForAudit(requestInfo);
        // Name and boundary come from facility-service, not the client, so the PoC scope cannot be bypassed.
        String facilityName = firstText(change.facility.getFacilityName(), normalize(payload.getFacilityName()));
        String boundaryCode = normalize(change.facility.getBoundaryCode());
        String normalizedReason = normalize(payload.getReason());
        ticketPauseRepository.upsertPause(
                facilityId,
                facilityName,
                boundaryCode,
                pausedUntil,
                normalizedReason,
                requestedBy,
                tenantId
        );
        log.info("Ticket pause applied: facilityId={}, pausedUntil={}, requestedBy={}", facilityId, pausedUntil, requestedBy);
        recordHistorySafely(TicketPauseHistoryItem.builder()
                .tenantId(tenantId)
                .facilityId(facilityId)
                .facilityName(facilityName)
                .boundaryCode(boundaryCode)
                .action(TicketPauseManageRequest.Action.PAUSE.name())
                .oldStatus(previous.isPresent() ? TicketPauseHistoryItem.STATUS_PAUSED : TicketPauseHistoryItem.STATUS_ACTIVE)
                .newStatus(TicketPauseHistoryItem.STATUS_PAUSED)
                .oldPausedUntil(previous.map(TicketPauseRepository.TicketPauseRecord::getPausedUntil).orElse(null))
                .newPausedUntil(pausedUntil)
                .reason(normalizedReason)
                .changedBy(requestedBy)
                .changedByName(requestedByDisplay)
                .build());
        publishPauseAuditSafely(
                requestInfo,
                TicketPauseManageRequest.Action.PAUSE,
                facilityId,
                facilityName,
                boundaryCode,
                pausedUntil,
                normalizedReason,
                requestedByDisplay,
                true,
                tenantId,
                Optional.empty()
        );
        return TicketPauseResponse.success(
                facilityId,
                true,
                pausedUntil,
                Math.max(0, ChronoUnit.DAYS.between(now, pausedUntil)),
                normalizedReason,
                "Auto ticket creation paused successfully"
        );
    }

    private String extractTenantId(RequestInfo requestInfo, String payloadTenantId) {
        if (StringUtils.hasText(payloadTenantId)) {
            return payloadTenantId.trim();
        }
        if (requestInfo != null
                && requestInfo.getUserInfo() != null
                && StringUtils.hasText(requestInfo.getUserInfo().getTenantId())) {
            return requestInfo.getUserInfo().getTenantId().trim();
        }
        return config.getDefaultTenantId();
    }

    private void enrichPausedByDisplayNames(TicketPausedFacilityListRequest request, List<PausedFacilityItem> items) {
        if (items == null || items.isEmpty()) {
            return;
        }
        Set<String> pausedByUuids = new LinkedHashSet<>();
        for (PausedFacilityItem item : items) {
            if (item != null && StringUtils.hasText(item.getPausedBy())) {
                pausedByUuids.add(item.getPausedBy().trim());
            }
        }
        if (pausedByUuids.isEmpty()) {
            return;
        }

        String tenantId = extractTenantId(
                request != null ? request.getRequestInfo() : null,
                request != null && request.getFacility() != null
                        && request.getFacility().getTenantId() != null
                        && !request.getFacility().getTenantId().isEmpty()
                        ? request.getFacility().getTenantId().get(0)
                        : null
        );

        Map<String, String> uuidToDisplayName = userDirectoryService.getDisplayNamesByUuids(
                request != null ? request.getRequestInfo() : null,
                pausedByUuids,
                tenantId
        );

        for (PausedFacilityItem item : items) {
            if (item == null || !StringUtils.hasText(item.getPausedBy())) {
                continue;
            }
            String uuid = item.getPausedBy().trim();
            String displayName = uuidToDisplayName.get(uuid);
            if (StringUtils.hasText(displayName)) {
                item.setPausedBy(displayName);
            }
        }
    }

    private void publishPauseAuditSafely(
            RequestInfo requestInfo,
            TicketPauseManageRequest.Action action,
            String facilityId,
            String facilityName,
            String boundaryCode,
            Instant pausedUntil,
            String reason,
            String requestedBy,
            boolean isPaused,
            String tenantIdOverride,
            Optional<TicketPauseRepository.TicketPauseRecord> existingPause
    ) {
        try {
            String fallbackFacilityName = existingPause.map(TicketPauseRepository.TicketPauseRecord::getFacilityName).orElse(null);
            String fallbackBoundaryCode = existingPause.map(TicketPauseRepository.TicketPauseRecord::getBoundaryCode).orElse(null);
            String fallbackReason = existingPause.map(TicketPauseRepository.TicketPauseRecord::getReason).orElse(null);
            ticketPauseAuditEventPublisher.publishPauseEvent(
                    requestInfo,
                    action,
                    facilityId,
                    StringUtils.hasText(facilityName) ? facilityName : fallbackFacilityName,
                    StringUtils.hasText(boundaryCode) ? boundaryCode : fallbackBoundaryCode,
                    pausedUntil,
                    StringUtils.hasText(reason) ? reason : fallbackReason,
                    requestedBy,
                    isPaused,
                    tenantIdOverride
            );
        } catch (Exception e) {
            log.error("Failed to publish pause audit event for facilityId={}", facilityId, e);
        }
    }

    private void validateFacilityId(String facilityId) {
        if (!StringUtils.hasText(facilityId)) {
            throw new IllegalArgumentException("facilityId is required");
        }
    }

    private List<String> normalizeBoundaryCodes(List<String> boundaryCodes) {
        if (boundaryCodes == null || boundaryCodes.isEmpty()) {
            return Collections.emptyList();
        }
        List<String> normalized = new ArrayList<>();
        for (String code : boundaryCodes) {
            if (StringUtils.hasText(code)) {
                normalized.add(code.trim());
            }
        }
        return normalized;
    }

    private String normalize(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private String extractRequestedBy(RequestInfo requestInfo) {
        if (requestInfo == null) {
            return "SYSTEM";
        }
        try {
            User user = requestInfo.getUserInfo();
            if (user == null) {
                return "SYSTEM";
            }
            if (StringUtils.hasText(user.getUuid())) {
                return user.getUuid().trim();
            }
            if (StringUtils.hasText(user.getUserName())) {
                return user.getUserName().trim();
            }
            if (StringUtils.hasText(user.getName())) {
                return user.getName().trim();
            }
        } catch (Exception e) {
            log.warn("Failed to extract requestedBy from RequestInfo", e);
        }
        return "SYSTEM";
    }

    private String extractRequestedByForAudit(RequestInfo requestInfo) {
        if (requestInfo == null) {
            return "SYSTEM";
        }
        try {
            User user = requestInfo.getUserInfo();
            if (user == null) {
                return "SYSTEM";
            }
            if (StringUtils.hasText(user.getName())) {
                return user.getName().trim();
            }
            if (StringUtils.hasText(user.getUserName())) {
                return user.getUserName().trim();
            }
            if (StringUtils.hasText(user.getUuid())) {
                return user.getUuid().trim();
            }
        } catch (Exception e) {
            log.warn("Failed to extract audit requestedBy from RequestInfo", e);
        }
        return "SYSTEM";
    }

    private boolean isPauseEnabled() {
        return config.getTicketPauseEnabled() == null || config.getTicketPauseEnabled();
    }
}

