package org.egov.amc.repository.querybuilder;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.amc.config.AMCServiceConfiguration;
import org.egov.amc.web.models.ScheduledVisitSearchCriteria;
import org.egov.amc.web.models.ScheduledVisitSearchRequest;
import org.egov.common.models.core.URLParams;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Component;
import org.springframework.util.CollectionUtils;

import java.util.Collection;
import java.util.List;
import java.util.stream.Collectors;

import static org.egov.amc.util.AmcConstants.DOT;

@Component
@Slf4j
@RequiredArgsConstructor
public class ScheduledVisitQueryBuilder {

    /** The tables every visit query reads; the visit WHERE (filteredQuery) refers to these aliases. */
    private static final String SCHEDULED_VISIT_FROM = "FROM scheduled_visits sv LEFT JOIN amc_configuration ac ON sv.amc_configuration_id = ac.id LEFT JOIN facility f ON sv.facility_id = f.id LEFT JOIN scheduled_visit_assignments sva ON sv.id = sva.scheduled_visit_id " +
            "LEFT JOIN scheduled_visits sv_next ON sv_next.amc_configuration_id = sv.amc_configuration_id AND sv_next.visit_number = sv.visit_number + 1 AND sv_next.is_active ";

    private static final String FETCH_SCHEDULED_VISIT_QUERY = "SELECT sv.id AS sv_visit_id, sv.tenant_id AS sv_tenant_id, sv.amc_configuration_id AS sv_amc_configuration_id, sv.facility_id AS sv_facility_id, " +
            "sv.facility_name AS sv_facility_name, sv.project_id AS sv_project_id, sv.visit_number AS sv_visit_number, sv.scheduled_date AS sv_scheduled_date, sv.actual_visit_date AS sv_actual_visit_date, sv.last_scheduled_visit_date AS sv_last_scheduled_visit_date," +
            " sv.status AS sv_status, sv.is_active AS sv_is_active, sv.visit_report AS sv_visit_report, sv.created_by AS sv_created_by, sv.created_time AS sv_created_time, sv.last_modified_by AS sv_last_modified_by, sv.last_modified_time AS sv_last_modified_time, " +
            // Livelihood (review A4): every persisted visit column is read, so a full-row update never nulls one.
            "sv.additional_details AS sv_additional_details, sv.vendor_id AS sv_vendor_id, sv.first_submission_date AS sv_first_submission_date, " +
            "sv.latest_submission_date AS sv_latest_submission_date, sv.approved_by AS sv_approved_by, " +
            "ac.id AS amc_id, ac.tenant_id AS amc_tenant_id, ac.vendor_id as amc_vendor_id, ac.facility_id as amc_facility_id, ac.project_id as amc_project_id, ac.asset_types as amc_asset_types, ac.duration_months as amc_duration_months, " +
            "ac.visit_frequency_months as amc_visit_frequency_months, ac.configuration_start_date as amc_configuration_start_date, ac.configuration_end_date as amc_configuration_end_date, ac.status AS amc_status, ac.activity_facility_id AS amc_activity_facility_id, ac.additional_details AS amc_additional_details, ac.geography_details AS amc_geography_details, ac.created_by AS amc_created_by," +
            "ac.created_time AS amc_created_time, ac.last_modified_by AS amc_last_modified_by, ac.last_modified_time AS amc_last_modified_time, " +
            "f.id as facility_id, f.facility_name, f.facility_type, f.facility_category, f.facility_subtype, f.facility_ownership, f.facility_region, f.facility_details, f.boundary_code, f.is_active AS facility_is_active, " +
            "f.facility_poc_name, f.facility_poc_phone, f.facility_poc_email, f.facility_status, f.hfr_id, f.nin_id, " +
            "COALESCE(" +
            "        jsonb_agg( " +
            "            jsonb_build_object( " +
            "                'id', sva.id, " +
            "                'tenantId', sva.tenant_id, " +
            "                'scheduledVisitId', sva.scheduled_visit_id, " +
            "                'assignedUser', sva.assigned_user, " +
            "                'isActive', sva.is_active, " +
            "                'createdBy', sva.created_by, " +
            "                'createdTime', sva.created_time, " +
            "                'lastModifiedBy', sva.last_modified_by, " +
            "                'lastModifiedTime', sva.last_modified_time " +
            "            ) " +
            "        ) FILTER (WHERE sva.id IS NOT NULL), " +
            "        '[]'::jsonb " +
            "    ) AS assignments " +
            " " + SCHEDULED_VISIT_FROM;
    private static final String SCHEDULED_VISIT_COUNT_QUERY = "SELECT COUNT(DISTINCT sv.id) " + SCHEDULED_VISIT_FROM;

