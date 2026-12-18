package org.egov.asset.web.controllers;


import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.asset.service.AssetIndexService;
import org.egov.asset.service.AssetService;
import org.egov.asset.service.QrResolveService;
import org.egov.asset.util.LivelihoodPocScopeService;
import org.egov.asset.util.ResponseInfoFactory;
import org.egov.asset.util.VendorUtil;
import org.egov.asset.web.models.*;
import org.egov.asset.web.validator.AssetValidator;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@jakarta.annotation.Generated(value = "org.egov.codegen.SpringBootCodegen", date = "2025-05-05T14:19:51.673231117+05:30[Asia/Kolkata]")
@Controller
@Slf4j
@RequestMapping("")
public class V1ApiController {

    private static final String ROLE_COMPLAINANT = "COMPLAINANT";
    private static final Set<String> END_USER_ROLES = Set.of(ROLE_COMPLAINANT, "EMPLOYEE", "CITIZEN");
    /**
     * Ticket-side staff who should see assets the way an end user does - the Solar parent
     * and Machines, never the individual Solar units: Program POC (raises tickets on an end
     * user's behalf) and vendor users (Vendor POC and ticket resolvers).
     */
    private static final Set<String> TOP_LEVEL_ONLY_STAFF_ROLES =
            Set.of("LIVELIHOOD_POC", "VENDOR_ADMIN", "LIVELIHOOD_VENDOR", "COMPLAINT_RESOLVER");

    private final ObjectMapper objectMapper;

    private final HttpServletRequest request;

    private final AssetValidator validator;

    private final AssetService assetService;

    private final LivelihoodPocScopeService livelihoodPocScopeService;

    private final QrResolveService qrResolveService;

    private final VendorUtil vendorUtil;

    private final AssetIndexService assetIndexService;

    private final ResponseInfoFactory responseInfoFactory;

    @Autowired
    public V1ApiController(ObjectMapper objectMapper, HttpServletRequest request, AssetValidator validator,
                           AssetService assetService, LivelihoodPocScopeService livelihoodPocScopeService,
                           QrResolveService qrResolveService, VendorUtil vendorUtil,
                           AssetIndexService assetIndexService, ResponseInfoFactory responseInfoFactory) {
        this.objectMapper = objectMapper;
        this.request = request;
        this.validator = validator;
        this.assetService = assetService;
        this.livelihoodPocScopeService = livelihoodPocScopeService;
        this.qrResolveService = qrResolveService;
        this.vendorUtil = vendorUtil;
        this.assetIndexService = assetIndexService;
        this.responseInfoFactory = responseInfoFactory;
    }

    @RequestMapping(value = "/v1/asset/bulk/_create", method = RequestMethod.POST)
    public ResponseEntity<BulkAssetCreateResponse> bulkCreateAsset(@Parameter(in = ParameterIn.DEFAULT, description = "Asset data to be added to the registry", required = true, schema = @Schema()) @Valid @RequestBody BulkAssetCreateRequest body) {
        log.trace("V1ApiController::bulkCreateAsset called");
        log.warn("Bulk create asset endpoint called but not implemented");
        String accept = request.getHeader("Accept");
        if (accept != null && accept.contains("application/json")) {
            try {
                // Create a proper response object instead of using a hardcoded JSON string
                BulkAssetCreateResponse response = new BulkAssetCreateResponse();
                // Set appropriate fields in the response
                return new ResponseEntity<BulkAssetCreateResponse>(response, HttpStatus.NOT_IMPLEMENTED);
            } catch (Exception e) {
                log.error("Error in bulk create asset | error={}", e.getMessage(), e);
                return new ResponseEntity<BulkAssetCreateResponse>(HttpStatus.INTERNAL_SERVER_ERROR);
            }
        }

        return new ResponseEntity<BulkAssetCreateResponse>(HttpStatus.NOT_IMPLEMENTED);
    }

