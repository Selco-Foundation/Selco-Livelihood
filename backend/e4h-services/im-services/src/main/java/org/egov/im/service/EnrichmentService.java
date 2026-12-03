package org.egov.im.service;

import com.jayway.jsonpath.JsonPath;
import org.apache.commons.lang.StringUtils;
import org.egov.common.contract.request.RequestInfo;
import org.egov.im.config.IMConfiguration;
import org.egov.im.repository.IdGenRepository;
import org.egov.im.repository.ServiceRequestRepository;
import org.egov.im.util.HRMSUtil;
import org.egov.im.util.IMUtils;
import org.egov.im.util.LivelihoodPocScopeService;
import org.egov.im.util.LivelihoodTenantUtil;
import org.egov.im.util.LivelihoodVendorScopeService;
import org.egov.im.util.AssetRegistryUtil;
import org.egov.im.util.MDMSUtils;
import org.egov.im.util.VendorRegistryUtil;
import org.egov.im.web.models.AuditDetails;
import org.egov.im.web.models.Boundary;
import org.egov.im.web.models.Document;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.IncidentRequestWrapper;
import org.egov.im.web.models.IndexView;
import org.egov.im.web.models.RequestSearchCriteria;
import org.egov.im.web.models.SendBackReason;
import org.egov.im.web.models.User;
import org.egov.im.web.models.Workflow;
import org.egov.im.web.models.WarrantyStatus;
import org.egov.im.web.models.Idgen.IdResponse;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.util.CollectionUtils;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;
import lombok.extern.slf4j.Slf4j;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.*;
import java.util.regex.Matcher;
import java.util.stream.Collectors;

import static org.egov.im.util.IMConstants.*;

@Slf4j
@org.springframework.stereotype.Service
public class EnrichmentService {


    private IMUtils utils;

    private final HRMSUtil hrmsUtil;

    private MDMSUtils mdmsUtils;

    private IdGenRepository idGenRepository;

    private IMConfiguration config;

    private UserService userService;

    private LocalizationService localizationService;

    private NotificationService notificationService;

    private WorkflowService workflowService;

    private SLAService slaService;

    private RestTemplate restTemplate;

    private LivelihoodPocScopeService livelihoodPocScopeService;

    private LivelihoodVendorScopeService livelihoodVendorScopeService;

    private LivelihoodTenantUtil livelihoodTenantUtil;

    private AssetRegistryUtil assetRegistryUtil;

    private VendorRegistryUtil vendorRegistryUtil;

    @Autowired
    public EnrichmentService(
            IMUtils utils, HRMSUtil hrmsUtil, MDMSUtils mdmsUtils, IdGenRepository idGenRepository,
            IMConfiguration config, UserService userService, LocalizationService localizationService,
            NotificationService notificationService, @Lazy WorkflowService workflowService,
            SLAService slaService, RestTemplate restTemplate,
            LivelihoodPocScopeService livelihoodPocScopeService,
            LivelihoodVendorScopeService livelihoodVendorScopeService,
            LivelihoodTenantUtil livelihoodTenantUtil,
            AssetRegistryUtil assetRegistryUtil,
            VendorRegistryUtil vendorRegistryUtil) {
        this.utils = utils;
        this.hrmsUtil = hrmsUtil;
        this.mdmsUtils = mdmsUtils;
        this.idGenRepository = idGenRepository;
        this.config = config;
        this.userService = userService;
        this.localizationService = localizationService;
        this.notificationService = notificationService;
        this.workflowService = workflowService;
        this.slaService = slaService;
        this.restTemplate = restTemplate;
        this.livelihoodPocScopeService = livelihoodPocScopeService;
        this.livelihoodVendorScopeService = livelihoodVendorScopeService;
        this.livelihoodTenantUtil = livelihoodTenantUtil;
        this.assetRegistryUtil = assetRegistryUtil;
        this.vendorRegistryUtil = vendorRegistryUtil;
    }