    private static final String BOUNDARY_CODES_QUERY = "SELECT DISTINCT f.boundary_code AS boundary_code " + SCHEDULED_VISIT_FROM;

    private final String paginationWrapper = "SELECT * FROM " +
            "(SELECT *, DENSE_RANK() OVER (" +
            "ORDER BY " +
            "CASE " +
            "WHEN sv_status IN ('PENDING_APPROVAL', 'PENDING_OTP_APPROVAL') THEN 0 " +
            "WHEN sv_status = 'SCHEDULED' THEN 2 " +
            "ELSE 1 " +
            "END ASC, " +
            "sv_last_modified_time DESC, " +
            "sv_visit_id" +
            ") offset_ " +
            "FROM ({}) result) result_offset " +
            "WHERE offset_ > ? AND offset_ <= ?";

    private final AMCServiceConfiguration config;

    /** True when any of the caller's roles is in amc.search.see.all.roles (case-insensitive). */
    boolean hasSeeAllRole(List<org.egov.common.contract.request.Role> roles) {
        List<String> seeAll = config.getSearchSeeAllRoles();
        if (roles == null || seeAll == null) {
            return false;
        }
        return roles.stream()
                .filter(role -> role != null && role.getCode() != null)
                .anyMatch(role -> seeAll.stream().anyMatch(code -> code.trim().equalsIgnoreCase(role.getCode())));
    }

    /* Add WHERE clause before first condition, ADD and for subsequent conditions. Do not add AND before any condition and after "(" */
    private static void addClauseIfRequired(List<Object> values, StringBuilder queryString) {
        if (values.isEmpty())
            queryString.append(" WHERE ");
        else if (queryString.toString().lastIndexOf("(") != (queryString.toString().trim().length() - 1)) {
            queryString.append(" AND");
        }
    }

    /**
     * Excludes soft-deleted visits, and visits whose AMC configuration was itself soft-deleted,
     * unless includeDeleted is requested. Visits with no configuration link at all are left visible -
     * hiding them would be a silent behaviour change for data that predates the soft delete.
     */
    private void addIsActiveConfigurationCondition(StringBuilder queryBuilder, List<Object> preparedStmtList, Boolean includeDeleted) {
        if (Boolean.TRUE.equals(includeDeleted)) {
            return;
        }
        addClauseIfRequired(preparedStmtList, queryBuilder);
        if (config != null && config.isLivelihoodScheduleEnabled()) {
            // Livelihood (LLD §6.5): turning an AMC off removes its unfinished visits itself; the reports already in
            // review or approved stay visible (and actionable), so only the visit's own flag counts.
            queryBuilder.append(" sv.is_active = true ");
        } else {
            queryBuilder.append(" sv.is_active = true AND (ac.id IS NULL OR ac.is_active = true) ");
        }
    }

    /* Add conditional clause */
    private static void addConditionalClause(List<Object> values, StringBuilder queryString) {
        if (values.isEmpty())
            queryString.append(" WHERE ");
        else {
            queryString.append(" OR ");
        }
    }