    @RequestMapping(value = "/v1/asset/amc/visit/_create", method = RequestMethod.POST)
    public ResponseEntity<Void> createAMCVisit(@Parameter(in = ParameterIn.DEFAULT, description = "AMC visit details to be logged", required = true, schema = @Schema()) @Valid @RequestBody AssetAMCVisitRequest body) {
        log.trace("V1ApiController::createAMCVisit called");
        log.warn("Create AMC visit endpoint called but not implemented");
        return new ResponseEntity<Void>(HttpStatus.NOT_IMPLEMENTED);
    }


    @RequestMapping(value = "/v1/asset/_create", method = RequestMethod.POST)
    public ResponseEntity<AssetCreateResponse> createAsset(
            @Parameter(in = ParameterIn.DEFAULT, description = "Asset data to be added to the registry", required = true, schema = @Schema())
            @Valid @RequestBody AssetCreateRequest assetCreateRequest) {
        log.trace("V1ApiController::createAsset called");
        String tenantId = assetCreateRequest.getAssetDetail().getAsset().getTenantId();
        log.info("Received create asset request | tenantId={}", tenantId);
        try {
            validator.validateCreateAsset(assetCreateRequest);
            log.info("Asset validation successful | tenantId={}", tenantId);
            AssetCreateResponse asset = assetService.createAsset(assetCreateRequest);
            log.info("Asset created successfully | assetId={} tenantId={}",
                    asset.getAsset().getAssetId(), tenantId);
            return new ResponseEntity<>(asset, HttpStatus.CREATED);
        } catch (Exception e) {
            log.error("Error creating asset | tenantId={} error={}", tenantId, e.getMessage(), e);
            throw e;
        }
    }

    @RequestMapping(value = "/v1/asset/amc/_create", method = RequestMethod.POST)
    public ResponseEntity<Void> createAssetAMC(@Parameter(in = ParameterIn.DEFAULT, description = "AMC contract details and visit history", required = true, schema = @Schema()) @Valid @RequestBody AssetAMCRequest body) {
        log.trace("V1ApiController::createAssetAMC called");
        log.warn("Create asset AMC endpoint called but not implemented");
        return new ResponseEntity<Void>(HttpStatus.NOT_IMPLEMENTED);
    }

    @RequestMapping(value = "/v1/asset/amc/visit/_search", method = RequestMethod.GET)
    public ResponseEntity<Object> searchAMCVisits(@Parameter(in = ParameterIn.QUERY, description = "", schema = @Schema()) @Valid @RequestParam(value = "assetID", required = false) Object assetID, @Parameter(in = ParameterIn.QUERY, description = "", schema = @Schema()) @Valid @RequestParam(value = "facilityID", required = false) Object facilityID, @Parameter(in = ParameterIn.QUERY, description = "", schema = @Schema()) @Valid @RequestParam(value = "visitDate", required = false) Object visitDate) {
        log.trace("V1ApiController::searchAMCVisits called");
        log.warn("Search AMC visits endpoint called but not implemented");
        String accept = request.getHeader("Accept");
        if (accept != null && accept.contains("application/json")) {
            try {
                return new ResponseEntity<Object>(objectMapper.readValue("\"\"", Object.class), HttpStatus.NOT_IMPLEMENTED);
            } catch (IOException e) {
                return new ResponseEntity<Object>(HttpStatus.INTERNAL_SERVER_ERROR);
            }
        }

        return new ResponseEntity<Object>(HttpStatus.NOT_IMPLEMENTED);
    }

