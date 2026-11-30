package org.egov.im.repository.rowmapper;

import org.egov.im.web.models.ivr.UnregisteredRequestSearchCriteria;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

public class UnregisteredRequestQueryBuilderTest {

    private final UnregisteredRequestQueryBuilder builder = new UnregisteredRequestQueryBuilder();

    @Test
    public void filtersOnlyByTenantAndPagesNewestFirstWhenNothingElseIsSet() {
        List<Object> params = new ArrayList<>();
        UnregisteredRequestSearchCriteria criteria = UnregisteredRequestSearchCriteria.builder()
                .tenantId("livelihood").build();

        String query = builder.getSearchQuery(criteria, null, 20, 40, params);

        assertEquals("SELECT * FROM eg_im_ivr_unregistered_request WHERE tenant_id = ?"
                + " ORDER BY createdtime DESC, id LIMIT ? OFFSET ?", query);
        assertEquals(List.of("livelihood", 20, 40), params);
    }

    @Test
    public void addsEveryFilterThatIsSet() {
        List<Object> params = new ArrayList<>();
        UnregisteredRequestSearchCriteria criteria = UnregisteredRequestSearchCriteria.builder()
                .tenantId("livelihood").callId("call-1").state(" Kerala ").district("Kottayam")
                .status("completed").fromDate(100L).toDate(200L).build();

        String query = builder.getSearchQuery(criteria, "73386", 10, 0, params);

        assertTrue(query.contains("AND call_id = ?"));
        assertTrue(query.contains("AND (phone_number LIKE ? ESCAPE '\\' OR entered_phone_number LIKE ? ESCAPE '\\')"));
        assertTrue(query.contains("AND state ILIKE ? ESCAPE '\\'"));
        assertTrue(query.contains("AND district ILIKE ? ESCAPE '\\'"));
        assertTrue(query.contains("AND status = ?"));
        assertTrue(query.contains("AND createdtime >= ?"));
        assertTrue(query.contains("AND createdtime <= ?"));
        assertEquals(List.of("livelihood", "call-1", "%73386%", "%73386%", "%Kerala%", "%Kottayam%",
                "COMPLETED", 100L, 200L, 10, 0), params);
    }

    @Test
    public void partialMatchTreatsLikeWildcardsTypedByTheUserAsText() {
        assertEquals("%Ker%", UnregisteredRequestQueryBuilder.contains(" Ker "));
        assertEquals("%50\\%\\_off\\\\%", UnregisteredRequestQueryBuilder.contains("50%_off\\"));
    }

    @Test
    public void countQueryUsesTheSameFiltersWithoutPaging() {
        List<Object> params = new ArrayList<>();
        UnregisteredRequestSearchCriteria criteria = UnregisteredRequestSearchCriteria.builder()
                .tenantId("livelihood").state("Kerala").build();

        String query = builder.getCountQuery(criteria, null, params);

        assertTrue(query.startsWith("SELECT COUNT(*) FROM eg_im_ivr_unregistered_request WHERE tenant_id = ?"));
        assertFalse(query.contains("LIMIT"));
        assertEquals(List.of("livelihood", "%Kerala%"), params);
    }
}
