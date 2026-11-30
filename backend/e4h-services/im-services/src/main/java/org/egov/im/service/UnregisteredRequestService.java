package org.egov.im.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.common.contract.request.RequestInfo;
import org.egov.im.config.IMConfiguration;
import org.egov.im.producer.Producer;
import org.egov.im.repository.UnregisteredRequestRepository;
import org.egov.im.validator.UnregisteredRequestValidator;
import org.egov.im.web.models.AuditDetails;
import org.egov.im.web.models.ivr.UnregisteredRequest;
import org.egov.im.web.models.ivr.UnregisteredRequestRequest;
import org.egov.im.web.models.ivr.UnregisteredRequestSearchCriteria;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

import static org.egov.im.validator.UnregisteredRequestValidator.STATUS_PROCESSING;
import static org.egov.im.validator.UnregisteredRequestValidator.normalizePhone;

/**
 * Stores calls to the IVR from numbers that are not registered end users, so the SELCO team can call them back.
 * Writes go through the persister (save/update topics); reads go straight to the table.
 */
@Slf4j
@Service
public class UnregisteredRequestService {

    private final UnregisteredRequestValidator validator;
    private final UnregisteredRequestRepository repository;
    private final Producer producer;
    private final IMConfiguration config;
    private final ObjectMapper mapper;

    public UnregisteredRequestService(UnregisteredRequestValidator validator,
                                      UnregisteredRequestRepository repository,
                                      Producer producer,
                                      IMConfiguration config,
                                      ObjectMapper mapper) {
        this.validator = validator;
        this.repository = repository;
        this.producer = producer;
        this.config = config;
        this.mapper = mapper;
    }

    public UnregisteredRequest create(UnregisteredRequestRequest request) {
        UnregisteredRequest record = request.getUnregisteredRequest();
        validator.validateCreate(request.getRequestInfo(), record);

        if (findByCallId(record.getTenantId(), record.getCallId()) != null) {
            throw new CustomException("DUPLICATE_CALL_ID",
                    "An unregistered request already exists for callId " + record.getCallId());
        }

        record.setId(UUID.randomUUID().toString());
        record.setCallId(record.getCallId().trim());
        record.setPhoneNumber(normalizePhone(record.getPhoneNumber()));
        record.setEnteredPhoneNumber(normalizePhone(record.getEnteredPhoneNumber()));
        record.setStatus(StringUtils.isBlank(record.getStatus())
                ? STATUS_PROCESSING : record.getStatus().trim().toUpperCase());
        record.setPostalResponse(unwrapJsonString(record.getPostalResponse()));

        String userUuid = request.getRequestInfo().getUserInfo().getUuid();
        long now = System.currentTimeMillis();
        record.setAuditDetails(AuditDetails.builder()
                .createdBy(userUuid).createdTime(now)
                .lastModifiedBy(userUuid).lastModifiedTime(now)
                .build());

        producer.push(record.getTenantId(), config.getSaveIvrUnregisteredRequestTopic(), request);
        log.info("Saved IVR unregistered request for callId {}", record.getCallId());
        return record;
    }

