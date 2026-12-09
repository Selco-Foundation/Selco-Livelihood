package org.egov.rms.config;

import lombok.*;
import org.egov.tracer.config.TracerConfiguration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Import;
import org.springframework.stereotype.Component;

@Component
@Data
@Import({TracerConfiguration.class})
@NoArgsConstructor
@AllArgsConstructor
@Setter
@Getter
public class RMSConfiguration {

    // RMS API Configuration
    @Value("${rms.api.base.url}")
    private String rmsApiBaseUrl;

    @Value("${rms.api.access.token}")
    private String rmsApiAccessToken;

    @Value("${rms.api.center.details.endpoint}")
    private String centerDetailsEndpoint;

    @Value("${rms.api.center.datas.endpoint}")
    private String centerDatasEndpoint;

    @Value("${rms.api.center.mappings.endpoint}")
    private String centerMappingsEndpoint;

    @Value("${rms.api.dashboard.table.data.endpoint}")
    private String dashboardTableDataEndpoint;

    @Value("${rms.api.retry.max.attempts:3}")
    private Integer retryMaxAttempts;

    @Value("${rms.api.retry.backoff.delay:1000}")
    private Long retryBackoffDelay;

    // IM Service Configuration
    @Value("${im.service.base.url}")
    private String imServiceBaseUrl;

    @Value("${im.service.search.endpoint:/im-services/v2/request/_search}")
    private String imServiceSearchEndpoint;

    @Value("${im.service.create.endpoint}")
    private String imServiceCreateEndpoint;

    // Livelihood RMS rules: Panel / Low Generation when solar is below this share of solar + grid
    @Value("${rms.rule.solar.threshold.percent:10}")
    private Integer solarThresholdPercent;

    // Facility Service Configuration
    @Value("${facility.service.base.url}")
    private String facilityServiceBaseUrl;

    @Value("${facility.service.search.endpoint}")
    private String facilityServiceSearchEndpoint;

    @Value("${facility.service.bulk.search.endpoint:/facility-service/v2/facility/_bulk-search}")
    private String facilityServiceBulkSearchEndpoint;

    // MDMS Configuration
    @Value("${egov.mdms.host}")
    private String mdmsHost;

    @Value("${egov.mdms.search.endpoint}")
    private String mdmsSearchEndpoint;

    // User Service Configuration
    @Value("${egov.user.host}")
    private String userHost;

    @Value("${egov.user.search.path}")
    private String userSearchEndpoint;

    // Default Tenant
    @Value("${rms.default.tenant.id:in}")
    private String defaultTenantId;

    // Device mapping: re-check mappings not validated for this many days
    @Value("${rms.mapping.validation.days:7}")
    private Integer mappingValidationDays;

    // Ticket Pause Configuration
    @Value("${rms.ticket.pause.enabled:true}")
    private Boolean ticketPauseEnabled;

    @Value("${rms.kafka.ticket.pause.topic.indexer:save-rms-ticket-pause-indexer}")
    private String ticketPauseAuditTopicIndexer;

    // Livelihood test flow: tickets from a fixed file of end users and alerts, no RMS vendor API calls
    @Value("${rms.livelihood.test.flow.enabled:false}")
    private Boolean livelihoodTestFlowEnabled;

    @Value("${rms.livelihood.test.flow.file:classpath:livelihood-rms-test-alerts.json}")
    private String livelihoodTestFlowFile;

    /** Inverter / Shutdown: days without a signal from the device before a ticket (PRD: 3). */
    @Value("${rms.livelihood.rule.inverter.no.signal.days:3}")
    private Integer livelihoodInverterNoSignalDays;

    /** Time zone of the Elmeasure daily readings, for "the last 7 complete days". */
    @Value("${rms.livelihood.zone:Asia/Kolkata}")
    private String livelihoodZone;

    /** SPL-02 duplicate check (open RMS ticket per end user, one per run); on unless RMS_LIVELIHOOD_DEDUP_ENABLED=false. */
    @Value("${rms.livelihood.dedup.enabled:true}")
    private Boolean livelihoodDedupEnabled;

    @Value("${rms.livelihood.tenant.id:livelihood}")
    private String livelihoodTenantId;

    /** ServiceDefs serviceCode of the livelihood "Solar System" issue type. */
    @Value("${rms.livelihood.issue.type.code:SolarNotWorking}")
    private String livelihoodIssueTypeCode;

    /** User name of the SYSTEM_USER account on the livelihood tenant that raises RMS tickets (searched in egov-user). */
    @Value("${rms.livelihood.system.user.username:rms_user}")
    private String livelihoodSystemUserName;

    @Value("${rms.livelihood.system.user.auth.token:}")
    private String livelihoodSystemUserAuthToken;

    // HRMS: a Program PoC's state jurisdictions, for RMS pause access
    @Value("${egov.hrms.host:http://localhost:8090}")
    private String hrmsHost;

    @Value("${egov.hrms.search.endpoint:/egov-hrms/employees/_search}")
    private String hrmsSearchEndpoint;

    @Value("${egov.asset.host:http://localhost:8087}")
    private String assetRegistryHost;

    @Value("${egov.asset.search.path:/asset-registry/v1/asset/_search}")
    private String assetRegistrySearchPath;
}

