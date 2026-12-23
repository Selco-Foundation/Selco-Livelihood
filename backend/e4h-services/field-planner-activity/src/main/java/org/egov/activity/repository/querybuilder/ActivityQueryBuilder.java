package org.egov.activity.repository.querybuilder;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.web.models.ActivityFacilitySearchCriteria;
import org.egov.activity.web.models.ActivityFacilitySearchRequest;
import org.egov.activity.web.models.ActivitySearchCriteria;
import org.egov.common.models.core.URLParams;
import org.springframework.stereotype.Component;
import org.springframework.util.CollectionUtils;

import java.util.Collection;
import java.util.Collections;
import java.util.List;

import static org.egov.activity.util.ActivityConstants.*;

@Component
@Slf4j
@RequiredArgsConstructor
public class ActivityQueryBuilder {

    private static final String FETCH_ACTIVITY_DATA_NAME = "SELECT act.id, act.name, act.code, act.sequence_order, act.tenant_id FROM activities act ";

    private static final String FETCH_ACTIVITY_COLUMNS = "SELECT fa.id as fa_facilityActivityId, fa.tenant_id as fa_tenantId, fa.facility_id as fa_facilityId, fa.activity_id as fa_activityId, " +
            "fa.field_plan_id as fa_fieldPlanId, fa.status as fa_status, fa.conditions_met as fa_conditionsMet, fa.assigned_user as fa_assignedUser, " +
            "fa.additional_details as fa_additionalDetails, fa.scheduled_at as fa_scheduledAt, fa.activated_at as fa_activatedAt, fa.completed_at as fa_completedAt, fa.created_time as fa_createdTime, " +
            "fa.component_type as fa_componentType, fa.component_sequence as fa_componentSequence, fa.solution_id as fa_solutionId, " +
            "fa.last_modified_time as fa_lastModifiedTime, fac.id AS facilityId, fac.tenant_id AS fac_tenantId, fac.facility_category AS fac_facilityCategory, fac.facility_type AS fac_facilityType, " +
            "fac.facility_subtype AS fac_facilitySubtype, fac.facility_name AS fac_facilityName, fac.facility_ownership AS fac_facilityOwnership, fac.facility_region AS fac_facilityRegion, " +
            "fac.addressid, fac.facility_details AS fac_facilityDetails, fac.wf_status AS fac_status, fac.is_active AS fac_isActive, fac.additional_details AS fac_additionalDetails, fac.created_by AS fac_createdBy, " +
            "fac.created_at, fac.updated_by, fac.updated_at, fac.boundary_code AS fac_boundaryCode, ac.name AS activity_type, " +
            "COALESCE(afu.users, ARRAY[]::text[]) AS fa_linkedUsers";

    /** FROM part shared by every activity facility search query; each query only differs in its SELECT. */
    private static final String ACTIVITY_FROM = " FROM facility_activities fa LEFT JOIN public.facility AS fac ON fa.facility_id = fac.id LEFT JOIN public.activities AS ac ON fa.activity_id = ac.id";

    private static final String FETCH_ACTIVITY_QUERY = FETCH_ACTIVITY_COLUMNS + ACTIVITY_FROM +
            " LEFT JOIN (SELECT activityfacilityid, array_agg(DISTINCT userid) AS users FROM activity_facility_users WHERE isdeleted = false GROUP BY activityfacilityid) afu ON afu.activityfacilityid = fa.id";

    private static final String STATUS_COUNT_QUERY = "SELECT status, COUNT(*) AS occurrences " +
            "FROM facility_activities fa where fa.status is not null AND fa.isdeleted = false ";
    private static final String FACILITY_ACTIVITY_COUNT_QUERY = "SELECT COUNT(*) " +
            "FROM facility_activities fa where fa.isdeleted = false ";
    private static final String ACTIVITY_COUNT_QUERY = "SELECT COUNT(*)" + ACTIVITY_FROM;

    private static final String STATUS_SUMMARY_QUERY = "SELECT fa.status AS status, COUNT(DISTINCT fa.id) AS total" + ACTIVITY_FROM;

    private static final String CENTRE_TOTALS_QUERY = "SELECT COUNT(DISTINCT fa.facility_id) AS centres, COUNT(DISTINCT fa.id) AS assets" + ACTIVITY_FROM;

    private static final String CENTRE_PAGE_QUERY = "SELECT fa.facility_id AS facility_id" + ACTIVITY_FROM;

