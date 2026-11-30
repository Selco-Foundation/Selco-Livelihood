package org.egov.im.repository.rowmapper;

import org.apache.commons.lang3.StringUtils;
import org.egov.im.web.models.ivr.UnregisteredRequestSearchCriteria;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class UnregisteredRequestQueryBuilder {

    private static final String TABLE = "eg_im_ivr_unregistered_request";

    private static final String SELECT_QUERY = "SELECT * FROM " + TABLE + " WHERE tenant_id = ?";

    private static final String COUNT_QUERY = "SELECT COUNT(*) FROM " + TABLE + " WHERE tenant_id = ?";

    /**
     * Page of rows matching the criteria, newest first.
     * The caller passes the limit and offset already defaulted and capped.
     */
    public String getSearchQuery(UnregisteredRequestSearchCriteria criteria, String phoneNumber,
                                 int limit, int offset, List<Object> preparedStmtList) {
        StringBuilder query = new StringBuilder(SELECT_QUERY);
        appendFilters(query, criteria, phoneNumber, preparedStmtList);
        query.append(" ORDER BY createdtime DESC, id LIMIT ? OFFSET ?");
        preparedStmtList.add(limit);
        preparedStmtList.add(offset);
        return query.toString();
    }

    public String getCountQuery(UnregisteredRequestSearchCriteria criteria, String phoneNumber,
                                List<Object> preparedStmtList) {
        StringBuilder query = new StringBuilder(COUNT_QUERY);
        appendFilters(query, criteria, phoneNumber, preparedStmtList);
        return query.toString();
    }

    private void appendFilters(StringBuilder query, UnregisteredRequestSearchCriteria criteria,
                               String phoneNumber, List<Object> preparedStmtList) {
        preparedStmtList.add(criteria.getTenantId());

        if (StringUtils.isNotBlank(criteria.getCallId())) {
            query.append(" AND call_id = ?");
            preparedStmtList.add(criteria.getCallId().trim());
        }
        if (StringUtils.isNotBlank(phoneNumber)) {
            query.append(" AND (phone_number LIKE ? ESCAPE '\\' OR entered_phone_number LIKE ? ESCAPE '\\')");
            preparedStmtList.add(contains(phoneNumber));
            preparedStmtList.add(contains(phoneNumber));
        }
        if (StringUtils.isNotBlank(criteria.getState())) {
            query.append(" AND state ILIKE ? ESCAPE '\\'");
            preparedStmtList.add(contains(criteria.getState()));
        }
        if (StringUtils.isNotBlank(criteria.getDistrict())) {
            query.append(" AND district ILIKE ? ESCAPE '\\'");
            preparedStmtList.add(contains(criteria.getDistrict()));
        }
        if (StringUtils.isNotBlank(criteria.getStatus())) {
            query.append(" AND status = ?");
            preparedStmtList.add(criteria.getStatus().trim().toUpperCase());
        }
        if (criteria.getFromDate() != null) {
            query.append(" AND createdtime >= ?");
            preparedStmtList.add(criteria.getFromDate());
        }
        if (criteria.getToDate() != null) {
            query.append(" AND createdtime <= ?");
            preparedStmtList.add(criteria.getToDate());
        }
    }

    /** LIKE pattern matching the text anywhere; %, _ and \ typed by the user are matched literally. */
    static String contains(String text) {
        String escaped = text.trim()
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
    }
}
