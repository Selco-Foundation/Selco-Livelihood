package org.selco.e4h.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.selco.e4h.config.ConsumerConfiguration;
import org.selco.e4h.config.LivelihoodSummaryProperties;
import org.selco.e4h.config.UserAnalyticsProperties;
import org.selco.e4h.util.CommonUtility;
import org.selco.e4h.util.StorageUtil;
import org.selco.e4h.web.models.ProcessingContext;
import org.selco.e4h.web.models.User;
import org.selco.e4h.web.models.analytics.RoleActivity;
import org.selco.e4h.web.models.analytics.UserAnalyticsReport;
import org.selco.e4h.web.models.storage.StorageResponse;
import org.springframework.core.io.ClassPathResource;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import static org.selco.e4h.util.UserAnalyticsConstants.REPORT_MAIL_TEMPLATE_PATH;
import static org.selco.e4h.util.UserAnalyticsConstants.XLSX_CONTENT_TYPE;

/**
 * Mails the weekly user-analytics workbook, attached, to every active HRMS holder of the report recipient role.
 * <p>
 * egov-notification-mail attaches files by downloading them from filestore, so the workbook is uploaded first
 * and referenced by {@code fileStoreId}. The upload tenant and the mail tenant must match or the download 404s.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class UserAnalyticsMailService {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

    private final UserService userService;
    private final CommonUtility commonUtility;
    private final StorageUtil storageUtil;
    private final ConsumerConfiguration consumerConfiguration;
    private final LivelihoodSummaryProperties livelihoodProperties;
    private final UserAnalyticsProperties properties;
    private final KafkaTemplate<String, Object> kafkaTemplate;

    /**
     * Never throws: a generated report must still reach the caller when HRMS, filestore or Kafka is down.
     *
     * @return the number of mails published
     */
    public int sendReport(RequestInfo requestInfo, UserAnalyticsReport report, byte[] workbook, String fileName) {
        try {
            List<User> recipients = resolveRecipients(requestInfo);
            if (recipients.isEmpty()) {
                log.warn("User analytics: no {} user with an email address found, report not mailed", properties.getRecipientRole());
                return 0;
            }
            String fileStoreId = uploadWorkbook(requestInfo, workbook, fileName);
            if (fileStoreId == null) {
                log.error("User analytics: workbook upload failed, report not mailed to {} recipients", recipients.size());
                return 0;
            }

            String subject = properties.getMailSubject() + " — " + format(report.getWeekStartDate())
                    + " to " + format(report.getWeekEndDate());
            String template = loadTemplate();
            int sent = 0;
            for (User recipient : recipients) {
                try {
                    publish(recipient.getEmailId(), subject, buildBody(template, report, recipient.getName()), fileStoreId, fileName);
                    sent++;
                } catch (Exception e) {
                    log.error("User analytics: failed to publish report mail for {}", recipient.getEmailId(), e);
                }
            }
            log.info("User analytics: published report mail to {}/{} recipients (fileStoreId {})", sent, recipients.size(), fileStoreId);
            return sent;
        } catch (Exception e) {
            log.error("User analytics: error mailing the weekly report", e);
            return 0;
        }
    }

    /** One entry per email address: HRMS can return the same person more than once. */
    private List<User> resolveRecipients(RequestInfo requestInfo) {
        List<User> users = userService.searchActiveEmployeesByRoles(requestInfo, List.of(properties.getRecipientRole()),
                properties.getHrmsPageSize());
        Map<String, User> byEmail = new LinkedHashMap<>();
        for (User user : users) {
            String email = user.getEmailId();
            if (email == null || email.isBlank()) {
                log.warn("User analytics: {} user {} has no email address, skipping", properties.getRecipientRole(), user.getUserName());
                continue;
            }
            byEmail.putIfAbsent(email.trim(), user);
        }
        return new ArrayList<>(byEmail.values());
    }

    private String uploadWorkbook(RequestInfo requestInfo, byte[] workbook, String fileName) {
        try {
            ProcessingContext context = ProcessingContext.builder()
                    .tenantId(livelihoodProperties.getLivelihoodTenantId())
                    .module("UserAnalytics")
                    .tag("user-analytics-report")
                    .requestInfo(requestInfo != null ? commonUtility.convertRequestInfoToJson(requestInfo) : null)
                    .build();
            StorageResponse response = storageUtil.uploadToFileStorage(List.of(workbookFile(workbook, fileName)), context);
            if (response == null || response.getFiles() == null || response.getFiles().isEmpty()) {
                return null;
            }
            return response.getFiles().get(0).getFileStoreId();
        } catch (Exception e) {
            log.error("User analytics: error uploading {} to filestore", fileName, e);
            return null;
        }
    }

    private String buildBody(String template, UserAnalyticsReport report, String recipientName) {
        RoleActivity current = report.getCurrent().getPlatform();
        Map<String, String> variables = new HashMap<>();
        variables.put("NAME", commonUtility.escapeHtml(recipientName != null ? recipientName : ""));
        variables.put("WEEK_START_DATE", format(report.getWeekStartDate()));
        variables.put("WEEK_END_DATE", format(report.getWeekEndDate()));
        variables.put("LOGINS", String.valueOf(current.getLogins()));
        variables.put("FAILED_LOGINS", String.valueOf(current.getFailedLogins()));
        variables.put("UNIQUE_LOGGED_IN", String.valueOf(current.getUniqueLoggedIn()));
        variables.put("ACTIVE_USERS", String.valueOf(current.getActiveUsers()));
        variables.put("TICKETS_RAISED", String.valueOf(current.getTicketsRaised()));
        variables.put("NEVER_LOGGED_IN", String.valueOf(report.registeredTotal().getNeverLoggedIn()));
        variables.put("PARTIAL_WEEK_NOTE", report.isPartialWeek()
                ? "<p>This week is still in progress, so the figures cover it only up to the time the report was generated.</p>" : "");

        String body = template;
        for (Map.Entry<String, String> entry : variables.entrySet()) {
            body = body.replace("${" + entry.getKey() + "}", entry.getValue());
        }
        return body;
    }

    private String loadTemplate() {
        try (InputStream in = new ClassPathResource(REPORT_MAIL_TEMPLATE_PATH).getInputStream()) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            log.error("User analytics: failed to load mail template {}, using plain body", REPORT_MAIL_TEMPLATE_PATH, e);
            return "<html><body><p>Dear ${NAME},</p><p>Please find attached the SETU4Livelihoods platform usage report for "
                    + "${WEEK_START_DATE} to ${WEEK_END_DATE}.</p>${PARTIAL_WEEK_NOTE}</body></html>";
        }
    }

    /**
     * egov-notification-mail contract: {@code fileStoreId} maps filestore id -> attachment name, and
     * {@code tenantId} must be set when attachments are present.
     */
    private void publish(String emailId, String subject, String body, String fileStoreId, String fileName) {
        Map<String, Object> email = new HashMap<>();
        email.put("emailTo", Set.of(emailId.trim()));
        email.put("subject", subject);
        email.put("body", body);
        email.put("isHTML", true);
        email.put("tenantId", livelihoodProperties.getLivelihoodTenantId());
        email.put("fileStoreId", Map.of(fileStoreId, fileName));

        Map<String, Object> emailRequest = new HashMap<>();
        emailRequest.put("requestInfo", new HashMap<>());
        emailRequest.put("email", email);
        kafkaTemplate.send(consumerConfiguration.getNotificationEmailTopic(), emailRequest);
    }

    private static String format(LocalDate date) {
        return date != null ? date.format(DATE_FORMAT) : "";
    }

    private static MultipartFile workbookFile(byte[] workbook, String fileName) {
        return new MultipartFile() {
            @Override
            public String getName() {
                return "file";
            }

            @Override
            public String getOriginalFilename() {
                return fileName;
            }

            @Override
            public String getContentType() {
                return XLSX_CONTENT_TYPE;
            }

            @Override
            public boolean isEmpty() {
                return workbook.length == 0;
            }

            @Override
            public long getSize() {
                return workbook.length;
            }

            @Override
            public byte[] getBytes() {
                return workbook;
            }

            @Override
            public InputStream getInputStream() {
                return new ByteArrayInputStream(workbook);
            }

            @Override
            public void transferTo(java.io.File dest) throws IOException {
                Files.write(dest.toPath(), workbook);
            }
        };
    }
}
