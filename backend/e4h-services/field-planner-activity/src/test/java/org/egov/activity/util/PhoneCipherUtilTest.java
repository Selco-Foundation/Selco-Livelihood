package org.egov.activity.util;

import com.fasterxml.jackson.core.type.TypeReference;
import org.egov.activity.service.ServiceRequestRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class PhoneCipherUtilTest {

    private final ServiceRequestRepository repo = mock(ServiceRequestRepository.class);
    private final PhoneCipherUtil util = new PhoneCipherUtil(repo, "http://enc:8080", "/egov-enc-service/crypto/v1/_encrypt", "livelihood");

    @Test
    void normaliseAcceptsTheUsualWaysOfTypingAMobile() {
        assertEquals("9845012345", PhoneCipherUtil.normalise("9845012345"));
        assertEquals("9845012345", PhoneCipherUtil.normalise("98450 12345"));
        assertEquals("9845012345", PhoneCipherUtil.normalise("+91 98450-12345"));
        assertEquals("9845012345", PhoneCipherUtil.normalise("919845012345"));
        assertEquals("9845012345", PhoneCipherUtil.normalise("09845012345"));
        assertEquals("6845012345", PhoneCipherUtil.normalise("(684) 501 2345"));
    }

    @Test
    void normaliseRejectsWhatIsNotAMobile() {
        assertNull(PhoneCipherUtil.normalise(null));
        assertNull(PhoneCipherUtil.normalise("12345"));
        assertNull(PhoneCipherUtil.normalise("5845012345"));
        assertNull(PhoneCipherUtil.normalise("98450123456"));
        assertNull(PhoneCipherUtil.normalise("Halakurki"));
        assertNull(PhoneCipherUtil.normalise("ED/2026/0054"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void cipherOfSendsTheNormalisedPhoneAndReadsTheCipher() {
        when(repo.fetchResult(any(StringBuilder.class), any(), any(TypeReference.class)))
                .thenReturn(List.of(Map.of("userObject", Map.of("mobileNumber", "691872|abc"))));

        assertEquals("691872|abc", util.cipherOf("+91 98450 12345"));

        ArgumentCaptor<StringBuilder> url = ArgumentCaptor.forClass(StringBuilder.class);
        ArgumentCaptor<Object> body = ArgumentCaptor.forClass(Object.class);
        verify(repo).fetchResult(url.capture(), body.capture(), any(TypeReference.class));
        assertEquals("http://enc:8080/egov-enc-service/crypto/v1/_encrypt", url.getValue().toString());
        assertEquals(Map.of("encryptionRequests", List.of(Map.of("tenantId", "livelihood", "type", "Normal",
                "value", Map.of("userObject", Map.of("mobileNumber", "9845012345"))))), body.getValue());
    }

    @Test
    void cipherOfDoesNotCallEncForText() {
        assertNull(util.cipherOf("Halakurki"));
        assertNull(util.cipherOf(null));
        verifyNoInteractions(repo);
    }

    @Test
    @SuppressWarnings("unchecked")
    void cipherOfIsNullWhenEncFailsOrAnswersNothing() {
        when(repo.fetchResult(any(StringBuilder.class), any(), any(TypeReference.class))).thenThrow(new RuntimeException("enc down"));
        assertNull(util.cipherOf("9845012345"));

        ServiceRequestRepository empty = mock(ServiceRequestRepository.class);
        when(empty.fetchResult(any(StringBuilder.class), any(), any(TypeReference.class))).thenReturn(List.of());
        assertNull(new PhoneCipherUtil(empty, "h", "/e", "livelihood").cipherOf("9845012345"));
    }
}