    private static final String FILTER_OPTIONS_QUERY = "SELECT DISTINCT fac.boundary_code AS boundary_code, fa.component_type AS component_type, b.name AS asset_name"
            + ACTIVITY_FROM + " LEFT JOIN bom b ON b.activity_facility_id = fa.id";

    private static final String ASSET_COUNT_QUERY = "SELECT fa.facility_id AS facility_id, COUNT(*) AS total FROM facility_activities fa";

    private static final String PAGINATION_WRAPPER_TEMPLATE = "SELECT * FROM " +
            "(SELECT *, DENSE_RANK() OVER (ORDER BY %s %s , fa_facilityactivityid) offset_ FROM " +
            "({})" +
            " result) result_offset " +
            "WHERE offset_ > ? AND offset_ <= ?";

    private final ActivityConfiguration config;

    /* Add WHERE clause before first condition, ADD and for subsequent conditions. Do not add AND before any condition and after "(" */
    private static void addClauseIfRequired(List<Object> values, StringBuilder queryString) {
        if (values.isEmpty())
            queryString.append(" WHERE ");
        else if (queryString.toString().lastIndexOf("(") != (queryString.toString().trim().length() - 1)) {
            queryString.append(" AND");
        }
    }

    private static void addClause(String tenantId, List<Object> preparedStmtList, StringBuilder queryBuilder) {
        if (StringUtils.isNotBlank(tenantId)) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            if (!tenantId.contains(DOT)) {
                log.info("State level tenant");
                queryBuilder.append(" fa.tenant_id like ? ");
                preparedStmtList.add(tenantId + '%');
            } else {
                log.info("City level tenant");
                queryBuilder.append(" fa.tenant_id=? ");
                preparedStmtList.add(tenantId);
            }
        }
    }

    public String getActivityFacilitySearchQuery(ActivityFacilitySearchRequest request, URLParams urlParams, List<Object> preparedStmtList) {
        ActivityFacilitySearchCriteria criteria = request.getCriteria();
        if (criteria.isCountQuery()) {
            return filteredQuery(ACTIVITY_COUNT_QUERY, request, urlParams, preparedStmtList);
        }
        String query = filteredQuery(FETCH_ACTIVITY_QUERY, request, urlParams, preparedStmtList);
        return addPaginationWrapper(query, preparedStmtList, urlParams.getLimit(), urlParams.getOffset(), criteria);
    }

    /**
     * {@code select} (a SELECT ... FROM ... prefix) followed by the caller's scope and every search criterion.
     * All activity facility searches go through here, so they filter and scope rows the same way.
     */
    private String filteredQuery(String select, ActivityFacilitySearchRequest request, URLParams urlParams, List<Object> preparedStmtList) {
        ActivityFacilitySearchCriteria criteria = request.getCriteria();
        StringBuilder queryBuilder = new StringBuilder(select);

        // Get user info
        var userInfo = request.getRequestInfo().getUserInfo();
        String userUuid = userInfo.getUuid();
        boolean isProjectManager = false;
        boolean isEndUserAdmin = false;
        boolean isOrgPlatformAdmin = false;
        boolean isInstallationQcApprover = false;
        if (userInfo.getRoles() != null) {
            isProjectManager = userInfo.getRoles().stream().anyMatch(role -> PROJECT_MANAGER.equalsIgnoreCase(role.getCode()));
            isEndUserAdmin = userInfo.getRoles().stream().anyMatch(role -> END_USER_ADMIN.equalsIgnoreCase(role.getCode()));
            isOrgPlatformAdmin = userInfo.getRoles().stream().anyMatch(role -> ORG_PLATFORM_ADMIN.equalsIgnoreCase(role.getCode()));
            isInstallationQcApprover = userInfo.getRoles().stream().anyMatch(role -> INSTALLATION_REPORT_APPROVER_QC_TEAM.equalsIgnoreCase(role.getCode()));
        }

        if (!isProjectManager && !isEndUserAdmin && !isOrgPlatformAdmin && !isInstallationQcApprover) {
            queryBuilder.append(" JOIN activity_facility_users fu ON fu.activityfacilityid = fa.id ");
        }

        addClause(criteria.getTenantId(), preparedStmtList, queryBuilder);

        extracted(urlParams.getLastChangedSince(), preparedStmtList, criteria, queryBuilder, userUuid, isProjectManager, isEndUserAdmin, isOrgPlatformAdmin, isInstallationQcApprover);

        // Add clause if includeDeleted is true in request parameter
        addIsDeletedCondition(preparedStmtList, queryBuilder, urlParams.getIncludeDeleted());
        return queryBuilder.toString();
    }

    private void extracted(Long lastChangedSince, List<Object> preparedStmtList, ActivityFacilitySearchCriteria activityFacility, StringBuilder queryBuilder, String userUuid, boolean isProjectManager, boolean isEndUserAdmin, boolean isOrgPlatformAdmin, boolean isInstallationQcApprover) {

        if (!CollectionUtils.isEmpty(activityFacility.getIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" fa.id IN (").append(createQuery(activityFacility.getIds())).append(")");
            preparedStmtList.addAll(activityFacility.getIds());
        }

        if (!CollectionUtils.isEmpty(activityFacility.getFieldPlanId())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" fa.field_plan_id IN (").append(createQuery(activityFacility.getFieldPlanId())).append(")");
            preparedStmtList.addAll(activityFacility.getFieldPlanId());
        }

        if (!CollectionUtils.isEmpty(activityFacility.getActivityId())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" fa.activity_id IN (").append(createQuery(activityFacility.getActivityId())).append(")");
            preparedStmtList.addAll(activityFacility.getActivityId());
        }

        if (!CollectionUtils.isEmpty(activityFacility.getActivityCodes())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" ac.code IN (").append(createQuery(activityFacility.getActivityCodes())).append(")");
            preparedStmtList.addAll(activityFacility.getActivityCodes());
        }

        if (!CollectionUtils.isEmpty(activityFacility.getFacilityId())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" fa.facility_id IN (").append(createQuery(activityFacility.getFacilityId())).append(")");
            preparedStmtList.addAll(activityFacility.getFacilityId());
        }

        if (!CollectionUtils.isEmpty(activityFacility.getStatuses())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" fa.status IN (").append(createQuery(activityFacility.getStatuses())).append(")");
            preparedStmtList.addAll(activityFacility.getStatuses());
        }

        if (!CollectionUtils.isEmpty(activityFacility.getComponentTypes())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" fa.component_type IN (").append(createQuery(activityFacility.getComponentTypes())).append(")");
            preparedStmtList.addAll(activityFacility.getComponentTypes());
        }

        if (StringUtils.isNotBlank(activityFacility.getAssignedUserId())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" fa.assigned_user =? ");
            preparedStmtList.add(activityFacility.getAssignedUserId());
        }

        // Check if facility name is provided
        if (StringUtils.isNotBlank(activityFacility.getFacilityName())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" LOWER(fac.facility_name) LIKE ? ");
            preparedStmtList.add("%" + activityFacility.getFacilityName().toLowerCase() + "%");
        }

        if (!CollectionUtils.isEmpty(activityFacility.getBoundaryCodes())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" fac.boundary_code IN (").append(createQuery(activityFacility.getBoundaryCodes())).append(")");
            preparedStmtList.addAll(activityFacility.getBoundaryCodes());
        }

        // Search box: end user (= centre) name, the address the client gave ("Village, Block, District, State"),
        // or the end user's phone (compared in its stored, encrypted form).
        if (StringUtils.isNotBlank(activityFacility.getSearchText())) {
            String text = "%" + activityFacility.getSearchText().trim().toLowerCase() + "%";
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" ( LOWER(fac.facility_name) LIKE ? OR EXISTS (SELECT 1 FROM facility_address fadr WHERE fadr.id = fac.addressid AND LOWER(fadr.addressline1) LIKE ?)");
            preparedStmtList.add(text);
            preparedStmtList.add(text);
            if (StringUtils.isNotBlank(activityFacility.getSearchPhoneCipher())) {
                queryBuilder.append(" OR fac.facility_poc_phone = ?");
                preparedStmtList.add(activityFacility.getSearchPhoneCipher());
            }
            queryBuilder.append(" ) ");
        }

        // District / block filters: a district or block code is a prefix of the facility's own boundary code.
        addBoundaryPrefixFilter(activityFacility.getDistrictCodes(), preparedStmtList, queryBuilder);
        addBoundaryPrefixFilter(activityFacility.getBlockCodes(), preparedStmtList, queryBuilder);

        // Asset filter: the asset name stored on the row's BOM (bom is 1:1 with facility_activities).
        if (!CollectionUtils.isEmpty(activityFacility.getAssetNames())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" EXISTS (SELECT 1 FROM bom b WHERE b.activity_facility_id = fa.id AND b.name IN (")
                    .append(createQuery(activityFacility.getAssetNames())).append(")) ");
            preparedStmtList.addAll(activityFacility.getAssetNames());
        }

        // Start Date = scheduled_at (the field plan start).
        if (activityFacility.getStartDateFrom() != null) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" fa.scheduled_at >= ? ");
            preparedStmtList.add(activityFacility.getStartDateFrom());
        }
        if (activityFacility.getStartDateTo() != null) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" fa.scheduled_at <= ? ");
            preparedStmtList.add(activityFacility.getStartDateTo());
        }

        // Check if not project manager or facility admin role
        if (!isProjectManager && !isEndUserAdmin && !isOrgPlatformAdmin && !isInstallationQcApprover && StringUtils.isNotBlank(userUuid)) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" fu.userid = ? ");
            preparedStmtList.add(userUuid);
        }

        if (lastChangedSince != null && lastChangedSince != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" ( fa.last_modified_time >= ? )");
            preparedStmtList.add(lastChangedSince);
        }
    }

    public String getActivityDataList(ActivitySearchCriteria criteria, List<Object> preparedStmtList) {
        StringBuilder queryBuilder = new StringBuilder(FETCH_ACTIVITY_DATA_NAME);
        if (!CollectionUtils.isEmpty(criteria.getIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" act.id IN (").append(createQuery(criteria.getIds())).append(")");
            preparedStmtList.addAll(criteria.getIds());
        }

        if (!CollectionUtils.isEmpty(criteria.getCode())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" act.code IN (").append(createQuery(criteria.getCode())).append(")");
            preparedStmtList.addAll(criteria.getCode());
        }

        return queryBuilder.toString();
    }

    private void addIsDeletedCondition(List<Object> preparedStmtList, StringBuilder queryBuilder, Boolean includeDeleted) {
        if (!includeDeleted) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" fa.isdeleted = false ");
        }
    }

    /*
     * "(starts_with(fac.boundary_code, ?) OR ...)": the facility is under any of the given boundaries. starts_with,
     * not LIKE, because boundary codes use '_' as the level separator and LIKE reads '_' as a wildcard.
     */
    private static void addBoundaryPrefixFilter(List<String> boundaryCodes, List<Object> preparedStmtList, StringBuilder queryBuilder) {
        if (CollectionUtils.isEmpty(boundaryCodes)) {
            return;
        }
        addClauseIfRequired(preparedStmtList, queryBuilder);
        queryBuilder.append(" (").append(String.join(" OR ", Collections.nCopies(boundaryCodes.size(), "starts_with(fac.boundary_code, ?)"))).append(") ");
        boundaryCodes.forEach(code -> preparedStmtList.add(code + "_"));
    }

    private String addPaginationWrapper(String query, List<Object> preparedStmtList, Integer limitParam, Integer offsetParam, ActivityFacilitySearchCriteria criteria) {
        int limit = pageLimit(limitParam);
        int offset = pageOffset(offsetParam);
        ActivitySort sort = ActivitySort.of(criteria.getSortBy());
        String finalQuery = String.format(PAGINATION_WRAPPER_TEMPLATE, sort.getRowColumn(), sort.direction(criteria.getSortDirection())).replace("{}", query);

        preparedStmtList.add(offset);
        preparedStmtList.add(limit + offset);

        return finalQuery;
    }

    public String getStatusFacilitiesOccurence(String fieldPlanId, List<Object> preparedStmtList) {
        StringBuilder queryBuilder = new StringBuilder(STATUS_COUNT_QUERY);
        if (fieldPlanId != null && !fieldPlanId.isEmpty()) {
            queryBuilder.append(" AND fa.field_plan_id =? ");
            preparedStmtList.add(fieldPlanId);
        }
        queryBuilder.append("GROUP BY status ORDER BY occurrences DESC;");

        return queryBuilder.toString();
    }

    /* Returns query to get the total number of facility activities of a field plan */
    public String getFacilityActivitiesCountQuery(String fieldPlanId, List<Object> preparedStmtList) {
        StringBuilder queryBuilder = new StringBuilder(FACILITY_ACTIVITY_COUNT_QUERY);
        if (fieldPlanId != null && !fieldPlanId.isEmpty()) {
            queryBuilder.append(" AND fa.field_plan_id =? ");
            preparedStmtList.add(fieldPlanId);
        }

        return queryBuilder.toString();
    }

    /* Returns query to get total projects count based on project search params */
    public String getSearchCountQueryString(ActivityFacilitySearchRequest activityFacilities, String tenantId, Long lastChangedSince, Boolean includeDeleted, List<Object> preparedStatement) {
        ActivityFacilitySearchCriteria criteria = activityFacilities.getCriteria();
        criteria.setCountQuery(true);
        URLParams urlParams = URLParams.builder().tenantId(tenantId).includeDeleted(includeDeleted).lastChangedSince(lastChangedSince).build();
        return getActivityFacilitySearchQuery(activityFacilities, urlParams, preparedStatement);
    }

    /** Rows per status, with the same scope and filters as the search, so each total equals that tab's search count. */
    public String getStatusSummaryQuery(ActivityFacilitySearchRequest request, String tenantId, List<Object> preparedStmtList) {
        return filteredQuery(STATUS_SUMMARY_QUERY, request, liveRows(tenantId), preparedStmtList) + " GROUP BY fa.status";
    }

    /** Centres (distinct facilities) and assets (rows) matching the search: the centre list's totals. */
    public String getCentreTotalsQuery(ActivityFacilitySearchRequest request, String tenantId, List<Object> preparedStmtList) {
        return filteredQuery(CENTRE_TOTALS_QUERY, request, liveRows(tenantId), preparedStmtList);
    }

    /** One page of facility ids that have at least one matching row, in the search's sort order. */
    public String getCentrePageQuery(ActivityFacilitySearchRequest request, String tenantId, Integer limit, Integer offset, List<Object> preparedStmtList) {
        ActivityFacilitySearchCriteria criteria = request.getCriteria();
        ActivitySort sort = ActivitySort.of(criteria.getSortBy());
        String query = filteredQuery(CENTRE_PAGE_QUERY, request, liveRows(tenantId), preparedStmtList)
                + " GROUP BY fa.facility_id ORDER BY " + sort.getGroupExpression() + " " + sort.direction(criteria.getSortDirection())
                + ", fa.facility_id LIMIT ? OFFSET ?";
        preparedStmtList.add(pageLimit(limit));
        preparedStmtList.add(pageOffset(offset));
        return query;
    }

    /** Every live asset of each facility, whatever its status: a centre's full asset count. */
    public String getAssetCountQuery(List<String> facilityIds, String tenantId, List<Object> preparedStmtList) {
        StringBuilder queryBuilder = new StringBuilder(ASSET_COUNT_QUERY);
        addClause(tenantId, preparedStmtList, queryBuilder);
        addClauseIfRequired(preparedStmtList, queryBuilder);
        queryBuilder.append(" fa.facility_id IN (").append(createQuery(facilityIds)).append(")");
        preparedStmtList.addAll(facilityIds);
        addIsDeletedCondition(preparedStmtList, queryBuilder, false);
        return queryBuilder.append(" GROUP BY fa.facility_id").toString();
    }

    /** The distinct facility codes and assets behind the caller's rows (BOM is 1:1 with a row): the filter choices. */
    public String getFilterOptionsQuery(ActivityFacilitySearchRequest request, String tenantId, List<Object> preparedStmtList) {
        return filteredQuery(FILTER_OPTIONS_QUERY, request, liveRows(tenantId), preparedStmtList);
    }

    /* Not-deleted rows of the tenant; the aggregate queries take no paging or change-since filter. */
    private static URLParams liveRows(String tenantId) {
        return URLParams.builder().tenantId(tenantId).includeDeleted(false).build();
    }

    /* The requested page size, capped at the configured maximum. */
    private int pageLimit(Integer limitParam) {
        return limitParam == null ? config.getDefaultLimit() : Math.min(limitParam, config.getMaxLimit());
    }

    private int pageOffset(Integer offsetParam) {
        return offsetParam == null ? config.getDefaultOffset() : offsetParam;
    }

    private String createQuery(Collection<String> ids) {
        StringBuilder builder = new StringBuilder();
        int length = ids.size();
        for (int i = 0; i < length; i++) {
            builder.append(" ? ");
            if (i != length - 1) builder.append(",");
        }
        return builder.toString();
    }

}
