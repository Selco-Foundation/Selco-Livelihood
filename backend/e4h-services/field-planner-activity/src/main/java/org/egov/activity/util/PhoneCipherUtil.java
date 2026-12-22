package org.egov.activity.util;

import com.fasterxml.jackson.core.type.TypeReference;
import lombok.extern.slf4j.Slf4j;
import org.egov.activity.service.ServiceRequestRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/**
 * Phone search on facility.facility_poc_phone, which holds the phone encrypted by egov-enc-service.
 * That encryption is deterministic, so a typed phone is encrypted once and compared with "=".
 * Same rules and request as amc-scheduler-service (VisitReadFields.normalisePhone, EncryptionDecryptionUtil.encryptPhone)
 * and the facility registry search, so every service treats a typed phone the same way.
 */
@Component
@Slf4j
public class PhoneCipherUtil {

    private final ServiceRequestRepository serviceRequestRepository;
    private final String encryptUrl;
    private final String phoneTenant;

    public PhoneCipherUtil(ServiceRequestRepository serviceRequestRepository,
                           @Value("${egov.enc.host}") String encHost,
                           @Value("${egov.enc.encrypt.endpoint}") String encryptEndpoint,
                           @Value("${egov.enc.facility.phone.tenant}") String phoneTenant) {
        this.serviceRequestRepository = serviceRequestRepository;
        this.encryptUrl = encHost + encryptEndpoint;
        this.phoneTenant = phoneTenant;
    }

    /** The 10-digit mobile in {@code text} (spaces, '-', '()', +91, 91 or 0 prefix allowed), or null if it isn't one. */
    public static String normalise(String text) {
        if (text == null) {
            return null;
        }
        String digits = text.replaceAll("[\\s\\-()]", "");
        if (digits.startsWith("+91")) {
            digits = digits.substring(3);
        } else if (digits.startsWith("91") && digits.length() == 12) {
            digits = digits.substring(2);
        } else if (digits.startsWith("0") && digits.length() == 11) {
            digits = digits.substring(1);
        }
        return digits.matches("[6-9]\\d{9}") ? digits : null;
    }

    /** The stored form of {@code text} when it is a phone; null when it isn't one or encryption fails (never logs the number). */
    public String cipherOf(String text) {
        String phone = normalise(text);
        if (phone == null) {
            return null;
        }
        Map<String, Object> body = Map.of("encryptionRequests", List.of(Map.of(
                "tenantId", phoneTenant,
                "type", "Normal",
                "value", Map.of("userObject", Map.of("mobileNumber", phone)))));
        try {
            List<Map<String, Map<String, Object>>> response =
                    serviceRequestRepository.fetchResult(new StringBuilder(encryptUrl), body, new TypeReference<>() {});
            Object cipher = response == null || response.isEmpty() || response.get(0).get("userObject") == null
                    ? null : response.get(0).get("userObject").get("mobileNumber");
            return cipher == null ? null : cipher.toString();
        } catch (RuntimeException e) {
            log.warn("Phone search skipped: encryption failed ({})", e.getClass().getSimpleName());
            return null;
        }
    }
}