    @RequestMapping(value = "/v1/asset/amc/_search", method = RequestMethod.GET)
    public ResponseEntity<Object> searchAssetAMC(@Parameter(in = ParameterIn.QUERY, description = "Filter AMC records for a specific asset", schema = @Schema()) @Valid @RequestParam(value = "assetID", required = false) Object assetID, @Parameter(in = ParameterIn.QUERY, description = "Filter by AMC contract number", schema = @Schema()) @Valid @RequestParam(value = "contractNumber", required = false) Object contractNumber) {
        log.trace("V1ApiController::searchAssetAMC called");
        log.warn("Search asset AMC endpoint called but not implemented");
        String accept = request.getHeader("Accept");
        if (accept != null && accept.contains("application/json")) {
            try {
                return new ResponseEntity<Object>(objectMapper.readValue("\"\"", Object.class), HttpStatus.NOT_IMPLEMENTED);
            } catch (IOException e) {
                return new ResponseEntity<Object>(HttpStatus.INTERNAL_SERVER_ERROR);
            }
        }

        return new ResponseEntity<Object>(HttpStatus.NOT_IMPLEMENTED);
    }

    /**
     * QR → asset + facility manager mobile for OTP login (unauthenticated).
     * Client then calls /user-otp/v1/_send and /user/oauth/token with the OTP.
     */
    @RequestMapping(value = "/v1/asset/qr/_resolve", method = RequestMethod.POST)
    public ResponseEntity<QrResolveResponse> resolveQr(
            @Parameter(in = ParameterIn.DEFAULT, description = "QR payload with tenantId and assetId", required = true, schema = @Schema())
            @Valid @RequestBody QrResolveRequest body) {
        log.info("Received QR resolve request | tenantId={} facilityId={} assetId={}",
                body.getTenantId(), body.getFacilityId(), body.getAssetId());
        QrResolveResponse response = qrResolveService.resolve(body);
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    @RequestMapping(value = "/v1/asset/_search", method = RequestMethod.POST)
    public ResponseEntity<List<Asset>> searchAssets(
            @Parameter(in = ParameterIn.DEFAULT, description = "Asset data to be searched for", required = true, schema = @Schema())
            @Valid @RequestBody AssetSearchRequest searchRequest,
            @Parameter(in = ParameterIn.QUERY, description = "Offset for pagination", schema = @Schema(type = "integer", format = "int32"))
            @RequestParam(value = "offset", defaultValue = "0") Integer offset,
            @Parameter(in = ParameterIn.QUERY, description = "Limit for pagination", schema = @Schema(type = "integer", format = "int32"))
            @RequestParam(value = "limit", defaultValue = "10") Integer limit) {
        log.trace("V1ApiController::searchAssets called");
        AssetSearchCriteria criteria = searchRequest.getCriteria();
        Asset asset = Asset.builder()
                .tenantId(criteria.getTenantId())
                .assetId(criteria.getAssetID())
                .wfStatus(criteria.getWfStatus())
                .facilityID(criteria.getFacilityID())
                .boundaryCode(criteria.getBoundaryCode())
                .assetTypeSearch(criteria.getAssetType())
                .activityFacilityID(criteria.getActivityFacilityID())
                .isOperational(criteria.getIsOperational())
                .isOnmReady(criteria.getIsOnmReady())
                .serialNumberSearch(criteria.getSerialNumber())
                .modelNumber(criteria.getModelNumber())
                .brandID(criteria.getBrandID())
                .vendorId(criteria.getVendorId())
                .itemCode(criteria.getItemCode())
                .parentId(criteria.getParentId())
                .build();
        livelihoodPocScopeService.applyAssetSearchScope(searchRequest, asset);
        // End users, Program POCs and vendors see the Solar parent and Machines, never the individual
        // Solar units. With includeChildren the units are returned nested under their parent, so they
        // must not also be listed as top-level rows (unless the caller is asking for one parent's units
        // via parentId).
        boolean includeChildren = Boolean.TRUE.equals(criteria.getIncludeChildren());
        boolean excludeUnits = isTopLevelOnlyCaller(searchRequest.getRequestInfo())
                || (includeChildren && (criteria.getParentId() == null || criteria.getParentId().isBlank()));
        List<Asset> searchResponse = assetService.fetchAssetsWithDocuments(asset, limit, offset, excludeUnits);
        if (includeChildren) {
            assetService.attachChildren(criteria.getTenantId(), searchResponse);
        }
        // Every asset (and nested child) carries its mapped vendor for display.
        vendorUtil.attachVendors(searchRequest.getRequestInfo(), criteria.getTenantId(), searchResponse);
        Integer count = assetService.getAssetsCount(asset, excludeUnits);
        return new ResponseEntity<>(searchResponse, HttpStatus.OK);
    }

    @RequestMapping(value = "/v1/asset/{assetID}", method = RequestMethod.GET)
    public ResponseEntity<Asset> getAssetById(
            @Parameter(in = ParameterIn.PATH, description = "Unique identifier of the asset", required = true, schema = @Schema())
            @PathVariable("assetID") String assetID,
            @Parameter(in = ParameterIn.QUERY, description = "Tenant identifier", required = true, schema = @Schema())
            @RequestParam("tenantId") String tenantId) {
        log.info("Received get asset request | assetID={} tenantId={}", assetID, tenantId);
        Asset asset = assetService.getAssetById(tenantId, assetID);
        return new ResponseEntity<>(asset, HttpStatus.OK);
    }

    @RequestMapping(value = "/v1/asset/amc/visit/{visitID}/_update", method = RequestMethod.POST)
    public ResponseEntity<Void> updateAMCVisit(@Parameter(in = ParameterIn.DEFAULT, description = "Updated AMC visit information", required = true, schema = @Schema()) @Valid @RequestBody AssetAMCVisitRequest body, @Parameter(in = ParameterIn.PATH, description = "Unique identifier of the AMC visit record", required = true, schema = @Schema()) @PathVariable("visitID") Object visitID) {
        log.trace("V1ApiController::updateAMCVisit called");
        log.warn("Update AMC visit endpoint called but not implemented | visitID={}", visitID);
        return new ResponseEntity<Void>(HttpStatus.NOT_IMPLEMENTED);
    }

    @RequestMapping(value = "/v1/asset/_update", method = RequestMethod.POST)
    public ResponseEntity<AssetCreateUpdateResponse> updateAsset(@Parameter(in = ParameterIn.DEFAULT, description = "Updated asset information", required = true, schema = @Schema())
        @Valid @RequestBody AssetCreateRequest body,
        @Parameter(in = ParameterIn.QUERY, description = "Unique identifier of the asset", required = true, schema = @Schema())
        @RequestParam("assetID") String assetID) {
        log.trace("V1ApiController::updateAsset called");
        log.info("Received update asset request | assetID={}", assetID);
        try {
            validator.validateAsset(assetID, body);
            log.info("Asset validation successful | assetID={}", assetID);
            Asset updatedAsset = assetService.updateAsset(assetID, body);
            AssetCreateUpdateResponse response = new AssetCreateUpdateResponse();
            response.setAsset(updatedAsset);
            log.info("Asset updated successfully | assetID={}", assetID);
            return new ResponseEntity<>(response, HttpStatus.OK);
        } catch (Exception e) {
            log.error("Error updating asset | assetID={} error={}", assetID, e.getMessage(), e);
            throw e;
        }
    }

    @RequestMapping(value = "/v1/asset/vendor/_update", method = RequestMethod.POST)
    public ResponseEntity<AssetVendorUpdateResponse> updateAssetVendors(
            @Parameter(in = ParameterIn.DEFAULT, description = "Asset groups and their new vendors", required = true, schema = @Schema())
            @Valid @RequestBody AssetVendorUpdateRequest body) {
        log.trace("V1ApiController::updateAssetVendors called");
        log.info("Received asset vendor update request | groups={}",
                body.getAssetVendorUpdates() == null ? 0 : body.getAssetVendorUpdates().size());
        try {
            AssetVendorUpdateResponse response = assetService.updateAssetVendors(body);
            log.info("Asset vendor update completed | groups={}", response.getAssetVendorUpdates().size());
            return new ResponseEntity<>(response, HttpStatus.OK);
        } catch (Exception e) {
            log.error("Error updating asset vendors | error={}", e.getMessage(), e);
            throw e;
        }
    }

    /**
     * Rebuilds asset index documents (top-level assets only). Used for the initial backfill and by
     * health-facility-registry / vendor-registry after an end user or vendor organisation changes.
     */
    @RequestMapping(value = "/v1/asset/_reindex-index", method = RequestMethod.POST)
    public ResponseEntity<AssetReindexResponse> reindexAssets(@Valid @RequestBody AssetReindexRequest body) {
        log.info("Received asset reindex request | tenantId={} assetIds={} facilityIds={} organisationIds={}",
                body.getTenantId(), body.getAssetIds(), body.getFacilityIds(), body.getOrganisationIds());
        AssetReindexResponse response = assetIndexService.reindex(body);
        response.setResponseInfo(responseInfoFactory.createResponseInfoFromRequestInfo(body.getRequestInfo(), true));
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    @RequestMapping(value = "/v1/asset/amc/_update", method = RequestMethod.POST)
    public ResponseEntity<Void> updateAssetAMC(@Parameter(in = ParameterIn.DEFAULT, description = "Updated AMC contract or visit information", required = true, schema = @Schema()) @Valid @RequestBody AssetAMCRequest body, @Parameter(in = ParameterIn.PATH, description = "System-generated unique identifier for the AMC", required = true, schema = @Schema()) @PathVariable("amcId") Object amcId) {
        log.trace("V1ApiController::updateAssetAMC called");
        log.warn("Update asset AMC endpoint called but not implemented | amcId={}", amcId);
        return new ResponseEntity<Void>(HttpStatus.NOT_IMPLEMENTED);
    }

    @RequestMapping(value = "/v1/asset/workflow/{assetID}/_update", method = RequestMethod.POST)
    public ResponseEntity<Void> updateAssetWorkflow(@Parameter(in = ParameterIn.DEFAULT, description = "Workflow status update for an asset", required = true, schema = @Schema()) @Valid @RequestBody AssetWorkflowRequest body, @Parameter(in = ParameterIn.PATH, description = "System-generated unique identifier for the asset", required = true, schema = @Schema()) @PathVariable("assetID") Object assetID) {
        log.trace("V1ApiController::updateAssetWorkflow called");
        log.warn("Update asset workflow endpoint called but not implemented | assetID={}", assetID);
        return new ResponseEntity<Void>(HttpStatus.NOT_IMPLEMENTED);
    }

    /**
     * True when the caller should only see top-level assets: every role is an end-user role
     * (END_USER_ROLES) or a ticket-side staff role (TOP_LEVEL_ONLY_STAFF_ROLES), and they hold at
     * least one of COMPLAINANT or those staff roles. An allow-list, so anyone who also holds another
     * role (field staff, reviewer, admin, system) keeps full results, units included.
     */
    private static boolean isTopLevelOnlyCaller(RequestInfo requestInfo) {
        if (requestInfo == null || requestInfo.getUserInfo() == null || requestInfo.getUserInfo().getRoles() == null) {
            return false;
        }
        List<String> roleCodes = requestInfo.getUserInfo().getRoles().stream()
                .map(Role::getCode)
                .filter(code -> code != null && !code.isBlank())
                .map(code -> code.toUpperCase(Locale.ROOT))
                .toList();
        boolean holdsQualifyingRole = roleCodes.contains(ROLE_COMPLAINANT)
                || roleCodes.stream().anyMatch(TOP_LEVEL_ONLY_STAFF_ROLES::contains);
        boolean onlyAllowedRoles = roleCodes.stream()
                .allMatch(code -> END_USER_ROLES.contains(code) || TOP_LEVEL_ONLY_STAFF_ROLES.contains(code));
        return holdsQualifyingRole && onlyAllowedRoles;
    }

}
