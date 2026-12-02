package org.egov.im.validator;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.im.web.models.ivr.UnregisteredRequest;
import org.egov.im.web.models.ivr.UnregisteredRequestSearchCriteria;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

public class UnregisteredRequestValidatorTest {

    private final UnregisteredRequestValidator validator = new UnregisteredRequestValidator();

    private static RequestInfo ivrRequestInfo() {
        return RequestInfo.builder().userInfo(User.builder().uuid("ivr-system-user").build()).build();
    }

    private static UnregisteredRequest validRequest() {
        return UnregisteredRequest.builder()
                .tenantId("livelihood")
                .callId("0197b1e7-670d-418e-862d-862066f8756a")
                .phoneNumber("917338689003")
                .build();
    }

    @Test
    public void normalizesIndianMobileNumbersToTenDigits() {
        assertEquals("7338689003", UnregisteredRequestValidator.normalizePhone("917338689003"));
        assertEquals("7338689003", UnregisteredRequestValidator.normalizePhone("+91 73386 89003"));
        assertEquals("7338689003", UnregisteredRequestValidator.normalizePhone("07338689003"));
        assertEquals("7338689003", UnregisteredRequestValidator.normalizePhone("7338689003"));
        assertNull(UnregisteredRequestValidator.normalizePhone("12345"));
        assertNull(UnregisteredRequestValidator.normalizePhone(" "));
        assertNull(UnregisteredRequestValidator.normalizePhone(null));
    }

    @Test
    public void acceptsAValidCreate() {
        assertDoesNotThrow(() -> validator.validateCreate(ivrRequestInfo(), validRequest()));
    }

    @Test
    public void rejectsCreateWithoutCallIdTenantOrValidPhone() {
        UnregisteredRequest request = UnregisteredRequest.builder().phoneNumber("123").build();

        CustomException error = assertThrows(CustomException.class,
                () -> validator.validateCreate(ivrRequestInfo(), request));

        assertTrue(error.getErrors().containsKey("INVALID_TENANT_ID"));
        assertTrue(error.getErrors().containsKey("INVALID_CALL_ID"));
        assertTrue(error.getErrors().containsKey("INVALID_PHONE_NUMBER"));
    }

    @Test
    public void rejectsUnknownStatusAndBadEnteredNumber() {
        UnregisteredRequest request = validRequest();
        request.setStatus("DONE");
        request.setEnteredPhoneNumber("99");

        CustomException error = assertThrows(CustomException.class,
                () -> validator.validateCreate(ivrRequestInfo(), request));

        assertTrue(error.getErrors().containsKey("INVALID_STATUS"));
        assertTrue(error.getErrors().containsKey("INVALID_ENTERED_PHONE_NUMBER"));
    }

    @Test
    public void rejectsCreateWithoutRequestingUser() {
        CustomException error = assertThrows(CustomException.class,
                () -> validator.validateCreate(new RequestInfo(), validRequest()));

        assertTrue(error.getErrors().containsKey("INVALID_REQUEST_INFO"));
    }

    @Test
    public void updateDoesNotNeedPhoneButChecksItWhenSent() {
        UnregisteredRequest request = UnregisteredRequest.builder()
                .tenantId("livelihood").callId("call-1").status("completed").build();
        assertDoesNotThrow(() -> validator.validateUpdate(ivrRequestInfo(), request));

        request.setPhoneNumber("abc");
        CustomException error = assertThrows(CustomException.class,
                () -> validator.validateUpdate(ivrRequestInfo(), request));
        assertTrue(error.getErrors().containsKey("INVALID_PHONE_NUMBER"));
    }

    @Test
    public void rejectsSearchWithBadDateRangeOrPaging() {
        UnregisteredRequestSearchCriteria criteria = UnregisteredRequestSearchCriteria.builder()
                .tenantId("livelihood").fromDate(200L).toDate(100L).limit(0).build();

        CustomException error = assertThrows(CustomException.class, () -> validator.validateSearch(criteria));

        assertTrue(error.getErrors().containsKey("INVALID_DATE_RANGE"));
        assertTrue(error.getErrors().containsKey("INVALID_PAGINATION"));
    }
}
