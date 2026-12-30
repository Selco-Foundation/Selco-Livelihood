package org.egov.inbox.repository.builder.V2;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.inbox.util.MDMSUtil;
import org.egov.inbox.web.model.InboxRequest;
import org.egov.inbox.web.model.InboxSearchCriteria;
import org.egov.inbox.web.model.V2.InboxQueryConfiguration;
import org.egov.inbox.web.model.V2.SearchParam;
import org.egov.inbox.web.model.workflow.ProcessInstanceSearchCriteria;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class InboxQueryBuilderFilterCodesTest {

    private static final String STATE_PATH = "Data.incident.boundary.stateCode.keyword";
    private static final String ASSET_PATH = "Data.incident.assetId.keyword";

    private final ObjectMapper mapper = new ObjectMapper();
    private final InboxQueryBuilder queryBuilder = new InboxQueryBuilder();

    @BeforeEach
    void setUp() {
        InboxQueryConfiguration configuration = new InboxQueryConfiguration();
        configuration.setAllowedSearchCriteria(Arrays.asList(
                param("tenantId", "Data.tenantId.keyword", SearchParam.Operator.EQUAL),
                param("state", STATE_PATH, SearchParam.Operator.SHOULD),
                param("assetId", ASSET_PATH, SearchParam.Operator.EQUAL)));
        MDMSUtil mdmsUtil = new MDMSUtil() {
            @Override
            public InboxQueryConfiguration getConfigFromMDMS(String tenantId, String moduleName) {
                return configuration;
            }
        };
        ReflectionTestUtils.setField(queryBuilder, "mdmsUtil", mdmsUtil);
        ReflectionTestUtils.setField(queryBuilder, "objectMapper", mapper);
    }

    @Test
    void groupsByFacilityAndAssetCodeWithoutReturningTickets() {
        JsonNode query = mapper.valueToTree(queryBuilder.getFilterCodesQuery(request()));

        assertEquals(0, query.get("size").asInt());
        JsonNode composite = query.at("/aggs/filterCodes/composite");
        assertEquals(1000, composite.get("size").asInt());
        assertEquals("Data.incident.boundary.facilityCode.keyword",
                composite.at("/sources/0/facilityCode/terms/field").asText());
        assertEquals("Data.incident.boundaryCode.keyword",
                composite.at("/sources/1/assetCode/terms/field").asText());
        assertTrue(composite.at("/sources/0/facilityCode/terms/missing_bucket").asBoolean());
        assertTrue(composite.at("/sources/1/assetCode/terms/missing_bucket").asBoolean());
        assertFalse(composite.has("after"));
    }

    @Test
    void keepsTheJurisdictionAndVendorAssetScope() {
        String must = mapper.valueToTree(queryBuilder.getFilterCodesQuery(request()))
                .at("/query/bool/must").toString();

        assertTrue(must.contains("\"" + STATE_PATH + "\":[\"INDIA_KARNATAKA\"]"), must);
        assertTrue(must.contains("\"" + ASSET_PATH + "\":[\"Ast/2026/0001\"]"), must);
    }

    @Test
    void filtersByAssetCodeInsideTheVendorAssetScope() {
        InboxRequest request = request();
        request.getInbox().getModuleSearchCriteria()
                .put("assetCodes", Collections.singletonList("SITE_Ast/2026/0001"));

        String must = mapper.valueToTree(queryBuilder.getESQuery(request, false, false))
                .at("/query/bool/must").toString();

        assertTrue(must.contains("\"Data.incident.boundaryCode.keyword\":[\"SITE_Ast/2026/0001\"]"), must);
        assertTrue(must.contains("\"" + ASSET_PATH + "\":[\"Ast/2026/0001\"]"), must);
    }

    @Test
    void continuesAfterTheGivenKey() {
        Map<String, Object> query = queryBuilder.getFilterCodesQuery(request());

        queryBuilder.setFilterCodesAfterKey(query, Collections.singletonMap("facilityCode", "ED/1"));

        assertEquals("ED/1", mapper.valueToTree(query)
                .at("/aggs/filterCodes/composite/after/facilityCode").asText());
    }

    private static SearchParam param(String name, String path, SearchParam.Operator operator) {
        SearchParam param = new SearchParam();
        param.setName(name);
        param.setPath(path);
        param.setOperator(operator);
        return param;
    }

    private static InboxRequest request() {
        ProcessInstanceSearchCriteria process = new ProcessInstanceSearchCriteria();
        process.setTenantId("livelihood");
        process.setModuleName("Incident");
        HashMap<String, Object> module = new HashMap<>();
        module.put("tenantId", "livelihood");
        module.put("assetId", Collections.singletonList("Ast/2026/0001"));
        HashMap<String, Object> jurisdiction = new HashMap<>();
        jurisdiction.put("state", Collections.singletonList("INDIA_KARNATAKA"));

        InboxSearchCriteria inbox = new InboxSearchCriteria();
        inbox.setTenantId("livelihood");
        inbox.setProcessSearchCriteria(process);
        inbox.setModuleSearchCriteria(module);
        inbox.setJurisdictionSearchCriteria(jurisdiction);
        return InboxRequest.builder().inbox(inbox).build();
    }
}