    /**
     * Enriches the create request with auditDetails. uuids and custom ids from idGen service
     *
     * @param incidentRequest The create request
     * @param boundary The boundary object
     */
    public void enrichCreateRequest(IncidentRequest incidentRequest, Boundary boundary) {
        log.info("EnrichmentService::Enriching create request");

        RequestInfo requestInfo = incidentRequest.getRequestInfo();
        Incident incident = incidentRequest.getIncident();
        Workflow workflow = incidentRequest.getWorkflow();
        String tenantId = incident.getTenantId();

        incident.setAccountId(incidentRequest.getIncident().getReporter().getUuid());
        incident.setReporterTenant(incidentRequest.getIncident().getReporter().getTenantId());
        if (incident.getWarrantyStatus() == null) {
            incident.setWarrantyStatus(WarrantyStatus.WITHIN_WARRANTY);
        }

        localizationService.enrichLocalizedDistrictAndBlockNames(incidentRequest, boundary);

        userService.callUserService(incidentRequest);

        if (StringUtils.isEmpty(incident.getReporterType())) {
            List<org.egov.common.contract.request.Role> userRoles = Optional.ofNullable(requestInfo.getUserInfo())
                    .map(org.egov.common.contract.request.User::getRoles)
                    .orElse(new ArrayList<>());
            if (livelihoodTenantUtil.isLivelihood(tenantId)) {
                incident.setReporterType(ROLE_COMPLAINANT);
            } else if (userRoles.stream().anyMatch(role -> role.getCode().equalsIgnoreCase("RMS"))) {
                incident.setReporterType("RMS");
            } else if (userRoles.stream().anyMatch(role -> role.getCode().equalsIgnoreCase("COMPLAINT_ASSESSOR"))) {
                incident.setReporterType("CRM");
            } else {
                incident.setReporterType("HCR");
            }
        }

        AuditDetails auditDetails = utils.getAuditDetails(requestInfo.getUserInfo().getUuid(), incident, true);

        incident.setAuditDetails(auditDetails);
        incident.setId(UUID.randomUUID().toString());

        if (workflow.getVerificationDocuments() != null) {
            workflow.getVerificationDocuments().forEach(document -> {
                document.setId(UUID.randomUUID().toString());
            });
        }

        // Enrich facilityId from facility registry using boundaryCode from request (only if not already set)
        enrichFacilityDetailsFromBoundaryCode(incidentRequest);

        List<String> customIds = getIdList(
                requestInfo, tenantId, "", getIdGenIncidentIdFormat(incidentRequest, boundary), 1
        );
        incident.setIncidentId(customIds.get(0));
    }

    private String getIdGenIncidentIdFormat(IncidentRequest incidentRequest, Boundary boundary) {
        Incident incident = incidentRequest.getIncident();
        RequestInfo requestInfo = incidentRequest.getRequestInfo();

        String idGenIncidentIdFormat = config.getServiceRequestIdGenFormat();

        Object mdmsResponse = mdmsUtils.fetchMDMSData(requestInfo, incident.getTenantId(), "common-masters", List.of("StateInfo"), null);
        List<?> stateInfoList = Optional.ofNullable(safeJsonPathRead(mdmsResponse, "$.MdmsRes.common-masters.StateInfo"))
                .filter(List.class::isInstance)
                .map(List.class::cast)
                .orElseThrow(() -> new CustomException("STATE_INFO_MISSING", "Cannot fetch StateInfo for tenant " + incident.getTenantId()));
        String stateCode = stateInfoList.stream()
                .map(Map.class::cast)
                .filter(item -> boundary.getStateCode().equals(item.get("boundaryCode")))
                .map(item -> item.get("code"))
                .filter(String.class::isInstance)
                .map(String.class::cast)
                .findFirst()
                .orElseThrow(() -> new CustomException("STATE_CODE_NOT_FOUND", "State code not found for boundary " + boundary.getStateCode()));

        // One sequence per state (e.g. KA-[SEQ_EGOV_COMMON_KA]) so incidentIds are unique
        // across facilities and users; per-facility seq reused KA-0001 per facility and broke workflow.
        idGenIncidentIdFormat = idGenIncidentIdFormat.replaceAll(
                "\\[STATE_CODE]",
                Matcher.quoteReplacement(stateCode)
        );

        return idGenIncidentIdFormat;
    }

