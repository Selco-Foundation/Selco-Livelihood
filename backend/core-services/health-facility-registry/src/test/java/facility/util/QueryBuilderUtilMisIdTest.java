package facility.util;

import facility.web.models.FacilityBulkSearchCriteria;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class QueryBuilderUtilMisIdTest {

    @Test
    void filtersByMisIdInAdditionalDetails() {
        FacilityBulkSearchCriteria criteria = FacilityBulkSearchCriteria.builder()
                .tenantIds(List.of("livelihood"))
                .misIds(List.of("MIS-1042", "MIS-7"))
                .build();

        QueryBuilderResult result = QueryBuilderUtil.buildBulkWhereClause(criteria, null, List.of(), mobile -> mobile);

        assertTrue(result.getWhereClause().replace(" ", "").contains("fac.additional_details->>'misId'in(?,?)"),
                result.getWhereClause());
        assertTrue(result.getParams().containsAll(List.of("MIS-1042", "MIS-7")));
    }

    @Test
    void noMisIdFilterWhenNoneAreGiven() {
        FacilityBulkSearchCriteria criteria = FacilityBulkSearchCriteria.builder().tenantIds(List.of("livelihood")).build();

        QueryBuilderResult result = QueryBuilderUtil.buildBulkWhereClause(criteria, null, List.of(), mobile -> mobile);

        assertFalse(result.getWhereClause().contains("misId"));
    }
}
