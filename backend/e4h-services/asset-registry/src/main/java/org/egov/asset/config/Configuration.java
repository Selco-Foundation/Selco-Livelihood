package org.egov.asset.config;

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
public class Configuration {


    // User Config
    @Value("${egov.user.host}")
    private String userHost;

    @Value("${egov.user.context.path}")
    private String userContextPath;

    @Value("${egov.user.create.path}")
    private String userCreateEndpoint;

    @Value("${egov.user.search.path}")
    private String userSearchEndpoint;

    @Value("${egov.user.update.path}")
    private String userUpdateEndpoint;


    //Idgen Config
    @Value("${egov.idgen.host}")
    private String idGenHost;

    @Value("${egov.idgen.path}")
    private String idGenPath;


    //Workflow Config
    @Value("${egov.workflow.host}")
    private String wfHost;

    @Value("${egov.workflow.transition.path}")
    private String wfTransitionPath;

    @Value("${egov.workflow.businessservice.search.path}")
    private String wfBusinessServiceSearchPath;

    @Value("${egov.workflow.processinstance.search.path}")
    private String wfProcessInstanceSearchPath;

    //Facility config
    @Value("${egov.facility.host}")
    private String facilityHost;

    @Value("${egov.facility.search.path}")
    private String facilitySearchPath;

    @Value("${egov.facility.bulk.search.with.boundary.path:/facility-service/v2/facility/_bulk-search-with-boundary}")
    private String facilityBulkSearchWithBoundaryPath;

    @Value("${egov.vendor.host}")
    private String vendorHost;

    @Value("${egov.vendor.org.search.path}")
    private String vendorOrgSearchPath;

    @Value("${egov.vendor.org.user.search.path}")
    private String vendorOrgUserSearchPath;

    //Activity Facility config
    @Value("${egov.activity.facility.host}")
    private String activityFacilityHost;

    @Value("${egov.activity.facility.search.path}")
    private String activityFacilitySearchPath;

    //MDMS
    @Value("${egov.mdms.host}")
    private String mdmsHost;

    @Value("${egov.mdms.search.endpoint}")
    private String mdmsSearchEndPoint;


    //HRMS
    @Value("${egov.hrms.host}")
    private String hrmsHost;

    @Value("${egov.hrms.search.endpoint}")
    private String hrmsEndPoint;

    @Value("${egov.hrms.update.endpoint:/egov-hrms/employees/_update}")
    private String hrmsUpdateEndPoint;

    @Value("${egov.boundary.hierarchy.type:SELCO}")
    private String boundaryHierarchyType;


    //URLShortening
    @Value("${egov.url.shortner.host}")
    private String urlShortnerHost;

    @Value("${egov.url.shortner.endpoint}")
    private String urlShortnerEndpoint;


    //SMSNotification
    @Value("${egov.sms.notification.topic}")
    private String smsNotificationTopic;

    //Kafka topics
    @Value("${asset.create.topic}")
    private String createAssetTopic;

    @Value("${asset.update.topic}")
    private String updateAssetTopic;

    //Localization
    @Value("${egov.localization.host}")
    private String localizationHost;

    @Value("${egov.localization.context.path}")
    private String localizationContextPath;

    @Value("${egov.localization.upsert.path}")
    private String localizationUpsertPath;

    @Value("${egov.localization.tenant.id:livelihood}")
    private String localizationTenantId;

    @Value("${egov.localization.search.endpoint:/_search}")
    private String localizationSearchPath;

    @Value("${egov.organisation.host}")
    private String organisationHost;

    @Value("${egov.organisation.search.path:/vendor/organisation/v1/_search}")
    private String organisationSearchPath;

    @Value("${egov.organisation.user.search.path:/vendor/organisation/v1/user/_search}")
    private String organisationUserSearchPath;

    //Asset index (Elasticsearch via egov-indexer)
    @Value("${asset.index.enabled:true}")
    private boolean assetIndexEnabled;

    @Value("${asset.index.topic:save-asset-indexer}")
    private String assetIndexTopic;
}
