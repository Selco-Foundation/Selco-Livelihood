package org.selco.e4h.config;

import jakarta.annotation.PostConstruct;
import lombok.Getter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Binds {@code user.analytics.*}: the weekly user-analytics report over the {@code user-analytics-report} index.
 * <p>
 * The field names point at the indexed {@code Data.*} document. They assume the keyword index template for
 * {@code user-analytics-report*}; without it, append {@code .keyword} to the string fields here.
 */
@Getter
@Component
public class UserAnalyticsProperties {

    @Value("${user.analytics.es.index:user-analytics-report}")
    private String index;

    @Value("${user.analytics.application:LIVELIHOOD}")
    private String application;

    @Value("${user.analytics.field.event-time:Data.event_time}")
    private String eventTimeField;

    @Value("${user.analytics.field.event-type:Data.event_type}")
    private String eventTypeField;

    @Value("${user.analytics.field.application:Data.application}")
    private String applicationField;

    @Value("${user.analytics.field.primary-role:Data.primary_role}")
    private String primaryRoleField;

    @Value("${user.analytics.field.user-uuid:Data.user.uuid}")
    private String userUuidField;

    @Value("${user.analytics.field.entity-id:Data.entity_id}")
    private String entityIdField;

    /** Livelihood incident index, the source of tickets raised by entry channel (incl. RMS and IVR). */
    @Value("${user.analytics.incident.es.index:${es.index.computed.sla.im.services}}")
    private String incidentIndex;

    @Value("${user.analytics.incident.field.business-service:Data.currentProcessInstance.businessService.keyword}")
    private String incidentBusinessServiceField;

    @Value("${user.analytics.incident.field.created-time:Data.incident.auditDetails.createdTime}")
    private String incidentCreatedTimeField;

    @Value("${user.analytics.incident.field.entry-channel:Data.incident.entryChannel.keyword}")
    private String incidentEntryChannelField;

    /** Ordered {@code ROLE_CODE:PERSONA} pairs, first match wins. Must match egov-user and im-services. */
    @Value("${user.analytics.persona.mapping:LIVELIHOOD_POC:PROGRAM_POC,VENDOR_ADMIN:VENDOR,LIVELIHOOD_VENDOR:VENDOR,COMPLAINT_RESOLVER:VENDOR,COMPLAINANT:END_USER}")
    private String personaMappingValue;

    @Value("${user.analytics.report.zone:Asia/Kolkata}")
    private String zone;

    @Value("${user.analytics.hrms.page.size:500}")
    private int hrmsPageSize;

    @Value("${user.analytics.es.composite.page.size:1000}")
    private int compositePageSize;

    @Value("${user.analytics.report.recipient.role:USER_ANALYTICS_REPORT}")
    private String recipientRole;

    @Value("${user.analytics.mail.subject:SETU4Livelihoods platform usage report}")
    private String mailSubject;

    /** role code -> persona, in priority order. */
    private Map<String, String> personaMapping = Collections.emptyMap();

    @PostConstruct
    void init() {
        personaMapping = parsePersonaMapping(personaMappingValue);
    }

    public static Map<String, String> parsePersonaMapping(String mapping) {
        Map<String, String> result = new LinkedHashMap<>();
        if (mapping == null) {
            return result;
        }
        for (String pair : mapping.split(",")) {
            String[] parts = pair.trim().split(":");
            if (parts.length == 2 && !parts[0].isBlank() && !parts[1].isBlank()) {
                result.put(parts[0].trim(), parts[1].trim());
            }
        }
        return Collections.unmodifiableMap(result);
    }
}