    private Object safeJsonPathRead(Object json, String path) {
        try {
            return JsonPath.read(json, path);
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Enriches the update request (updates the lastModifiedTime in auditDetails0
     *
     * @param incidentRequest The update request
     */
    public void enrichUpdateRequest(IncidentRequest incidentRequest) {
        log.info("EnrichmentService::Enriching incident update request");

        RequestInfo requestInfo = incidentRequest.getRequestInfo();
        Incident incident = incidentRequest.getIncident();
        AuditDetails auditDetails = utils.getAuditDetails(requestInfo.getUserInfo().getUuid(), incident, false);
        incident.setBlock(toCamelCase(incident.getBlock()));
        incident.setDistrict(toCamelCase(incident.getDistrict()));
        incident.setAuditDetails(auditDetails);

        userService.callUserService(incidentRequest);

        // Enrich facilityId from facility registry using boundaryCode from request (only if not already set)
        if (incident.getFacilityId() == null && incident.getBoundaryCode() != null) {
            enrichFacilityDetailsFromBoundaryCode(incidentRequest);
        }
    }

    /**
     * Enriches the search criteria in case of default search and enriches the userIds from mobileNumber in case of seach based on mobileNumber.
     * Also sets the default limit and offset if none is provided
     *
     * @param requestInfo
     * @param criteria
     */
    public void enrichSearchRequest(RequestInfo requestInfo, RequestSearchCriteria criteria) {
        log.info("EnrichmentService::Enriching incident search request");

        if (criteria.isEmpty() && requestInfo.getUserInfo().getType().equalsIgnoreCase(USERTYPE_CITIZEN)) {
            String citizenMobileNumber = requestInfo.getUserInfo().getUserName();
            criteria.setMobileNumber(citizenMobileNumber);
        }

        criteria.setAccountId(requestInfo.getUserInfo().getUuid());

        String tenantId = (criteria.getTenantId() != null) ? criteria.getTenantId() : requestInfo.getUserInfo().getTenantId();

        if (criteria.getMobileNumber() != null) {
            userService.enrichUserIds(tenantId, criteria);
        }

        if (criteria.getLimit() == null)
            criteria.setLimit(config.getDefaultLimit());

        if (criteria.getOffset() == null)
            criteria.setOffset(config.getDefaultOffset());

        if (criteria.getLimit() != null && criteria.getLimit() > config.getMaxLimit())
            criteria.setLimit(config.getMaxLimit());

        livelihoodPocScopeService.applySearchScope(requestInfo, criteria);
        livelihoodVendorScopeService.applySearchScope(requestInfo, criteria);

    }

    public void enrichFieldsForIndexing(IncidentRequestWrapper wrapper, Boundary boundary) {
        log.info("EnrichmentService::Enriching incident fields for indexing");
        IncidentRequest incidentRequest = wrapper.getIncidentRequest();

        // Ensure IndexView is initialized and reused (not replaced)
        IndexView indexView = wrapper.getIndexView();
        if (indexView == null) {
            indexView = new IndexView();
            wrapper.setIndexView(indexView);
        }
        if (incidentRequest.getIncident().getWarrantyStatus() != null) {
            indexView.setWarrantyStatus(incidentRequest.getIncident().getWarrantyStatus().toString());
        }

        // Fetch HCR and Vendor details
        Map<String, String> hcrDetails = notificationService.getHRMSEmployeeForIndexing(incidentRequest, null, ROLE_COMPLAINANT);
        Map<String, String> vendorDetails = notificationService.getHRMSEmployeeForIndexing(incidentRequest, null, ROLE_COMPLAINT_RESOLVER);

        // Get details of the user who last modified (last action)
        String lastActionTakenByUser = wrapper.getIncidentRequest().getRequestInfo().getUserInfo().getName();

        // Set fields in IndexView if values exist
        Optional.ofNullable(hcrDetails.get("employeeUserName")).ifPresent(indexView::setNinHfrId);
        Optional.ofNullable(vendorDetails.get("employeeUserName")).ifPresent(indexView::setMappedVendorUserName);
        Optional.ofNullable(vendorDetails.get("employeeName")).ifPresent(indexView::setMappedVendorName);
        indexView.setLastActionTakenBy(lastActionTakenByUser);
        indexView.setComments(
                (wrapper.getIncidentRequest().getWorkflow().getComments() != null &&
                        !wrapper.getIncidentRequest().getWorkflow().getComments().isEmpty())
                        ? wrapper.getIncidentRequest().getWorkflow().getComments()
                        : wrapper.getIncidentRequest().getIncident().getComments()
        );

        if (wrapper.getIncidentRequest().getWorkflow().getSendBackReason() != null) {
            SendBackReason reason = wrapper.getIncidentRequest().getWorkflow().getSendBackReason();
            indexView.setSendBackReason(reason.getReason());
            indexView.setSendBackSubReason(reason.getSubReason());
        }

        Object additionalDetailObj = wrapper.getIncidentRequest().getIncident().getAdditionalDetail();

        if (additionalDetailObj instanceof Map) {
            Map<String, Object> additionalDetail = (Map<String, Object>) additionalDetailObj;

            Object rejectReasonObj = additionalDetail.get("rejectReason");

            if (rejectReasonObj instanceof List) {
                List<?> rejectReasons = (List<?>) rejectReasonObj;

                if (!rejectReasons.isEmpty()) {
                    indexView.setLatestRejectReason(rejectReasons.get(rejectReasons.size() - 1).toString());
                }
            }
        }

        // Enrich boundary object for indexing only (not persisted to database)
        if (boundary != null) {
            indexView.setBoundary(boundary);
        }

        if (livelihoodTenantUtil.isLivelihood(incidentRequest.getIncident().getTenantId())) {
            enrichLivelihoodIndexView(wrapper, indexView);
        }

        localizationService.enrichLocalizedFieldsForIndexing(wrapper);
    }

    /**
     * Must run immediately before publishing to the indexer Kafka topic.
     * Resolves reporter PII and indexView end-user fields on the wrapper that gets indexed.
     */
    public void finalizeLivelihoodReporterForKafka(IncidentRequestWrapper wrapper) {
        if (wrapper == null || wrapper.getIncidentRequest() == null
                || wrapper.getIncidentRequest().getIncident() == null) {
            return;
        }
        if (!livelihoodTenantUtil.isLivelihood(wrapper.getIncidentRequest().getIncident().getTenantId())) {
            return;
        }
        IndexView indexView = wrapper.getIndexView();
        if (indexView == null) {
            indexView = new IndexView();
            wrapper.setIndexView(indexView);
        }
        enrichReporterForLivelihoodIndexing(wrapper, indexView);
        enrichFromFacilityRegistry(wrapper.getIncidentRequest(), indexView);
    }

    /**
     * Single facility-registry read supplying everything the index takes from the facility.
     *
     * <p>endUserName / endUserMobile are the facility's point of contact - the person the field team
     * actually calls about a ticket - read from {@code facility_poc_name} / {@code facility_poc_phone}.
     * This runs after {@link #enrichReporterForLivelihoodIndexing} and overwrites its values, leaving
     * the HRMS reporter as the fallback for facilities with no POC on record.
     *
     * <p>facilityCategory has no column on the incident, so it is transient and has to be resolved
     * on every publish. IMService sets it for the non-Livelihood create and for every update, but
     * createLivelihoodIncident returns before either - so without this a Livelihood ticket indexed
     * with a null category until its first update.
     *
     * <p>Best-effort by design: a missing facility or a failed call leaves the existing values alone
     * rather than blocking the Kafka publish.
     */
    private void enrichFromFacilityRegistry(IncidentRequest incidentRequest, IndexView indexView) {
        Incident incident = incidentRequest.getIncident();
        Map<String, Object> facility = fetchFacilityQuietly(incident);
        if (CollectionUtils.isEmpty(facility)) {
            return;
        }

        String pocName = asText(facility.get("facility_poc_name"));
        String pocPhone = asText(facility.get("facility_poc_phone"));
        String facilityCategory = asText(facility.get("facility_category"));

        if (StringUtils.isNotBlank(pocName)) {
            indexView.setEndUserName(pocName);
        }
        if (StringUtils.isNotBlank(pocPhone)) {
            indexView.setEndUserMobile(pocPhone);
        }
        if (StringUtils.isNotBlank(facilityCategory)) {
            incident.setFacilityCategory(facilityCategory);
        }
        log.info("Livelihood facility fields resolved for incidentId={} endUser={} facilityCategory={}",
                incident.getIncidentId(), pocName, facilityCategory);
    }

    /**
     * Looks the facility up by {@code facilityId}, which Livelihood incidents carry directly, and
     * falls back to the facility boundary code for older payloads that predate it.
     *
     * @return the first matching facility, or an empty map when nothing resolves - callers treat a
     *         miss as "leave the existing values alone", so this never throws
     */
    private Map<String, Object> fetchFacilityQuietly(Incident incident) {
        String facilityId = incident.getFacilityId();
        String boundaryCode = resolveFacilityBoundaryForLookup(incident);
        if (StringUtils.isBlank(facilityId) && StringUtils.isBlank(boundaryCode)) {
            log.warn("No facilityId or boundaryCode on incidentId={}, skipping facility lookup",
                    incident.getIncidentId());
            return Collections.emptyMap();
        }

        try {
            UriComponentsBuilder builder = UriComponentsBuilder
                    .fromHttpUrl(config.getFacilityHost() + config.getFacilitySearchPath())
                    .queryParam("tenantId", incident.getTenantId() != null ? incident.getTenantId() : "");
            if (StringUtils.isNotBlank(facilityId)) {
                builder.queryParam("facilityId", facilityId);
            } else {
                builder.queryParam("boundaryCode", boundaryCode);
            }

            HttpHeaders headers = new HttpHeaders();
            headers.setAccept(Collections.singletonList(MediaType.APPLICATION_JSON));

            ResponseEntity<Map<String, Object>> responseEntity = restTemplate.exchange(
                    builder.toUriString(),
                    HttpMethod.GET,
                    new HttpEntity<>(headers),
                    new ParameterizedTypeReference<Map<String, Object>>() {}
            );

            Map<String, Object> responseMap = responseEntity.getBody();
            List<Map<String, Object>> facilities = responseMap == null
                    ? null
                    : (List<Map<String, Object>>) responseMap.get("facilities");

            if (CollectionUtils.isEmpty(facilities)) {
                log.warn("No facility found for facilityId={} boundaryCode={}", facilityId, boundaryCode);
                return Collections.emptyMap();
            }
            return facilities.get(0);
        } catch (Exception e) {
            log.warn("Failed to fetch facility for incidentId={} facilityId={}",
                    incident.getIncidentId(), facilityId, e);
            return Collections.emptyMap();
        }
    }

    private static String asText(Object value) {
        return value instanceof String text ? text.trim() : null;
    }

    private void enrichReporterForLivelihoodIndexing(IncidentRequestWrapper wrapper, IndexView indexView) {
        IncidentRequest incidentRequest = wrapper.getIncidentRequest();
        Incident incident = incidentRequest.getIncident();
        try {
            String facilityBoundary = resolveFacilityBoundaryForComplainant(incident);
            Map<String, String> complainant = hrmsUtil.findComplainantAtBoundary(
                    incidentRequest.getRequestInfo(), incident.getTenantId(), facilityBoundary);
            User reporter = userService.resolveReporterFromComplainant(
                    complainant, incidentRequest.getRequestInfo(), incident.getTenantId());
            if (reporter == null) {
                return;
            }

            incident.setAccountId(reporter.getUuid());
            incident.setReporter(reporter);

            if (StringUtils.isNotBlank(reporter.getName()) && !userService.isMaskedPii(reporter.getName())) {
                indexView.setEndUserName(reporter.getName());
            }
            if (StringUtils.isNotBlank(reporter.getMobileNumber()) && !userService.isMaskedPii(reporter.getMobileNumber())) {
                indexView.setEndUserMobile(reporter.getMobileNumber());
            }
            log.info("Livelihood reporter finalized for indexing incidentId={} uuid={} name={}",
                    incident.getIncidentId(), reporter.getUuid(), reporter.getName());
        } catch (Exception e) {
            log.warn("Failed to finalize livelihood reporter for incidentId={}", incident.getIncidentId(), e);
        }
    }

    private String resolveFacilityBoundaryForComplainant(Incident incident) {
        String assetBoundary = incident.getBoundaryCode();
        String assetId = incident.getAssetId();
        if (StringUtils.isNotBlank(assetBoundary) && StringUtils.isNotBlank(assetId)) {
            String suffix = "_" + assetId;
            if (assetBoundary.endsWith(suffix)) {
                return assetBoundary.substring(0, assetBoundary.length() - suffix.length());
            }
        }
        return assetBoundary;
    }

    private void enrichLivelihoodIndexView(IncidentRequestWrapper wrapper, IndexView indexView) {
        IncidentRequest incidentRequest = wrapper.getIncidentRequest();
        Incident incident = incidentRequest.getIncident();

        if (StringUtils.isNotBlank(incident.getAssetId())) {
            try {
                org.egov.im.web.models.asset.Asset asset = assetRegistryUtil.fetchAsset(
                        incidentRequest.getRequestInfo(),
                        incident.getTenantId(),
                        incident.getAssetId(),
                        incident.getFacilityId()
                );
                if (asset != null && StringUtils.isNotBlank(asset.getName())) {
                    indexView.setAssetName(asset.getName());
                } else if (asset != null && StringUtils.isNotBlank(asset.getItemCode())) {
                    indexView.setAssetName(asset.getItemCode());
                }
                if (asset != null && StringUtils.isNotBlank(asset.getAssetTypeID())) {
                    indexView.setAssetGroup(resolveIndexAssetGroup(asset.getAssetTypeID()));
                }
            } catch (Exception e) {
                log.warn("Could not enrich asset name for assetId={}", incident.getAssetId(), e);
            }
        }

        Workflow workflow = incidentRequest.getWorkflow();
        if (workflow != null && !CollectionUtils.isEmpty(workflow.getAssignes())) {
            String vendorUuid = workflow.getAssignes().get(0);
            try {
                org.egov.common.contract.request.User vendorUser = notificationService.fetchUserByUUID(
                        vendorUuid, incidentRequest.getRequestInfo(), incident.getTenantId());
                if (vendorUser != null) {
                    String ownerName = resolveOwnerNameForIndex(
                            incidentRequest.getRequestInfo(), incident.getTenantId(), vendorUuid, vendorUser.getName());
                    if (StringUtils.isNotBlank(ownerName)) {
                        indexView.setMappedVendorName(ownerName);
                    }
                    if (StringUtils.isNotBlank(vendorUser.getUserName())) {
                        indexView.setMappedVendorUserName(vendorUser.getUserName());
                    }
                }
            } catch (Exception e) {
                log.warn("Could not enrich vendor user for uuid={}", vendorUuid, e);
            }
        } else if (LIVELIHOOD_OUT_OF_SCOPE_PENDING_POC.equals(incident.getApplicationStatus())) {
            // Pooled on the Program POC role (WorkflowService.clearAssigneesForPooledState): there is no
            // assignee to name, so say who the ticket is waiting on.
            indexView.setMappedVendorName(PROGRAM_POC_OWNER_LABEL);
        }

        Object subAssetType = additionalDetailValue(incident, LIVELIHOOD_SUB_ASSET_TYPE_DETAIL_KEY);
        indexView.setSubAssetType(subAssetType != null ? subAssetType.toString() : null);
        indexView.setIssueSubType(incident.getIncidentSubType());
        indexView.setRmsAutoGenerated(Boolean.parseBoolean(
                String.valueOf(additionalDetailValue(incident, RMS_AUTO_GENERATED_DETAIL_KEY))));

        indexView.setAttachmentUrls(buildAttachmentUrls(incidentRequest));
        indexView.setDocumentUrls(indexView.getAttachmentUrls());
    }

    private static Object additionalDetailValue(Incident incident, String key) {
        return incident.getAdditionalDetail() instanceof Map<?, ?> details ? details.get(key) : null;
    }

    /**
     * Owner name for the Kibana index: the assignee's vendor organisation, like the inbox. Falls back to the
     * user's own name when they are not in an org (end user after Resolve) or the lookup fails (never throws).
     */
    private String resolveOwnerNameForIndex(RequestInfo requestInfo, String tenantId, String userUuid, String userName) {
        try {
            String organisationId = vendorRegistryUtil.resolvePrimaryOrganisationIdForUser(requestInfo, tenantId, userUuid);
            String orgName = organisationId == null ? null
                    : vendorRegistryUtil.resolveOrganisationName(requestInfo, tenantId, organisationId);
            return orgName != null ? orgName : userName;
        } catch (Exception e) {
            log.warn("Could not resolve organisation for assignee={}; indexing the user name", userUuid, e);
            return userName;
        }
    }

    /**
     * Maps an asset's assetTypeID to the coarse index-level group (Machine/Solar). Distinct from the
     * Incident.additionalDetail.assetCategory field, which holds finer-grained menu-path categories
     * used for issue-type validation.
     * Solar component types (SOLAR, legacy SOLAR PANEL, BATTERY, INVERTER, PANEL) map to Solar; everything else is Machine.
     */
    private String resolveIndexAssetGroup(String assetTypeID) {
        boolean isSolar = LIVELIHOOD_SOLAR_ASSET_TYPE_IDS.stream()
                .anyMatch(solarType -> solarType.equalsIgnoreCase(assetTypeID.trim()));
        return isSolar ? LIVELIHOOD_INDEX_ASSET_GROUP_SOLAR : LIVELIHOOD_INDEX_ASSET_GROUP_MACHINE;
    }

    private String buildAttachmentUrls(IncidentRequest incidentRequest) {
        String tenantId = incidentRequest.getIncident().getTenantId();
        Workflow workflow = incidentRequest.getWorkflow();
        if (workflow == null || CollectionUtils.isEmpty(workflow.getVerificationDocuments())) {
            return "";
        }
        return workflow.getVerificationDocuments().stream()
                .filter(doc -> doc != null && StringUtils.isNotBlank(doc.getFileStoreId()))
                .filter(doc -> doc.getDocumentType() == null || !"HLS".equalsIgnoreCase(doc.getDocumentType()))
                .map(doc -> String.format("%s?tenantId=%s&fileStoreId=%s",
                        config.getFileStoreDownloadEndpoint(), tenantId, doc.getFileStoreId()))
                .collect(Collectors.joining(" , "));
    }

    /**
     * Returns a list of numbers generated from idgen
     *
     * @param requestInfo RequestInfo from the request
     * @param tenantId    tenantId of the city
     * @param idKey       code of the field defined in application properties for which ids are generated for
     * @param idformat    format in which ids are to be generated
     * @param count       Number of ids to be generated
     * @return List of ids generated using idGen service
     */
    private List<String> getIdList(RequestInfo requestInfo, String tenantId, String idKey,
                                   String idformat, int count) {
        List<IdResponse> idResponses = idGenRepository.getId(requestInfo, tenantId, idKey, idformat, count).getIdResponses();

        if (CollectionUtils.isEmpty(idResponses))
            throw new CustomException("IDGEN ERROR", "No ids returned from idgen Service");

        return idResponses.stream()
                .map(IdResponse::getId).collect(Collectors.toList());
    }

    public static String toCamelCase(String str) {
        if (str == null || str.isEmpty()) {
            return str;
        }
        str = new String(str.trim());
        StringBuilder converted = new StringBuilder();

        boolean convertNext = true;

        for (char ch : str.toCharArray()) {
            if (Character.isSpaceChar(ch)) {
                convertNext = true;
            } else if (convertNext) {
                ch = Character.toTitleCase(ch);
                convertNext = false;
            } else {
                ch = Character.toLowerCase(ch);
            }
            converted.append(ch);
        }
        return converted.toString();
    }

    /**
     * Enriches facilityId from facility registry search API using boundaryCode from incident request
     * @param incidentRequest The incident request containing boundaryCode
     */
    private void enrichFacilityDetailsFromBoundaryCode(IncidentRequest incidentRequest) {
        Incident incident = incidentRequest.getIncident();
        if (livelihoodTenantUtil.isLivelihood(incident.getTenantId())
                && StringUtils.isNotBlank(incident.getFacilityId())) {
            log.debug("Skipping facility boundary lookup; facilityId already set for Livelihood incident");
            return;
        }

        String boundaryCode = resolveFacilityBoundaryForLookup(incident);
        String tenantId = incident.getTenantId();

        if (boundaryCode == null || boundaryCode.isEmpty()) {
            log.error("No boundaryCode provided in incident request, skipping facility enrichment");
            throw new CustomException("BOUNDARY_CODE_MISSING", "Boundary code not provided to enrich facility details");
        }

        try {
            String url = UriComponentsBuilder.fromHttpUrl(config.getFacilityHost() + config.getFacilitySearchPath())
                    .queryParam("tenantId", tenantId != null ? tenantId : "")
                    .queryParam("boundaryCode", boundaryCode)
                    .toUriString();

            HttpHeaders headers = new HttpHeaders();
            headers.setAccept(Collections.singletonList(MediaType.APPLICATION_JSON));
            HttpEntity<Object> requestEntity = new HttpEntity<>(headers);

            ResponseEntity<Map<String, Object>> responseEntity = restTemplate.exchange(
                    url,
                    HttpMethod.GET,
                    requestEntity,
                    new ParameterizedTypeReference<Map<String, Object>>() {}
            );

            Map<String, Object> responseMap = responseEntity.getBody();

            if (responseMap != null) {
                List<Map<String, Object>> facilities = (List<Map<String, Object>>) responseMap.get("facilities");

                if (facilities != null && !facilities.isEmpty()) {
                    Map<String, Object> facility = facilities.get(0);
                    String facilityId = (String) facility.get("facility_id");

                    if (facilityId != null) {
                        incident.setFacilityId(facilityId);

                        // Set phcType to tenantId
                        incident.setPhcType(tenantId);

                        // Set phcSubType to facilityType from facility response
                        String facilityType = (String) facility.get("facility_type");
                        if (facilityType == null) {
                            facilityType = (String) facility.get("type");
                        }
                        if (facilityType != null) {
                            incident.setPhcSubType(facilityType);
                        }

                        log.debug("Enriched facilityId: {}, phcType: {}, phcSubType: {} for boundaryCode: {}",
                                facilityId, tenantId, facilityType, boundaryCode);
                    } else {
                        log.error("Facility found but facility_id is null for boundaryCode: {}", boundaryCode);
                        throw new CustomException("FACILITY_NOT_FOUND", "Cannot find facility");
                    }
                } else {
                    log.warn("No facility found for boundaryCode: {}", boundaryCode);
                    throw new CustomException("FACILITY_NOT_FOUND", "Cannot find facility");
                }
            }
        } catch (Exception e) {
            log.error("Error enriching facility details for boundaryCode: {}", boundaryCode, e);
            throw new CustomException("FACILITY_NOT_FOUND", "Cannot find facility");
        }
    }

    private String resolveComplainantBoundary(Incident incident, Boundary boundary) {
        if (!livelihoodTenantUtil.isLivelihood(incident.getTenantId())) {
            return incident.getBoundaryCode();
        }
        if (boundary != null && StringUtils.isNotBlank(boundary.getFacilityCode())) {
            return boundary.getFacilityCode();
        }
        return BoundaryService.resolveFacilityBoundaryCode(incident.getBoundaryCode(), incident.getAssetId());
    }

    private String resolveFacilityBoundaryForLookup(Incident incident) {
        if (!livelihoodTenantUtil.isLivelihood(incident.getTenantId())) {
            return incident.getBoundaryCode();
        }
        return BoundaryService.resolveFacilityBoundaryCode(incident.getBoundaryCode(), incident.getAssetId());
    }

    public void enrichFieldsForAuditIndexing(IncidentRequestWrapper wrapper, String startingStatus) {
        log.info("EnrichmentService::Enriching incident fields for audit indexing");
        // Ensure IndexView is initialized
        IndexView indexView = wrapper.getIndexView();
        if (indexView == null) {
            indexView = new IndexView();
            wrapper.setIndexView(indexView);
        }

        indexView.setUuid(UUID.randomUUID().toString());
        indexView.setStartingStatus(startingStatus);
        indexView.setEndingStatus(wrapper.getIncidentRequest().getIncident().getApplicationStatus());

        localizationService.enrichLocalizedApplicationStatuses(wrapper, startingStatus);

        // get array of filestore download links
        String tenantId = wrapper.getIncidentRequest().getIncident().getTenantId();
        List<Document> verificationDocuments = wrapper.getIncidentRequest().getWorkflow().getVerificationDocuments();

        String fileStoreUrls = verificationDocuments == null ? "" :
                verificationDocuments.stream()
                        .filter(doc -> doc.getFileStoreId() != null)
                        .filter(doc -> !"HLS".equalsIgnoreCase(doc.getDocumentType()))
                        .map(doc -> String.format("%s?tenantId=%s&fileStoreId=%s",
                                config.getFileStoreDownloadEndpoint(), tenantId, doc.getFileStoreId()))
                        .collect(Collectors.joining(" , "));

        indexView.setDocumentUrls(fileStoreUrls);
    }

    public Map<String, Object> getFacilityDetailsFromBoundaryCode(IncidentRequest incidentRequest) {
        Incident incident = incidentRequest.getIncident();
        // Livelihood incidents carry an asset-level boundary ({facilityBoundary}_{assetId}); the facility
        // registry is keyed on the facility boundary, so strip the asset suffix before lookup.
        String boundaryCode = resolveFacilityBoundaryForLookup(incident);
        String tenantId = incident.getTenantId();

        if (boundaryCode == null || boundaryCode.isEmpty()) {
            log.error("No boundaryCode provided in incident request, cannot enrich facility details");
            throw new CustomException("BOUNDARY_CODE_MISSING", "Boundary code not provided to enrich facility details");
        }

        log.trace("Fetching facility details from facility registry for boundaryCode={}", boundaryCode);
        try {
            String url = UriComponentsBuilder.fromHttpUrl(config.getFacilityHost() + config.getFacilitySearchPath())
                    .queryParam("tenantId", tenantId != null ? tenantId : "")
                    .queryParam("boundaryCode", boundaryCode)
                    .toUriString();

            HttpHeaders headers = new HttpHeaders();
            headers.setAccept(Collections.singletonList(MediaType.APPLICATION_JSON));
            HttpEntity<Object> requestEntity = new HttpEntity<>(headers);

            ResponseEntity<Map<String, Object>> responseEntity = restTemplate.exchange(
                    url,
                    HttpMethod.GET,
                    requestEntity,
                    new ParameterizedTypeReference<Map<String, Object>>() {}
            );

            Map<String, Object> responseMap = responseEntity.getBody();

            if (responseMap != null) {
                List<Map<String, Object>> facilities = (List<Map<String, Object>>) responseMap.get("facilities");

                if (facilities != null && !facilities.isEmpty()) {
                    Map<String, Object> facility = facilities.get(0);
                    return facility;
                } else {
                    log.warn("No facility found in facility registry for boundaryCode: {}", boundaryCode);
                    throw new CustomException("FACILITY_NOT_FOUND", "Cannot find facility");
                }
            }
        } catch (CustomException e) {
            throw e;
        } catch (Exception e) {
            log.error("Exception while enriching facility details for boundaryCode: {}", boundaryCode, e);
            throw new CustomException("FACILITY_NOT_FOUND", "Cannot find facility");
        }
        return Collections.emptyMap();
    }
}
