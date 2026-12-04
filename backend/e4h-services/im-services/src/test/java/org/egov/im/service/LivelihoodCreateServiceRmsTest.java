package org.egov.im.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.im.repository.IMRepository;
import org.egov.im.util.AssetRegistryUtil;
import org.egov.im.util.HRMSUtil;
import org.egov.im.util.LivelihoodIssueTypeUtil;
import org.egov.im.util.LivelihoodPocScopeService;
import org.egov.im.util.LivelihoodTenantUtil;
import org.egov.im.util.MDMSUtils;
import org.egov.im.util.VendorRegistryUtil;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.User;
import org.egov.im.web.models.Workflow;
import org.egov.im.web.models.asset.Asset;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Collections;
import java.util.List;
import java.util.Map;

import static org.egov.im.util.IMConstants.ENTRY_CHANNEL_DIRECT;
import static org.egov.im.util.IMConstants.ENTRY_CHANNEL_RMS;
import static org.egov.im.util.IMConstants.LIVELIHOOD_WF_AUTO_ASSIGN;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * RMS auto-generated tickets on a sub-asset (PANEL/BATTERY/INVERTER unit of a SOLAR asset), and issue sub types.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
public class LivelihoodCreateServiceRmsTest {

    private static final String TENANT = "livelihood";
    private static final String FACILITY = "FAC-001";
    private static final String FACILITY_BOUNDARY = "IN_KA_BLR_FAC001";
    private static final String SOLAR = "AST-SOLAR-1";
    private static final String BATTERY = "AST-BAT-1";
    private static final String VENDOR = "22222222-2222-2222-2222-222222222222";
    private static final String END_USER = "11111111-1111-1111-1111-111111111111";
    private static final String END_USER_MOBILE = "9876543210";
    private static final String SOLAR_SYSTEM = "SOLAR_SYSTEM";

    private static final Map<String, Object> MDMS = Map.of("MdmsRes", Map.of("Incident", Map.of(
            "ServiceDefs", List.of(Map.of("serviceCode", SOLAR_SYSTEM, "menuPath", "SOLAR")),
            "IssueSubTypes", List.of(
                    Map.of("code", "NO_CHARGING", "subAssetType", "BATTERY", "name", "No Charging"),
                    Map.of("code", "LOW_GENERATION", "subAssetType", "PANEL", "name", "Low Generation"))
    )));

    @Mock private IMRepository imRepository;
    @Mock private AssetRegistryUtil assetRegistryUtil;
    @Mock private LivelihoodTenantUtil livelihoodTenantUtil;
    @Mock private VendorRegistryUtil vendorRegistryUtil;
    @Mock private LivelihoodPocScopeService livelihoodPocScopeService;
    @Mock private HRMSUtil hrmsUtil;
    @Mock private UserService userService;
    @Mock private MDMSUtils mdmsUtils;

    private LivelihoodCreateService service;
    private IncidentRequest request;

    @BeforeEach
    public void setUp() {
        ObjectMapper objectMapper = new ObjectMapper();
        service = new LivelihoodCreateService(imRepository, assetRegistryUtil, livelihoodTenantUtil, vendorRegistryUtil,
                new LivelihoodIssueTypeUtil(mdmsUtils, objectMapper), livelihoodPocScopeService, hrmsUtil, userService,
                objectMapper);

        when(livelihoodTenantUtil.isLivelihood(TENANT)).thenReturn(true);
        when(assetRegistryUtil.fetchAsset(any(), eq(TENANT), eq(SOLAR), eq(FACILITY))).thenReturn(Asset.builder()
                .assetId(SOLAR).facilityID(FACILITY).assetTypeID("SOLAR").vendorId(VENDOR).name("Solar")
                .boundaryCode(FACILITY_BOUNDARY + "_" + SOLAR).build());
        when(assetRegistryUtil.fetchAsset(any(), eq(TENANT), eq(BATTERY), eq(FACILITY))).thenReturn(unit("BATTERY"));
        when(hrmsUtil.findComplainantAtBoundary(any(), eq(TENANT), anyString())).thenReturn(Map.of("uuid", END_USER));
        when(userService.resolveReporterFromComplainant(any(), any(), eq(TENANT))).thenReturn(
                User.builder().uuid(END_USER).mobileNumber(END_USER_MOBILE).name("Ravi").build());
        when(imRepository.getIncidents(any())).thenReturn(Collections.emptyList());

        Incident incident = new Incident();
        incident.setTenantId(TENANT);
        incident.setFacilityId(FACILITY);
        incident.setAssetId(BATTERY);
        incident.setIncidentType(SOLAR_SYSTEM);
        incident.setIncidentSubType("NO_CHARGING");
        incident.setEntryChannel(ENTRY_CHANNEL_RMS);
        incident.setReporter(User.builder().mobileNumber("+91 98765 43210").build());
        request = new IncidentRequest();
        request.setIncident(incident);
        request.setWorkflow(Workflow.builder().build());
        request.setRequestInfo(requestInfoWithRole("SYSTEM_USER"));
    }

