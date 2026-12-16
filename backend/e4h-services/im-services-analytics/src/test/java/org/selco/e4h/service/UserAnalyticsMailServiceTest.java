package org.selco.e4h.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.selco.e4h.config.ConsumerConfiguration;
import org.selco.e4h.config.LivelihoodSummaryProperties;
import org.selco.e4h.config.UserAnalyticsProperties;
import org.selco.e4h.util.CommonUtility;
import org.selco.e4h.util.StorageUtil;
import org.selco.e4h.web.models.ProcessingContext;
import org.selco.e4h.web.models.User;
import org.selco.e4h.web.models.analytics.PeriodActivity;
import org.selco.e4h.web.models.analytics.UserAnalyticsReport;
import org.selco.e4h.web.models.storage.File;
import org.selco.e4h.web.models.storage.StorageResponse;
import org.springframework.kafka.core.KafkaTemplate;

import java.io.IOException;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class UserAnalyticsMailServiceTest {

    private static final String TOPIC = "egov.core.notification.email";

    @Mock
    private UserService userService;
    @Mock
    private CommonUtility commonUtility;
    @Mock
    private StorageUtil storageUtil;
    @Mock
    private ConsumerConfiguration consumerConfiguration;
    @Mock
    private LivelihoodSummaryProperties livelihoodProperties;
    @Mock
    private UserAnalyticsProperties properties;
    @Mock
    private KafkaTemplate<String, Object> kafkaTemplate;

    @InjectMocks
    private UserAnalyticsMailService service;

    @BeforeEach
    void setUp() throws IOException {
        when(properties.getRecipientRole()).thenReturn("USER_ANALYTICS_REPORT");
        when(properties.getHrmsPageSize()).thenReturn(500);
        when(properties.getMailSubject()).thenReturn("Usage report");
        when(livelihoodProperties.getLivelihoodTenantId()).thenReturn("livelihood");
        when(consumerConfiguration.getNotificationEmailTopic()).thenReturn(TOPIC);
        when(commonUtility.escapeHtml(anyString())).thenAnswer(inv -> inv.getArgument(0));
        StorageResponse response = StorageResponse.builder()
                .files(List.of(File.builder().fileStoreId("fs-1").build()))
                .build();
        when(storageUtil.uploadToFileStorage(any(), any())).thenReturn(response);
    }

    @Test
    @DisplayName("should mail each distinct recipient with the workbook attached on the livelihood tenant")
    @SuppressWarnings("unchecked")
    void shouldMailRecipients() throws IOException {
        when(userService.searchActiveEmployeesByRoles(any(), eq(List.of("USER_ANALYTICS_REPORT")), anyInt())).thenReturn(List.of(
                recipient("Asha", "asha@example.org"),
                recipient("Asha again", "asha@example.org"),
                recipient("No email", null)));

        int sent = service.sendReport(null, report(), new byte[]{1, 2, 3}, "report.xlsx");

        assertEquals(1, sent);
        ArgumentCaptor<ProcessingContext> context = ArgumentCaptor.forClass(ProcessingContext.class);
        verify(storageUtil).uploadToFileStorage(any(), context.capture());
        assertEquals("livelihood", context.getValue().getTenantId());

        ArgumentCaptor<Object> payload = ArgumentCaptor.forClass(Object.class);
        verify(kafkaTemplate, times(1)).send(eq(TOPIC), payload.capture());
        Map<String, Object> email = (Map<String, Object>) ((Map<String, Object>) payload.getValue()).get("email");
        assertEquals("livelihood", email.get("tenantId"));
        assertEquals(Map.of("fs-1", "report.xlsx"), email.get("fileStoreId"));
        assertTrue(((String) email.get("subject")).contains("07 Dec 2026 to 13 Dec 2026"));
        assertTrue(((String) email.get("body")).contains("Asha"));
        assertTrue(((String) email.get("body")).contains("Total tickets raised</td><td style=\"border: 1px solid #ddd; padding: 6px; text-align: right;\">7<"));
    }

    @Test
    @DisplayName("should not mail when the upload fails and never throw")
    void shouldSkipWhenUploadFails() throws IOException {
        when(userService.searchActiveEmployeesByRoles(any(), any(), anyInt())).thenReturn(List.of(recipient("Asha", "asha@example.org")));
        when(storageUtil.uploadToFileStorage(any(), any())).thenThrow(new IOException("filestore down"));

        assertEquals(0, service.sendReport(null, report(), new byte[]{1}, "report.xlsx"));
        verify(kafkaTemplate, never()).send(anyString(), any());
    }

    @Test
    @DisplayName("should swallow HRMS errors")
    void shouldSwallowHrmsErrors() {
        when(userService.searchActiveEmployeesByRoles(any(), any(), anyInt())).thenThrow(new RuntimeException("hrms down"));

        assertEquals(0, service.sendReport(null, report(), new byte[]{1}, "report.xlsx"));
    }

    private static User recipient(String name, String email) {
        User user = new User();
        user.setName(name);
        user.setEmailId(email);
        return user;
    }

    private static UserAnalyticsReport report() {
        LocalDate monday = LocalDate.of(2026, 12, 7);
        return UserAnalyticsReport.builder()
                .weekStartDate(monday)
                .weekEndDate(monday.plusDays(6))
                .current(new PeriodActivity())
                .previous(new PeriodActivity())
                .ticketsBySource(new LinkedHashMap<>(Map.of("DIRECT", 4L, "RMS", 3L)))
                .build();
    }
}
