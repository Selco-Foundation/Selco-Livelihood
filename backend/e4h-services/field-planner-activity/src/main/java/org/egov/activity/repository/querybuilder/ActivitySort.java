package org.egov.activity.repository.querybuilder;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/**
 * Sort orders of the activity facility search ({@code criteria.sortBy}). The SQL comes only from these constants,
 * never from the request text.
 */
@Getter
@RequiredArgsConstructor
public enum ActivitySort {

    /** Default: last change first. */
    LAST_MODIFIED("fa_lastModifiedTime", "MAX(fa.last_modified_time)", "DESC"),
    /** Start Date = the field plan start (scheduled_at). */
    START_DATE("fa_scheduledAt", "MAX(fa.scheduled_at)", "DESC"),
    /** End user (= centre) name, A-Z. */
    NAME("LOWER(fac_facilityName)", "LOWER(MAX(fac.facility_name))", "ASC"),
    /** Place: the boundary code orders by state, district, block. */
    PLACE("fac_boundaryCode", "MAX(fac.boundary_code)", "ASC");

    /** Column of the inner search query that the pagination wrapper orders by. */
    private final String rowColumn;
    /** The same order for rows grouped by centre (GROUP BY fa.facility_id): the centre's latest or only value. */
    private final String groupExpression;
    private final String defaultDirection;

    /** The sort for a {@code sortBy} value; unknown or blank values keep the default. */
    public static ActivitySort of(String sortBy) {
        if (sortBy != null) {
            for (ActivitySort sort : values()) {
                if (sort.name().equalsIgnoreCase(sortBy.trim())) {
                    return sort;
                }
            }
        }
        return LAST_MODIFIED;
    }

    /** ASC or DESC as asked in {@code sort_direction}, otherwise this sort's default. */
    public String direction(String sortDirection) {
        if ("ASC".equalsIgnoreCase(sortDirection)) {
            return "ASC";
        }
        if ("DESC".equalsIgnoreCase(sortDirection)) {
            return "DESC";
        }
        return defaultDirection;
    }
}