    @Test
    public void rmsTicketOnUnitIsSolarSystemWithSubAssetAndSubType() {
        service.prepareCreate(request, MDMS);

        Incident incident = request.getIncident();
        assertEquals(SOLAR_SYSTEM, incident.getIncidentType());
        assertEquals("NO_CHARGING", incident.getIncidentSubType());
        @SuppressWarnings("unchecked")
        Map<String, Object> details = (Map<String, Object>) incident.getAdditionalDetail();
        assertEquals("SOLAR", details.get("assetCategory"));
        assertEquals("BATTERY", details.get("subAssetType"));
        assertEquals("Battery", details.get("subAssetName"));
        assertEquals(SOLAR, details.get("parentAssetId"));
        assertEquals("Solar", details.get("parentAssetName"));
        assertEquals("No Charging", details.get("issueSubTypeName"));
        assertEquals(Boolean.TRUE, details.get("rmsAutoGenerated"));

        assertEquals(List.of(VENDOR), request.getWorkflow().getAssignes());
        assertEquals(LIVELIHOOD_WF_AUTO_ASSIGN, request.getWorkflow().getAction());
        assertEquals(END_USER, incident.getAccountId());
        assertEquals(END_USER, incident.getReporter().getUuid());
        assertEquals(Boolean.FALSE, incident.getCreatedOnBehalf());
        // The unit shares the parent's boundary: the end user is looked up at the facility boundary.
        verify(hrmsUtil).findComplainantAtBoundary(any(), eq(TENANT), eq(FACILITY_BOUNDARY));
        // No dedup for RMS tickets.
        verify(imRepository, never()).getIncidents(any());
    }

    @Test
    public void rejectsSubTypeThatDoesNotApplyToTheUnit() {
        request.getIncident().setIncidentSubType("LOW_GENERATION");

        CustomException e = assertThrows(CustomException.class, () -> service.prepareCreate(request, MDMS));
        assertEquals("INVALID_ISSUE_SUBTYPE", e.getCode());
    }

    @Test
    public void rejectsUnknownSubType() {
        request.getIncident().setIncidentSubType("MELTED");

        CustomException e = assertThrows(CustomException.class, () -> service.prepareCreate(request, MDMS));
        assertEquals("INVALID_ISSUE_SUBTYPE", e.getCode());
    }

    @Test
    public void rejectsSubTypeOnWholeAsset() {
        request.getIncident().setAssetId(SOLAR);

        CustomException e = assertThrows(CustomException.class, () -> service.prepareCreate(request, MDMS));
        assertEquals("INVALID_ISSUE_SUBTYPE", e.getCode());
    }

    @Test
    public void rejectsRmsMobileThatIsNotTheEndUser() {
        request.getIncident().setReporter(User.builder().mobileNumber("9000000000").build());

        CustomException e = assertThrows(CustomException.class, () -> service.prepareCreate(request, MDMS));
        assertEquals("RMS_MOBILE_NOT_END_USER", e.getCode());
    }

    @Test
    public void rmsTicketWithoutMobileIsRaisedForTheFacilityEndUser() {
        request.getIncident().setReporter(User.builder().tenantId(TENANT).build());

        service.prepareCreate(request, MDMS);

        assertEquals(END_USER, request.getIncident().getAccountId());
        assertEquals(END_USER, request.getIncident().getReporter().getUuid());
        verify(hrmsUtil).findComplainantAtBoundary(any(), eq(TENANT), eq(FACILITY_BOUNDARY));
    }

    @Test
    public void rejectsRmsChannelFromNonSystemUser() {
        request.setRequestInfo(requestInfoWithRole("COMPLAINANT"));

        CustomException e = assertThrows(CustomException.class, () -> service.prepareCreate(request, MDMS));
        assertEquals("RMS_CHANNEL_NOT_ALLOWED", e.getCode());
    }

    @Test
    public void rejectsRmsTicketWithoutSubType() {
        request.getIncident().setIncidentSubType(null);

        CustomException e = assertThrows(CustomException.class, () -> service.prepareCreate(request, MDMS));
        assertEquals("ISSUE_SUBTYPE_MISSING", e.getCode());
    }

    @Test
    public void wholeAssetWebTicketKeepsNoSubTypeAndChecksDuplicates() {
        Incident incident = request.getIncident();
        incident.setAssetId(SOLAR);
        incident.setIncidentSubType("NO_CHARGING"); // dropped, as before, on a whole asset
        incident.setEntryChannel(ENTRY_CHANNEL_DIRECT);
        incident.setReporter(User.builder().uuid(END_USER).build());
        request.setRequestInfo(requestInfoWithRole("COMPLAINANT"));

        service.prepareCreate(request, MDMS);

        assertNull(incident.getIncidentSubType());
        @SuppressWarnings("unchecked")
        Map<String, Object> details = (Map<String, Object>) incident.getAdditionalDetail();
        assertNull(details.get("subAssetType"));
        assertNull(details.get("rmsAutoGenerated"));
        verify(imRepository).getIncidents(any());
    }

    private static Asset unit(String type) {
        return Asset.builder().assetId(BATTERY).facilityID(FACILITY).assetTypeID(type).parentId(SOLAR)
                .name("Battery").boundaryCode(FACILITY_BOUNDARY + "_" + SOLAR).build();
    }

    private static RequestInfo requestInfoWithRole(String role) {
        org.egov.common.contract.request.User user = new org.egov.common.contract.request.User();
        user.setUuid("33333333-3333-3333-3333-333333333333");
        user.setRoles(List.of(Role.builder().code(role).tenantId(TENANT).build()));
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        return requestInfo;
    }
}