    /**
     * Updates the row for request.callId. Only fields sent in the request are changed, so the IVR can
     * send just the transcript and status once transcription finishes.
     */
    public UnregisteredRequest update(UnregisteredRequestRequest request) {
        UnregisteredRequest changes = request.getUnregisteredRequest();
        validator.validateUpdate(request.getRequestInfo(), changes);

        UnregisteredRequest existing = findByCallId(changes.getTenantId(), changes.getCallId());
        if (existing == null) {
            throw new CustomException("UNREGISTERED_REQUEST_NOT_FOUND",
                    "No unregistered request found for callId " + changes.getCallId());
        }

        if (changes.getPhoneNumber() != null) existing.setPhoneNumber(normalizePhone(changes.getPhoneNumber()));
        if (changes.getEnteredPhoneNumber() != null) existing.setEnteredPhoneNumber(normalizePhone(changes.getEnteredPhoneNumber()));
        if (changes.getKnowsSelco() != null) existing.setKnowsSelco(changes.getKnowsSelco());
        if (changes.getLanguage() != null) existing.setLanguage(changes.getLanguage());
        if (changes.getPincode() != null) existing.setPincode(changes.getPincode());
        if (changes.getState() != null) existing.setState(changes.getState());
        if (changes.getDistrict() != null) existing.setDistrict(changes.getDistrict());
        if (changes.getPostalResponse() != null) existing.setPostalResponse(unwrapJsonString(changes.getPostalResponse()));
        if (changes.getRecordingFileStoreId() != null) existing.setRecordingFileStoreId(changes.getRecordingFileStoreId());
        if (changes.getTranscriptOriginal() != null) existing.setTranscriptOriginal(changes.getTranscriptOriginal());
        if (changes.getTranscriptEnglish() != null) existing.setTranscriptEnglish(changes.getTranscriptEnglish());
        if (StringUtils.isNotBlank(changes.getStatus())) existing.setStatus(changes.getStatus().trim().toUpperCase());
        if (changes.getFailureReason() != null) existing.setFailureReason(changes.getFailureReason());

        AuditDetails audit = existing.getAuditDetails() != null ? existing.getAuditDetails() : new AuditDetails();
        audit.setLastModifiedBy(request.getRequestInfo().getUserInfo().getUuid());
        audit.setLastModifiedTime(System.currentTimeMillis());
        existing.setAuditDetails(audit);

        request.setUnregisteredRequest(existing);
        producer.push(existing.getTenantId(), config.getUpdateIvrUnregisteredRequestTopic(), request);
        log.info("Updated IVR unregistered request for callId {}", existing.getCallId());
        return existing;
    }

    public List<UnregisteredRequest> search(RequestInfo requestInfo, UnregisteredRequestSearchCriteria criteria) {
        validator.validateSearch(criteria);
        return repository.search(criteria, phoneFilter(criteria), limit(criteria), offset(criteria));
    }

    public int count(UnregisteredRequestSearchCriteria criteria) {
        return repository.count(criteria, phoneFilter(criteria));
    }

    private UnregisteredRequest findByCallId(String tenantId, String callId) {
        UnregisteredRequestSearchCriteria criteria = UnregisteredRequestSearchCriteria.builder()
                .tenantId(tenantId).callId(callId.trim()).build();
        List<UnregisteredRequest> rows = repository.search(criteria, null, 1, 0);
        return rows.isEmpty() ? null : rows.get(0);
    }

    /**
     * Digits to look for inside the stored 10-digit numbers: a full number with +91 or 0 is cut to its
     * 10 digits, part of a number is used as typed. Null when there are no digits.
     */
    private String phoneFilter(UnregisteredRequestSearchCriteria criteria) {
        if (StringUtils.isBlank(criteria.getPhoneNumber())) {
            return null;
        }
        String normalized = normalizePhone(criteria.getPhoneNumber());
        String digits = normalized != null ? normalized : criteria.getPhoneNumber().replaceAll("\\D", "");
        return digits.isEmpty() ? null : digits;
    }

    private int limit(UnregisteredRequestSearchCriteria criteria) {
        Integer limit = criteria.getLimit() != null ? criteria.getLimit() : config.getDefaultLimit();
        return Math.min(limit, config.getMaxLimit());
    }

    private int offset(UnregisteredRequestSearchCriteria criteria) {
        return criteria.getOffset() != null ? criteria.getOffset() : config.getDefaultOffset();
    }

    /**
     * The IVR may send the postal response already serialised as a JSON string. Store the parsed JSON
     * instead, so the column holds an array/object rather than a string.
     */
    private JsonNode unwrapJsonString(JsonNode node) {
        if (node == null || !node.isTextual()) {
            return node;
        }
        try {
            return mapper.readTree(node.asText());
        } catch (JsonProcessingException e) {
            return node;
        }
    }
}
