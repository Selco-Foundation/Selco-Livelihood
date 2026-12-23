package org.egov.activity.repository.querybuilder;

import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.web.models.ActivityFacilitySearchCriteria;
import org.egov.activity.web.models.ActivityFacilitySearchRequest;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.common.models.core.URLParams;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ActivityQueryBuilderTest {

    private static final String SELECT_COLUMNS = "SELECT fa.id as fa_facilityActivityId, fa.tenant_id as fa_tenantId, fa.facility_id as fa_facilityId, fa.activity_id as fa_activityId, "
            + "fa.field_plan_id as fa_fieldPlanId, fa.status as fa_status, fa.conditions_met as fa_conditionsMet, fa.assigned_user as fa_assignedUser, "
            + "fa.additional_details as fa_additionalDetails, fa.scheduled_at as fa_scheduledAt, fa.activated_at as fa_activatedAt, fa.completed_at as fa_completedAt, fa.created_time as fa_createdTime, "
            + "fa.component_type as fa_componentType, fa.component_sequence as fa_componentSequence, fa.solution_id as fa_solutionId, "
            + "fa.last_modified_time as fa_lastModifiedTime, fac.id AS facilityId, fac.tenant_id AS fac_tenantId, fac.facility_category AS fac_facilityCategory, fac.facility_type AS fac_facilityType, "
            + "fac.facility_subtype AS fac_facilitySubtype, fac.facility_name AS fac_facilityName, fac.facility_ownership AS fac_facilityOwnership, fac.facility_region AS fac_facilityRegion, "
            + "fac.addressid, fac.facility_details AS fac_facilityDetails, fac.wf_status AS fac_status, fac.is_active AS fac_isActive, fac.additional_details AS fac_additionalDetails, fac.created_by AS fac_createdBy, "
            + "fac.created_at, fac.updated_by, fac.updated_at, fac.boundary_code AS fac_boundaryCode, ac.name AS activity_type, "
            + "COALESCE(afu.users, ARRAY[]::text[]) AS fa_linkedUsers ";
    private static final String FROM = "from facility_activities fa LEFT JOIN public.facility AS fac ON fa.facility_id = fac.id LEFT JOIN public.activities AS ac ON fa.activity_id = ac.id ";
    private static final String AFU = "LEFT JOIN (SELECT activityfacilityid, array_agg(DISTINCT userid) AS users FROM activity_facility_users WHERE isdeleted = false GROUP BY activityfacilityid) afu ON afu.activityfacilityid = fa.id";

    private final ActivityQueryBuilder builder = new ActivityQueryBuilder(
            ActivityConfiguration.builder().defaultLimit(10).defaultOffset(0).maxLimit(100).build());

    // ---- the split must not change today's SQL (develop f85ee2d1) ----

    @Test
    void fieldStaffSearchIsTodaysSql() {
        List<Object> params = new ArrayList<>();
        String sql = builder.getActivityFacilitySearchQuery(request("FIELD_STAFF", criteria()), page(), params);

        String today = "SELECT * FROM (SELECT *, DENSE_RANK() OVER (ORDER BY fa_lastModifiedTime DESC , fa_facilityactivityid) offset_ FROM ("
                + SELECT_COLUMNS + FROM + AFU
                + " JOIN activity_facility_users fu ON fu.activityfacilityid = fa.id "
                + " WHERE fa.tenant_id like ? AND fa.status IN ( ? ) AND fu.userid = ? AND fa.isdeleted = false "
                + ") result) result_offset WHERE offset_ > ? AND offset_ <= ?";
        assertEquals(norm(today), norm(sql));
        assertEquals(List.of("livelihood%", "ASSIGNED_TO_FIELD_STAFF", "user-1", 0, 10), params);
    }

    @Test
    void managerCountIsTodaysSql() {
        ActivityFacilitySearchCriteria c = criteria();
        c.setCountQuery(true);
        List<Object> params = new ArrayList<>();
        String sql = builder.getActivityFacilitySearchQuery(request("PROJECT_MANAGER", c), page(), params);

        String today = "SELECT COUNT(*) " + FROM + " WHERE fa.tenant_id like ? AND fa.status IN ( ? ) AND fa.isdeleted = false ";
        assertEquals(norm(today), norm(sql));
        assertEquals(List.of("livelihood%", "ASSIGNED_TO_FIELD_STAFF"), params);
    }

    @Test
    void ascendingIsTodaysSql() {
        ActivityFacilitySearchCriteria c = criteria();
        c.setSortDirection("asc");
        String sql = builder.getActivityFacilitySearchQuery(request("PROJECT_MANAGER", c), page(), new ArrayList<>());
        assertTrue(norm(sql).contains(norm("ORDER BY fa_lastModifiedTime ASC , fa_facilityactivityid")));
    }

    // ---- new criteria ----

    @Test
    void searchTextMatchesNameOrAddress() {
        ActivityFacilitySearchCriteria c = criteria();
        c.setSearchText("  Halakurki ");
        List<Object> params = new ArrayList<>();
        String sql = builder.getActivityFacilitySearchQuery(request("PROJECT_MANAGER", c), page(), params);

        assertTrue(norm(sql).contains(norm("( LOWER(fac.facility_name) LIKE ? OR EXISTS (SELECT 1 FROM facility_address fadr "
                + "WHERE fadr.id = fac.addressid AND LOWER(fadr.addressline1) LIKE ?) )")));
        assertEquals(List.of("livelihood%", "ASSIGNED_TO_FIELD_STAFF", "%halakurki%", "%halakurki%", 0, 10), params);
    }

    @Test
    void aPhoneCipherAddsThePhoneBranch() {
        ActivityFacilitySearchCriteria c = criteria();
        c.setSearchText("98450 12345");
        c.setSearchPhoneCipher("691872|abc");
        List<Object> params = new ArrayList<>();
        String sql = builder.getActivityFacilitySearchQuery(request("PROJECT_MANAGER", c), page(), params);

        assertTrue(norm(sql).contains(norm("LOWER(fadr.addressline1) LIKE ?) OR fac.facility_poc_phone = ? )")));
        assertEquals(List.of("livelihood%", "ASSIGNED_TO_FIELD_STAFF", "%98450 12345%", "%98450 12345%", "691872|abc", 0, 10), params);
    }

    @Test
    void noCipherNoPhoneBranch() {
        ActivityFacilitySearchCriteria c = criteria();
        c.setSearchText("Halakurki");
        String sql = builder.getActivityFacilitySearchQuery(request("PROJECT_MANAGER", c), page(), new ArrayList<>());
        assertFalse(sql.contains("facility_poc_phone"));
    }

    @Test
    void districtAndBlockAreBoundaryPrefixes() {
        ActivityFacilitySearchCriteria c = criteria();
        c.setDistrictCodes(List.of("INDIA_KARNATAKA_MYSURU", "INDIA_ASSAM_DARRANG"));
        c.setBlockCodes(List.of("INDIA_KARNATAKA_MYSURU_HUNSUR"));
        List<Object> params = new ArrayList<>();
        String sql = builder.getActivityFacilitySearchQuery(request("PROJECT_MANAGER", c), page(), params);

        assertTrue(norm(sql).contains(norm("AND (starts_with(fac.boundary_code, ?) OR starts_with(fac.boundary_code, ?)) "
                + "AND (starts_with(fac.boundary_code, ?))")));
        assertEquals(List.of("livelihood%", "ASSIGNED_TO_FIELD_STAFF",
                "INDIA_KARNATAKA_MYSURU_", "INDIA_ASSAM_DARRANG_", "INDIA_KARNATAKA_MYSURU_HUNSUR_", 0, 10), params);
    }

    @Test
    void assetNamesUseTheBom() {
        ActivityFacilitySearchCriteria c = criteria();
        c.setAssetNames(List.of("Solar", "Oil Mill-Cold Press-3-HP-AC-20-kgs/hr"));
        List<Object> params = new ArrayList<>();
        String sql = builder.getActivityFacilitySearchQuery(request("PROJECT_MANAGER", c), page(), params);

        assertTrue(norm(sql).contains(norm("EXISTS (SELECT 1 FROM bom b WHERE b.activity_facility_id = fa.id AND b.name IN ( ? , ? ))")));
        assertTrue(params.containsAll(c.getAssetNames()));
    }

    @Test
    void startDateWindowIsOnScheduledAt() {
        ActivityFacilitySearchCriteria c = criteria();
        c.setStartDateFrom(100L);
        c.setStartDateTo(200L);
        List<Object> params = new ArrayList<>();
        String sql = builder.getActivityFacilitySearchQuery(request("PROJECT_MANAGER", c), page(), params);

        assertTrue(norm(sql).contains(norm("AND fa.scheduled_at >= ? AND fa.scheduled_at <= ?")));
        assertEquals(List.of("livelihood%", "ASSIGNED_TO_FIELD_STAFF", 100L, 200L, 0, 10), params);
    }

    @Test
    void newCriteriaAlsoFilterTheCount() {
        ActivityFacilitySearchCriteria c = criteria();
        c.setSearchText("x");
        c.setBlockCodes(List.of("B"));
        c.setCountQuery(true);
        String sql = builder.getActivityFacilitySearchQuery(request("FIELD_STAFF", c), page(), new ArrayList<>());

        assertTrue(sql.startsWith("SELECT COUNT(*)"));
        assertTrue(sql.contains("facility_address") && sql.contains("starts_with"));
        assertFalse(sql.contains("ORDER BY"));
    }

    // ---- sort ----

    @Test
    void sortByPicksTheColumnAndItsDefaultDirection() {
        assertEquals("ORDER BY fa_scheduledAt DESC", orderOf("START_DATE", null));
        assertEquals("ORDER BY fa_scheduledAt ASC", orderOf("start_date", "ASC"));
        assertEquals("ORDER BY LOWER(fac_facilityName) ASC", orderOf("NAME", null));
        assertEquals("ORDER BY LOWER(fac_facilityName) DESC", orderOf("NAME", "desc"));
        assertEquals("ORDER BY fac_boundaryCode ASC", orderOf("PLACE", null));
        assertEquals("ORDER BY fa_lastModifiedTime DESC", orderOf(null, null));
        assertEquals("ORDER BY fa_lastModifiedTime DESC", orderOf("DROP TABLE bom", null));
    }

    private String orderOf(String sortBy, String direction) {
        ActivityFacilitySearchCriteria c = criteria();
        c.setSortBy(sortBy);
        c.setSortDirection(direction);
        String sql = builder.getActivityFacilitySearchQuery(request("PROJECT_MANAGER", c), page(), new ArrayList<>());
        int start = sql.indexOf("ORDER BY");
        return sql.substring(start, sql.indexOf(" ,", start)).trim();
    }

    // ---- summary ----

    @Test
    void fieldStaffSummaryCountsOwnRowsPerStatus() {
        List<Object> params = new ArrayList<>();
        String sql = builder.getStatusSummaryQuery(request("FIELD_STAFF", criteria()), "livelihood", params);

        String want = "SELECT fa.status AS status, COUNT(DISTINCT fa.id) AS total " + FROM
                + " JOIN activity_facility_users fu ON fu.activityfacilityid = fa.id "
                + " WHERE fa.tenant_id like ? AND fa.status IN ( ? ) AND fu.userid = ? AND fa.isdeleted = false GROUP BY fa.status";
        assertEquals(norm(want), norm(sql));
        assertEquals(List.of("livelihood%", "ASSIGNED_TO_FIELD_STAFF", "user-1"), params);
    }

    @Test
    void managerSummaryHasNoUserJoinAndKeepsFilters() {
        ActivityFacilitySearchCriteria c = criteria();
        c.setBlockCodes(List.of("INDIA_KA_UK_SIRSI"));
        List<Object> params = new ArrayList<>();
        String sql = builder.getStatusSummaryQuery(request("PROJECT_MANAGER", c), "livelihood", params);

        assertFalse(norm(sql).contains("activity_facility_users"));
        assertTrue(norm(sql).contains(norm("starts_with(fac.boundary_code, ?)")));
        assertTrue(norm(sql).endsWith(norm("fa.isdeleted = false GROUP BY fa.status")));
        assertEquals(List.of("livelihood%", "ASSIGNED_TO_FIELD_STAFF", "INDIA_KA_UK_SIRSI_"), params);
    }

    // ---- centre list ----

    @Test
    void fieldStaffCentrePageGroupsOwnRowsByFacility() {
        List<Object> params = new ArrayList<>();
        String sql = builder.getCentrePageQuery(request("FIELD_STAFF", criteria()), "livelihood", 5, 10, params);

        String want = "SELECT fa.facility_id AS facility_id " + FROM
                + " JOIN activity_facility_users fu ON fu.activityfacilityid = fa.id "
                + " WHERE fa.tenant_id like ? AND fa.status IN ( ? ) AND fu.userid = ? AND fa.isdeleted = false"
                + " GROUP BY fa.facility_id ORDER BY MAX(fa.last_modified_time) DESC, fa.facility_id LIMIT ? OFFSET ?";
        assertEquals(norm(want), norm(sql));
        assertEquals(List.of("livelihood%", "ASSIGNED_TO_FIELD_STAFF", "user-1", 5, 10), params);
    }

    @Test
    void centrePageSortsByTheCentresValue() {
        ActivityFacilitySearchCriteria c = criteria();
        c.setSortBy("NAME");
        assertTrue(norm(builder.getCentrePageQuery(request("PROJECT_MANAGER", c), "livelihood", 5, 0, new ArrayList<>()))
                .contains(norm("ORDER BY LOWER(MAX(fac.facility_name)) ASC, fa.facility_id")));
        c.setSortBy("PLACE");
        c.setSortDirection("desc");
        assertTrue(norm(builder.getCentrePageQuery(request("PROJECT_MANAGER", c), "livelihood", 5, 0, new ArrayList<>()))
                .contains(norm("ORDER BY MAX(fac.boundary_code) DESC, fa.facility_id")));
    }

    @Test
    void centrePageSizeIsCappedLikeTheSearch() {
        List<Object> params = new ArrayList<>();
        builder.getCentrePageQuery(request("PROJECT_MANAGER", criteria()), "livelihood", 500, null, params);
        assertEquals(List.of(100, 0), params.subList(params.size() - 2, params.size()));
    }

    @Test
    void centreTotalsCountFacilitiesAndRows() {
        List<Object> params = new ArrayList<>();
        String sql = builder.getCentreTotalsQuery(request("PROJECT_MANAGER", criteria()), "livelihood", params);

        String want = "SELECT COUNT(DISTINCT fa.facility_id) AS centres, COUNT(DISTINCT fa.id) AS assets " + FROM
                + " WHERE fa.tenant_id like ? AND fa.status IN ( ? ) AND fa.isdeleted = false ";
        assertEquals(norm(want), norm(sql));
        assertEquals(List.of("livelihood%", "ASSIGNED_TO_FIELD_STAFF"), params);
    }

    @Test
    void assetCountCoversEveryStatusOfThePageFacilities() {
        List<Object> params = new ArrayList<>();
        String sql = builder.getAssetCountQuery(List.of("ED/1", "ED/2"), "livelihood", params);

        String want = "SELECT fa.facility_id AS facility_id, COUNT(*) AS total FROM facility_activities fa"
                + " WHERE fa.tenant_id like ? AND fa.facility_id IN ( ? , ?) AND fa.isdeleted = false GROUP BY fa.facility_id";
        assertEquals(norm(want), norm(sql));
        assertEquals(List.of("livelihood%", "ED/1", "ED/2"), params);
    }

    // ---- filter options ----

    @Test
    void fieldStaffFilterOptionsComeFromOwnRows() {
        List<Object> params = new ArrayList<>();
        String sql = builder.getFilterOptionsQuery(request("FIELD_STAFF", criteria()), "livelihood", params);

        String want = "SELECT DISTINCT fac.boundary_code AS boundary_code, fa.component_type AS component_type, b.name AS asset_name " + FROM
                + " LEFT JOIN bom b ON b.activity_facility_id = fa.id"
                + " JOIN activity_facility_users fu ON fu.activityfacilityid = fa.id "
                + " WHERE fa.tenant_id like ? AND fa.status IN ( ? ) AND fu.userid = ? AND fa.isdeleted = false ";
        assertEquals(norm(want), norm(sql));
        assertEquals(List.of("livelihood%", "ASSIGNED_TO_FIELD_STAFF", "user-1"), params);
    }

    // ---- helpers ----

    private static ActivityFacilitySearchCriteria criteria() {
        return ActivityFacilitySearchCriteria.builder()
                .tenantId("livelihood")
                .statuses(List.of("ASSIGNED_TO_FIELD_STAFF"))
                .build();
    }

    private static ActivityFacilitySearchRequest request(String role, ActivityFacilitySearchCriteria criteria) {
        User user = User.builder().uuid("user-1").roles(List.of(Role.builder().code(role).build())).build();
        return ActivityFacilitySearchRequest.builder()
                .requestInfo(RequestInfo.builder().userInfo(user).build())
                .criteria(criteria)
                .build();
    }

    private static URLParams page() {
        return URLParams.builder().limit(10).offset(0).includeDeleted(false).build();
    }

    /** Same SQL apart from spacing and keyword case. */
    private static String norm(String sql) {
        return sql.replaceAll("\\s+", " ").replace("( ", "(").replace(" )", ")").trim().toLowerCase();
    }
}