    private static void addClause(String tenantId, List<Object> preparedStmtList, StringBuilder queryBuilder) {
        if (StringUtils.isNotBlank(tenantId)) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            if (!tenantId.contains(DOT)) {
                log.debug("Adding state level tenant clause for tenantId: {}", tenantId);
                queryBuilder.append(" sv.tenant_id like ? ");
                preparedStmtList.add(tenantId + '%');
            } else {
                log.debug("Adding city level tenant clause for tenantId: {}", tenantId);
                queryBuilder.append(" sv.tenant_id=? ");
                preparedStmtList.add(tenantId);
            }
        }
    }

    public String getScheduledVisitSearchQuery(ScheduledVisitSearchRequest request, URLParams urlParams, List<Object> preparedStmtList) {
        ScheduledVisitSearchCriteria criteria = request.getSearchCriteria();
        log.trace("Entering getScheduledVisitSearchQuery method, isCountQuery: {}", criteria.isCountQuery());
        //This uses a ternary operator to choose between SCHEDULED_VISIT_COUNT_QUERY or FETCH_FIELDPLAN_QUERY based on the value of isCountQuery.
        String query = criteria.isCountQuery() ? SCHEDULED_VISIT_COUNT_QUERY : FETCH_SCHEDULED_VISIT_QUERY;
        StringBuilder queryBuilder = new StringBuilder(filteredQuery(query, request, urlParams, preparedStmtList));

        if (criteria.isCountQuery()) {
            return queryBuilder.toString();
        }

        String groupBy = " GROUP BY sv.id, sv.tenant_id, sv.amc_configuration_id, sv.facility_id,sv.project_id,  " +
                "    sv.facility_name, sv.visit_number, sv.scheduled_date, sv.actual_visit_date, sv.status, sv.is_active, sv.last_scheduled_visit_date, " +
                "    sv.visit_report, sv.created_by, sv.created_time, sv.last_modified_by, sv.last_modified_time, " +
                "    sv.additional_details, sv.vendor_id, sv.first_submission_date, sv.latest_submission_date, sv.approved_by, " +
                "\n" +
                "    ac.id, ac.tenant_id, ac.vendor_id, ac.facility_id, ac.project_id, " +
                "    ac.asset_types, ac.duration_months, ac.visit_frequency_months, " +
                "    ac.configuration_start_date, ac.configuration_end_date, ac.status, ac.activity_facility_id, " +
                "    ac.additional_details, ac.geography_details, ac.created_by, ac.created_time, ac.last_modified_by, ac.last_modified_time," +
                "    f.id, f.facility_name, f.facility_type, f.facility_category, " +
                "    f.facility_subtype, f.facility_ownership, f.facility_region, " +
                "    f.facility_details, f.boundary_code, f.is_active, " +
                "    f.facility_poc_name, f.facility_poc_phone, f.facility_poc_email, f.facility_status, f.hfr_id, f.nin_id";

        queryBuilder.append(groupBy);

        //Wrap constructed SQL query with where criteria in pagination query
        return addPaginationWrapper(queryBuilder.toString(), preparedStmtList, urlParams.getLimit(), urlParams.getOffset(), criteria.getSortDirection(), criteria);
    }

    /**
     * {@code select} (a SELECT ... + SCHEDULED_VISIT_FROM) followed by the caller's scope and every visit criterion. The
     * visit search, its count and the filter options go through here, so they filter and scope visits the same way.
     */
    private String filteredQuery(String select, ScheduledVisitSearchRequest request, URLParams urlParams, List<Object> preparedStmtList) {
        ScheduledVisitSearchCriteria criteria = request.getSearchCriteria();
        StringBuilder queryBuilder = new StringBuilder(select);
        log.debug("Building scheduled visit search query, tenantId: {}", criteria.getTenantId());

        // Get user info
        var userInfo = request.getRequestInfo().getUserInfo();
        String userUuid = userInfo.getUuid();
        // "isProjectManager" = may see every visit. E4H allowed only PROJECT_MANAGER, which hid every
        // report from reviewers and from the service's own system user; the list is a setting now
        // (amc.search.see.all.roles, default PROJECT_MANAGER, AMC_REVIEWER, SYSTEM_USER).
        boolean isProjectManager = hasSeeAllRole(userInfo.getRoles());

//        if (!isProjectManager) {
//            queryBuilder.append("JOIN project_staff ps ON ps.projectid = prj.id ");
//        }

        addClause(criteria.getTenantId(), preparedStmtList, queryBuilder);
        long nowMillis = System.currentTimeMillis();
        extracted(urlParams.getLastChangedSince(), preparedStmtList, criteria, queryBuilder, nowMillis, userUuid, isProjectManager);

        // Visits of a soft-deleted configuration must disappear with it - otherwise a field agent
        // would keep seeing visits to carry out for a contract that no longer exists. The rows stay in
        // the database (that is the point of the soft delete); they are simply filtered out here.
        // ac.id IS NULL keeps pre-existing visits whose configuration link was lost from vanishing.
        addIsActiveConfigurationCondition(queryBuilder, preparedStmtList, urlParams.getIncludeDeleted());
        return queryBuilder.toString();
    }

    /** The distinct facility codes of the caller's visits that match the criteria: the AMC filter choices. */
    public String getBoundaryCodesQuery(ScheduledVisitSearchRequest request, String tenantId, List<Object> preparedStmtList) {
        URLParams urlParams = URLParams.builder().tenantId(tenantId).includeDeleted(false).build();
        return filteredQuery(BOUNDARY_CODES_QUERY, request, urlParams, preparedStmtList);
    }

    private void extracted(Long lastChangedSince, List<Object> preparedStmtList, ScheduledVisitSearchCriteria criteria, StringBuilder queryBuilder, long nowMillis, String userUuid, boolean isProjectManager) {

        if (!CollectionUtils.isEmpty(criteria.getIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.id IN (").append(createQuery(criteria.getIds())).append(")");
            preparedStmtList.addAll(criteria.getIds());
        }

        if (!CollectionUtils.isEmpty(criteria.getAmcConfigurationIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.amc_configuration_id IN (").append(createQuery(criteria.getAmcConfigurationIds())).append(")");
            preparedStmtList.addAll(criteria.getAmcConfigurationIds());
        }

        if (!CollectionUtils.isEmpty(criteria.getFacilityIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.facility_id IN (").append(createQuery(criteria.getFacilityIds())).append(")");
            preparedStmtList.addAll(criteria.getFacilityIds());
        }

        if (StringUtils.isNotBlank(criteria.getFacilityName())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" LOWER(COALESCE(sv.facility_name, f.facility_name)) LIKE ? ");
            preparedStmtList.add("%" + criteria.getFacilityName().trim().toLowerCase() + "%");
        }

        if (!CollectionUtils.isEmpty(criteria.getProjectsIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.project_id IN (").append(createQuery(criteria.getProjectsIds())).append(")");
            preparedStmtList.addAll(criteria.getProjectsIds());
        }

        // Check if workflowStatuses filter is provided
        if (!CollectionUtils.isEmpty(criteria.getStatuses())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.status IN (");
            String placeholders = criteria.getStatuses().stream().map(ws -> "?").collect(Collectors.joining(", "));
            queryBuilder.append(placeholders).append(") ");
            preparedStmtList.addAll(criteria.getStatuses());
        }

        if (!CollectionUtils.isEmpty(criteria.getVisitNumbers())) {
            List<String> stringList = criteria.getVisitNumbers().stream()
                    .map(String::valueOf)
                    .toList();
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.visit_number IN (").append(createQuery(stringList)).append(")");
            preparedStmtList.addAll(criteria.getVisitNumbers());
        }

        if (criteria.getScheduledDateFrom() != null && criteria.getScheduledDateFrom() != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.scheduled_date >= ? ");
            preparedStmtList.add(criteria.getScheduledDateFrom());
        }

        if (criteria.getScheduledDateTo() != null && criteria.getScheduledDateTo() != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.scheduled_date <= ? ");
            preparedStmtList.add(criteria.getScheduledDateTo());
        }

        if (criteria.getActualDateFrom() != null && criteria.getActualDateFrom() != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.actual_visit_date >= ? ");
            preparedStmtList.add(criteria.getActualDateFrom());
        }

        if (criteria.getActualDateTo() != null && criteria.getActualDateTo() != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.actual_visit_date <= ? ");
            preparedStmtList.add(criteria.getActualDateTo());
        }

        if (!CollectionUtils.isEmpty(criteria.getAssignedUsers())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sva.assigned_user IN (").append(createQuery(criteria.getAssignedUsers())).append(")");
            preparedStmtList.addAll(criteria.getAssignedUsers());
            appendActiveAssignment(queryBuilder);
        }

        if (!CollectionUtils.isEmpty(criteria.getVendorIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(livelihood() ? " sv.vendor_id IN (" : " ac.vendor_id IN (").append(createQuery(criteria.getVendorIds())).append(")");
            preparedStmtList.addAll(criteria.getVendorIds());
        }

        // state/district/block filter on facility.boundary_code rather than
        // amc_configuration.geography_details: geography_details is NULL on every amc_configuration
        // created before that column existed, which silently excluded all those legacy rows from any
        // geography search. facility.boundary_code ("India_<State>_<District>_<Block>_<facilityId>")
        // is always populated, and a state/district/block-level boundary code is always an exact
        // prefix of it, so the same prefix-match helper covers all three levels.
        if (!CollectionUtils.isEmpty(criteria.getStates())) {
            appendBoundaryCodeStartsWithAny(queryBuilder, preparedStmtList, criteria.getStates());
        }
        if (!CollectionUtils.isEmpty(criteria.getDistricts())) {
            appendBoundaryCodeStartsWithAny(queryBuilder, preparedStmtList, criteria.getDistricts());
        }
        if (!CollectionUtils.isEmpty(criteria.getBlocks())) {
            appendBoundaryCodeStartsWithAny(queryBuilder, preparedStmtList, criteria.getBlocks());
        }

        // Delayed/Rejected are mutually-OR'd status filters (a visit is either overdue-but-still-
        // actionable, or terminally rejected, never both) - combined via one parenthesized OR-group,
        // itself ANDed with every other filter category above/below.
        if (Boolean.TRUE.equals(criteria.getDelayed())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" (");
            boolean firstBranch = true;

            if (Boolean.TRUE.equals(criteria.getDelayed())) {
                // Terminal statuses confirmed as EXPIRED (rejected) and APPROVED (completed) only -
                // every other status (e.g. DRAFT, in-review) remains eligible for "Delayed".
                queryBuilder.append(" ( sv.status NOT IN ('EXPIRED','APPROVED') ")
                        .append(" AND sv.scheduled_date < ? ")
                        .append(" AND (sv_next.scheduled_date IS NULL OR sv_next.scheduled_date > ?) ) ");
                preparedStmtList.add(nowMillis);
                preparedStmtList.add(nowMillis);
                firstBranch = false;
            }
//            if (Boolean.TRUE.equals(criteria.getRejected())) {
//                if (!firstBranch) queryBuilder.append(" OR ");
//                queryBuilder.append(" sv.status = 'EXPIRED' ");
//            }
            queryBuilder.append(") ");
        }

        addLivelihoodCriteria(criteria, preparedStmtList, queryBuilder);

        if (lastChangedSince != null && lastChangedSince != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" ( sv.last_modified_time >= ? )");
            preparedStmtList.add(lastChangedSince);
        }

        // Check if not project manager role
        if (!isProjectManager) {
            if (StringUtils.isBlank(userUuid)) {
                throw new CustomException(
                        "INVALID_USER",
                        "User UUID is required to search scheduled visits"
                );
            }

            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sva.assigned_user = ? ");
            preparedStmtList.add(userUuid);
            appendActiveAssignment(queryBuilder);
        }
    }

    /**
     * Livelihood (LLD §6.6): only the visit's active assignee matches, so a replaced field staff stops seeing the
     * upcoming visit. Finished visits keep the assignment they were done under (still active).
     */
    private void appendActiveAssignment(StringBuilder queryBuilder) {
        if (config != null && config.isLivelihoodScheduleEnabled()) {
            queryBuilder.append(" AND sva.is_active = true ");
        }
    }

    // Builds "(starts_with(f.boundary_code, ?) OR ...)" - one literal-prefix check per selected
    // boundary code, OR'd together, so a multi-select state/district/block filter matches ANY of
    // them. starts_with() is used instead of LIKE because boundary codes are made up of literal
    // underscores as level separators, and LIKE treats a bare '_' as its own single-character
    // wildcard - a naive 'LIKE code || '_%'' would match unrelated strings that merely have some
    // other character where the delimiter should be.
    private void appendBoundaryCodeStartsWithAny(StringBuilder queryBuilder, List<Object> preparedStmtList,
                                                  List<String> boundaryCodes) {
        addClauseIfRequired(preparedStmtList, queryBuilder);
        queryBuilder.append(" (");
        for (int i = 0; i < boundaryCodes.size(); i++) {
            if (i > 0) queryBuilder.append(" OR ");
            queryBuilder.append(" starts_with(f.boundary_code, ?) ");
            preparedStmtList.add(boundaryCodes.get(i) + "_");
        }
        queryBuilder.append(") ");
    }

    private boolean livelihood() {
        return config != null && config.isLivelihoodScheduleEnabled();
    }

    /** Livelihood search criteria (LLD §6.9); the service works out slaCutoff and searchPhoneCipher. */
    void addLivelihoodCriteria(ScheduledVisitSearchCriteria criteria, List<Object> preparedStmtList, StringBuilder queryBuilder) {
        if (!livelihood()) {
            return;
        }
        if (StringUtils.isNotBlank(criteria.getApprovedBy())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.approved_by = ? ");
            preparedStmtList.add(criteria.getApprovedBy().trim().toUpperCase());
        }
        if (criteria.getSlaBreached() != null && criteria.getSlaCutoff() != null) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(Boolean.TRUE.equals(criteria.getSlaBreached())
                    ? " (sv.status = 'PENDING_APPROVAL' AND sv.latest_submission_date < ?) "
                    : " (sv.status = 'PENDING_APPROVAL' AND sv.latest_submission_date >= ?) ");
            preparedStmtList.add(criteria.getSlaCutoff());
        }
        if (criteria.getLatestSubmissionFrom() != null && criteria.getLatestSubmissionFrom() != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.latest_submission_date >= ? ");
            preparedStmtList.add(criteria.getLatestSubmissionFrom());
        }
        if (criteria.getLatestSubmissionTo() != null && criteria.getLatestSubmissionTo() != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.latest_submission_date <= ? ");
            preparedStmtList.add(criteria.getLatestSubmissionTo());
        }
        if (StringUtils.isNotBlank(criteria.getSearchText())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            String like = "%" + criteria.getSearchText().trim() + "%";
            queryBuilder.append(" (COALESCE(sv.facility_name, f.facility_name) ILIKE ? ");
            preparedStmtList.add(like);
            // the end user's address (village, block, district, state); EXISTS keeps the GROUP BY and the count as they are
            queryBuilder.append(" OR EXISTS (SELECT 1 FROM facility_address fadr WHERE fadr.id = f.addressid AND fadr.addressline1 ILIKE ?) ");
            preparedStmtList.add(like);
            if (StringUtils.isNotBlank(criteria.getSearchPhoneCipher())) {
                queryBuilder.append(" OR f.facility_poc_phone = ? ");
                preparedStmtList.add(criteria.getSearchPhoneCipher());
            }
            queryBuilder.append(") ");
        }
        if (!CollectionUtils.isEmpty(criteria.getActivityFacilityIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" ac.activity_facility_id IN (").append(createQuery(criteria.getActivityFacilityIds())).append(")");
            preparedStmtList.addAll(criteria.getActivityFacilityIds());
        }
    }

    /**
     * Livelihood order (LLD §6.9): New lists (only SCHEDULED) by due date, soonest first; everything else by last
     * action, newest first; reviewers may ask for latestSubmissionDate; name (end user, A-Z) and place (boundary code:
     * state, district, block) for the mobile list. sort_direction overrides the direction.
     */
    public static String livelihoodOrder(ScheduledVisitSearchCriteria criteria) {
        String by = criteria.getSortBy();
        boolean onlyNew = criteria.getStatuses() != null && !criteria.getStatuses().isEmpty()
                && criteria.getStatuses().stream().allMatch("SCHEDULED"::equals);
        String column;
        String defaultDir;
        if ("latestSubmissionDate".equalsIgnoreCase(by)) {
            column = "sv_latest_submission_date";
            defaultDir = "ASC";
        } else if ("name".equalsIgnoreCase(by)) {
            column = "LOWER(COALESCE(sv_facility_name, facility_name))";
            defaultDir = "ASC";
        } else if ("place".equalsIgnoreCase(by)) {
            column = "boundary_code";
            defaultDir = "ASC";
        } else if ("scheduledDate".equalsIgnoreCase(by) || (by == null && onlyNew)) {
            column = "sv_scheduled_date";
            defaultDir = "ASC";
        } else {
            column = "sv_last_modified_time";
            defaultDir = "DESC";
        }
        String sd = criteria.getSortDirection();
        String dir = "ASC".equalsIgnoreCase(sd) ? "ASC" : "DESC".equalsIgnoreCase(sd) ? "DESC" : defaultDir;
        return column + " " + dir + " NULLS LAST, sv_visit_id";
    }

    private String addPaginationWrapper(String query, List<Object> preparedStmtList, Integer limitParam, Integer offsetParam, String sortDirection) {
        return addPaginationWrapper(query, preparedStmtList, limitParam, offsetParam, sortDirection, null);
    }

    private String addPaginationWrapper(String query, List<Object> preparedStmtList, Integer limitParam, Integer offsetParam, String sortDirection,
                                        ScheduledVisitSearchCriteria criteria) {
        int limit = config.getDefaultLimit();
        int offset = config.getDefaultOffset();
        String direction = "ASC".equalsIgnoreCase(sortDirection) ? "ASC" : "DESC";
        String finalQuery;
        if (criteria != null && livelihood()) {
            finalQuery = ("SELECT * FROM (SELECT *, DENSE_RANK() OVER (ORDER BY " + livelihoodOrder(criteria) + ") offset_ "
                    + "FROM ({}) result) result_offset WHERE offset_ > ? AND offset_ <= ? ORDER BY offset_").replace("{}", query);
        } else {
            finalQuery = String.format(paginationWrapper, direction).replace("{}", query);
        }

        if (limitParam != null) {
            if (limitParam <= config.getMaxLimit())
                limit = limitParam;
            else
                limit = config.getMaxLimit();
        }

        if (offsetParam != null)
            offset = offsetParam;

        preparedStmtList.add(offset);
        preparedStmtList.add(limit + offset);


        return finalQuery;
    }

    /* Returns query to get total projects count based on project search params */
    public String getSearchCountQueryString(ScheduledVisitSearchRequest request, String tenantId, Long lastChangedSince, Boolean includeDeleted, List<Object> preparedStatement) {
        ScheduledVisitSearchCriteria criteria = request.getSearchCriteria();
        criteria.setCountQuery(true);
        URLParams urlParams = URLParams.builder().tenantId(tenantId).includeDeleted(includeDeleted).lastChangedSince(lastChangedSince).build();
        return getScheduledVisitSearchQuery(request, urlParams, preparedStatement);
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
