package org.egov.im.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.TextNode;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.im.config.IMConfiguration;
import org.egov.im.producer.Producer;
import org.egov.im.repository.UnregisteredRequestRepository;
import org.egov.im.validator.UnregisteredRequestValidator;
import org.egov.im.web.models.AuditDetails;
import org.egov.im.web.models.ivr.UnregisteredRequest;
import org.egov.im.web.models.ivr.UnregisteredRequestRequest;
import org.egov.im.web.models.ivr.UnregisteredRequestSearchCriteria;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
public class UnregisteredRequestServiceTest {

    private static final String SAVE_TOPIC = "save-im-ivr-unregistered-request";
    private static final String UPDATE_TOPIC = "update-im-ivr-unregistered-request";
    private static final String CALL_ID = "0197b1e7-670d-418e-862d-862066f8756a";

    @Mock
    private UnregisteredRequestRepository repository;
    @Mock
    private Producer producer;
    @Mock
    private IMConfiguration config;

    private UnregisteredRequestService service;

    @BeforeEach
    public void setUp() {
        service = new UnregisteredRequestService(new UnregisteredRequestValidator(), repository, producer,
                config, new ObjectMapper());
    }

    private static UnregisteredRequestRequest wrap(UnregisteredRequest record) {
        RequestInfo requestInfo = RequestInfo.builder().userInfo(User.builder().uuid("ivr-user").build()).build();
        return UnregisteredRequestRequest.builder().requestInfo(requestInfo).unregisteredRequest(record).build();
    }

    @Test
    public void createNormalisesAndEnrichesThenPushesToTheSaveTopic() {
        when(config.getSaveIvrUnregisteredRequestTopic()).thenReturn(SAVE_TOPIC);
        when(repository.search(any(), isNull(), eq(1), eq(0))).thenReturn(Collections.emptyList());
        UnregisteredRequest record = UnregisteredRequest.builder()
                .tenantId("livelihood").callId(CALL_ID).phoneNumber("917338689003")
                .postalResponse(new TextNode("[{\"Status\":\"Success\"}]"))
                .build();

        UnregisteredRequest saved = service.create(wrap(record));

        assertNotNull(saved.getId());
        assertEquals("7338689003", saved.getPhoneNumber());
        assertEquals(UnregisteredRequestValidator.STATUS_PROCESSING, saved.getStatus());
        assertTrue(saved.getPostalResponse().isArray(), "a JSON string is stored as parsed JSON");
        assertEquals("ivr-user", saved.getAuditDetails().getCreatedBy());
        verify(producer).push(eq("livelihood"), eq(SAVE_TOPIC), any(UnregisteredRequestRequest.class));
    }

    @Test
    public void createRejectsACallIdThatIsAlreadyStored() {
        when(repository.search(any(), isNull(), eq(1), eq(0)))
                .thenReturn(List.of(UnregisteredRequest.builder().callId(CALL_ID).build()));
        UnregisteredRequest record = UnregisteredRequest.builder()
                .tenantId("livelihood").callId(CALL_ID).phoneNumber("7338689003").build();

        CustomException error = assertThrows(CustomException.class, () -> service.create(wrap(record)));

        assertEquals("DUPLICATE_CALL_ID", error.getCode());
        verify(producer, never()).push(any(), any(), any());
    }

    @Test
    public void updateChangesOnlyTheFieldsSentAndPushesToTheUpdateTopic() {
        when(config.getUpdateIvrUnregisteredRequestTopic()).thenReturn(UPDATE_TOPIC);
        UnregisteredRequest existing = UnregisteredRequest.builder()
                .id("row-1").tenantId("livelihood").callId(CALL_ID).phoneNumber("7338689003")
                .state("Kerala").district("Kottayam").status("PROCESSING")
                .auditDetails(AuditDetails.builder().createdBy("ivr-user").createdTime(1L).build())
                .build();
        when(repository.search(any(), isNull(), eq(1), eq(0))).thenReturn(List.of(existing));
        UnregisteredRequest changes = UnregisteredRequest.builder()
                .tenantId("livelihood").callId(CALL_ID)
                .transcriptOriginal("Inverter is not working.").status("completed").build();

        UnregisteredRequest updated = service.update(wrap(changes));

        assertEquals("row-1", updated.getId());
        assertEquals("Kerala", updated.getState());
        assertEquals("Inverter is not working.", updated.getTranscriptOriginal());
        assertEquals("COMPLETED", updated.getStatus());
        assertEquals(1L, updated.getAuditDetails().getCreatedTime());
        assertEquals("ivr-user", updated.getAuditDetails().getLastModifiedBy());
        ArgumentCaptor<UnregisteredRequestRequest> pushed = ArgumentCaptor.forClass(UnregisteredRequestRequest.class);
        verify(producer).push(eq("livelihood"), eq(UPDATE_TOPIC), pushed.capture());
        assertEquals("row-1", pushed.getValue().getUnregisteredRequest().getId());
    }

    @Test
    public void updateFailsWhenTheCallIsUnknown() {
        when(repository.search(any(), isNull(), eq(1), eq(0))).thenReturn(Collections.emptyList());
        UnregisteredRequest changes = UnregisteredRequest.builder()
                .tenantId("livelihood").callId("missing").status("FAILED").build();

        CustomException error = assertThrows(CustomException.class, () -> service.update(wrap(changes)));

        assertEquals("UNREGISTERED_REQUEST_NOT_FOUND", error.getCode());
    }

    @Test
    public void searchNormalisesThePhoneFilterAndCapsTheLimit() {
        when(config.getMaxLimit()).thenReturn(200);
        when(config.getDefaultOffset()).thenReturn(0);
        when(repository.search(any(), any(), anyInt(), anyInt())).thenReturn(Collections.emptyList());
        UnregisteredRequestSearchCriteria criteria = UnregisteredRequestSearchCriteria.builder()
                .tenantId("livelihood").phoneNumber("+91 73386 89003").limit(500).build();

        service.search(new RequestInfo(), criteria);

        verify(repository).search(criteria, "7338689003", 200, 0);
    }

    @Test
    public void searchUsesPartOfANumberAsTyped() {
        when(config.getDefaultLimit()).thenReturn(100);
        when(config.getMaxLimit()).thenReturn(200);
        when(config.getDefaultOffset()).thenReturn(0);
        when(repository.search(any(), any(), anyInt(), anyInt())).thenReturn(Collections.emptyList());
        UnregisteredRequestSearchCriteria criteria = UnregisteredRequestSearchCriteria.builder()
                .tenantId("livelihood").phoneNumber("733 86").build();

        service.search(new RequestInfo(), criteria);

        verify(repository).search(criteria, "73386", 100, 0);
    }

    @Test
    public void searchIgnoresAPhoneFilterWithNoDigits() {
        when(config.getDefaultLimit()).thenReturn(100);
        when(config.getMaxLimit()).thenReturn(200);
        when(config.getDefaultOffset()).thenReturn(0);
        when(repository.search(any(), any(), anyInt(), anyInt())).thenReturn(Collections.emptyList());
        UnregisteredRequestSearchCriteria criteria = UnregisteredRequestSearchCriteria.builder()
                .tenantId("livelihood").phoneNumber("abc").build();

        service.search(new RequestInfo(), criteria);

        verify(repository).search(criteria, null, 100, 0);
    }
}
