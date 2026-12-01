package org.egov.im.validator;

import org.apache.commons.lang3.StringUtils;
import org.egov.common.contract.request.RequestInfo;
import org.egov.im.web.models.ivr.UnregisteredRequest;
import org.egov.im.web.models.ivr.UnregisteredRequestSearchCriteria;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;

@Component
public class UnregisteredRequestValidator {

    public static final String STATUS_PROCESSING = "PROCESSING";
    public static final String STATUS_COMPLETED = "COMPLETED";
    public static final String STATUS_FAILED = "FAILED";
    public static final Set<String> STATUSES = Set.of(STATUS_PROCESSING, STATUS_COMPLETED, STATUS_FAILED);

    /**
     * Indian mobile number as 10 digits: drops spaces and symbols, then a leading 91 or 0.
     * Returns null when what is left is not 10 digits.
     */
    public static String normalizePhone(String phone) {
        if (StringUtils.isBlank(phone)) {
            return null;
        }
        String digits = phone.replaceAll("\\D", "");
        if (digits.length() == 12 && digits.startsWith("91")) {
            digits = digits.substring(2);
        } else if (digits.length() == 11 && digits.startsWith("0")) {
            digits = digits.substring(1);
        }
        return digits.length() == 10 ? digits : null;
    }

    public void validateCreate(RequestInfo requestInfo, UnregisteredRequest request) {
        Map<String, String> errors = new HashMap<>();
        validateRequester(requestInfo, errors);
        if (StringUtils.isBlank(request.getTenantId())) {
            errors.put("INVALID_TENANT_ID", "tenantId is required");
        }
        if (StringUtils.isBlank(request.getCallId())) {
            errors.put("INVALID_CALL_ID", "callId is required");
        }
        if (normalizePhone(request.getPhoneNumber()) == null) {
            errors.put("INVALID_PHONE_NUMBER", "phoneNumber must be a 10-digit Indian mobile number");
        }
        validateCommonFields(request, errors);
        throwIfAny(errors);
    }

    public void validateUpdate(RequestInfo requestInfo, UnregisteredRequest request) {
        Map<String, String> errors = new HashMap<>();
        validateRequester(requestInfo, errors);
        if (StringUtils.isBlank(request.getTenantId())) {
            errors.put("INVALID_TENANT_ID", "tenantId is required");
        }
        if (StringUtils.isBlank(request.getCallId())) {
            errors.put("INVALID_CALL_ID", "callId is required");
        }
        if (request.getPhoneNumber() != null && normalizePhone(request.getPhoneNumber()) == null) {
            errors.put("INVALID_PHONE_NUMBER", "phoneNumber must be a 10-digit Indian mobile number");
        }
        validateCommonFields(request, errors);
        throwIfAny(errors);
    }

    public void validateSearch(UnregisteredRequestSearchCriteria criteria) {
        Map<String, String> errors = new HashMap<>();
        if (StringUtils.isBlank(criteria.getTenantId())) {
            errors.put("INVALID_TENANT_ID", "tenantId is required");
        }
        if (StringUtils.isNotBlank(criteria.getStatus())
                && !STATUSES.contains(criteria.getStatus().trim().toUpperCase())) {
            errors.put("INVALID_STATUS", "status must be one of " + STATUSES);
        }
        if (criteria.getFromDate() != null && criteria.getToDate() != null
                && criteria.getFromDate() > criteria.getToDate()) {
            errors.put("INVALID_DATE_RANGE", "fromDate must not be after toDate");
        }
        if ((criteria.getLimit() != null && criteria.getLimit() < 1)
                || (criteria.getOffset() != null && criteria.getOffset() < 0)) {
            errors.put("INVALID_PAGINATION", "limit must be at least 1 and offset at least 0");
        }
        throwIfAny(errors);
    }

    private void validateRequester(RequestInfo requestInfo, Map<String, String> errors) {
        if (requestInfo == null || requestInfo.getUserInfo() == null
                || StringUtils.isBlank(requestInfo.getUserInfo().getUuid())) {
            errors.put("INVALID_REQUEST_INFO", "RequestInfo.userInfo with uuid is required");
        }
    }

    private void validateCommonFields(UnregisteredRequest request, Map<String, String> errors) {
        if (StringUtils.isNotBlank(request.getEnteredPhoneNumber())
                && normalizePhone(request.getEnteredPhoneNumber()) == null) {
            errors.put("INVALID_ENTERED_PHONE_NUMBER", "enteredPhoneNumber must be a 10-digit Indian mobile number");
        }
        if (StringUtils.isNotBlank(request.getStatus())
                && !STATUSES.contains(request.getStatus().trim().toUpperCase())) {
            errors.put("INVALID_STATUS", "status must be one of " + STATUSES);
        }
    }

    private void throwIfAny(Map<String, String> errors) {
        if (!errors.isEmpty()) {
            throw new CustomException(errors);
        }
    }
}
