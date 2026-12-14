package org.selco.e4h.repository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.tracer.model.CustomException;
import org.selco.e4h.config.UserAnalyticsProperties;
import org.selco.e4h.util.UpdateUtils;
import org.selco.e4h.web.models.analytics.DailyActivity;
import org.selco.e4h.web.models.analytics.PeriodActivity;
import org.selco.e4h.web.models.analytics.RoleActivity;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Repository;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import static org.selco.e4h.util.UserAnalyticsConstants.ACTION_CREATE;
import static org.selco.e4h.util.UserAnalyticsConstants.EVENT_INCIDENT_ACTION;
import static org.selco.e4h.util.UserAnalyticsConstants.EVENT_LOGIN_FAILED;
import static org.selco.e4h.util.UserAnalyticsConstants.EVENT_LOGIN_SUCCESS;
import static org.selco.e4h.util.UserAnalyticsConstants.TRACKED_EVENT_TYPES;

/**
 * Aggregation searches over the {@code user-analytics-report} index. Every search is {@code size:0} and
 * restricted to the Livelihood application and the tracked event types, so other producers sharing the
 * index (e.g. AMC events) are left out.
 */
@Slf4j
@Repository
@RequiredArgsConstructor
public class UserAnalyticsRepository {

    static final String AGG_BY_TYPE = "by_type";
    static final String AGG_UNIQUE_LOGGED_IN = "unique_logged_in";
    static final String AGG_ACTIVE_USERS = "active_users";
    static final String AGG_TICKETS = "tickets";
    static final String AGG_BY_ROLE = "by_role";
    static final String AGG_DEVICES = "devices";
    static final String AGG_FAILURES = "failures";
    static final String AGG_ACTIONS = "actions";
    static final String AGG_DAILY = "daily";
    static final String AGG_USERS = "users";
    static final String AGG_LAST_LOGIN = "last_login";
    static final String AGG_UNIQUE = "unique";
    static final String AGG_BY_VALUE = "by_value";

    /** Key of the platform-wide total in {@link #fetchActiveUsersByRole}. */
    public static final String TOTAL_KEY = "_total";

    private static final int CARDINALITY_PRECISION = 40000;
    private static final int TERMS_SIZE = 100;

    private final RestTemplate restTemplate;
    private final UpdateUtils updateUtils;
    private final UserAnalyticsProperties properties;

    @Value("${egov.indexer.es.host.name}")
    private String esHost;

    @Value("${egov.indexer.es.port.no}")
    private int esPort;

    /**
     * Activity over {@code [from, to)}: totals, per persona and per day (days in {@code zone}).
     */
    public PeriodActivity fetchPeriodActivity(Instant from, Instant to, ZoneId zone) {
        Map<String, Object> aggs = new LinkedHashMap<>(activityAggs(zone));

        Map<String, Object> byRole = terms(properties.getPrimaryRoleField(), 10);
        byRole.put("aggs", activityAggs(zone));
        aggs.put(AGG_BY_ROLE, byRole);

        Map<String, Object> response = search(query(from, to, TRACKED_EVENT_TYPES), aggs);
        Map<String, Object> aggregations = map(response.get("aggregations"));

        PeriodActivity period = new PeriodActivity();
        period.setPlatform(parseActivity(aggregations, zone));
        for (Map<String, Object> bucket : buckets(aggregations.get(AGG_BY_ROLE))) {
            period.getByRole().put(String.valueOf(bucket.get("key")), parseActivity(bucket, zone));
        }
        period.setDaily(parseDaily(aggregations, zone));
        return period;
    }

    /**
     * Distinct active users over {@code [from, to)}, per persona, plus the platform total under {@link #TOTAL_KEY}.
     */
    public Map<String, Long> fetchActiveUsersByRole(Instant from, Instant to) {
        Map<String, Object> aggs = new LinkedHashMap<>();
        aggs.put(AGG_ACTIVE_USERS, cardinality(properties.getUserUuidField()));
        Map<String, Object> byRole = terms(properties.getPrimaryRoleField(), 10);
        byRole.put("aggs", Map.of(AGG_ACTIVE_USERS, cardinality(properties.getUserUuidField())));
        aggs.put(AGG_BY_ROLE, byRole);

        Map<String, Object> aggregations = map(search(query(from, to, TRACKED_EVENT_TYPES), aggs).get("aggregations"));

        Map<String, Long> result = new HashMap<>();
        result.put(TOTAL_KEY, value(aggregations.get(AGG_ACTIVE_USERS)));
        for (Map<String, Object> bucket : buckets(aggregations.get(AGG_BY_ROLE))) {
            result.put(String.valueOf(bucket.get("key")), value(bucket.get(AGG_ACTIVE_USERS)));
        }
        return result;
    }

    /**
     * Last successful login before {@code to} of every user that ever logged in, paged through a composite
     * aggregation on the user uuid.
     */
    public Map<String, Instant> fetchLastLogins(Instant to) {
        Map<String, Instant> lastLogins = new HashMap<>();
        Map<String, Object> afterKey = null;
        do {
            Map<String, Object> composite = new LinkedHashMap<>();
            composite.put("size", properties.getCompositePageSize());
            composite.put("sources", List.of(Map.of(AGG_USERS, Map.of("terms", Map.of("field", properties.getUserUuidField())))));
            if (afterKey != null) {
                composite.put("after", afterKey);
            }
            Map<String, Object> users = new LinkedHashMap<>();
            users.put("composite", composite);
            users.put("aggs", Map.of(AGG_LAST_LOGIN, Map.of("max", Map.of("field", properties.getEventTimeField()))));

            Map<String, Object> response = search(query(null, to, List.of(EVENT_LOGIN_SUCCESS)), Map.of(AGG_USERS, users));
            Map<String, Object> usersAgg = map(map(response.get("aggregations")).get(AGG_USERS));
            List<Map<String, Object>> buckets = buckets(usersAgg);
            for (Map<String, Object> bucket : buckets) {
                Object uuid = map(bucket.get("key")).get(AGG_USERS);
                Object max = map(bucket.get(AGG_LAST_LOGIN)).get("value");
                if (uuid != null && max instanceof Number epochMillis) {
                    lastLogins.put(String.valueOf(uuid), Instant.ofEpochMilli(epochMillis.longValue()));
                }
            }
            afterKey = buckets.isEmpty() ? null : nullableMap(usersAgg.get("after_key"));
        } while (afterKey != null);
        return lastLogins;
    }

    /** Sub-aggregations shared by the platform level and each persona bucket. */
    private Map<String, Object> activityAggs(ZoneId zone) {
        String uuid = properties.getUserUuidField();
        Map<String, Object> aggs = new LinkedHashMap<>();
        aggs.put(AGG_BY_TYPE, terms(properties.getEventTypeField(), 10));
        aggs.put(AGG_UNIQUE_LOGGED_IN, filtered(term(properties.getEventTypeField(), EVENT_LOGIN_SUCCESS),
                Map.of(AGG_UNIQUE, cardinality(uuid))));
        aggs.put(AGG_ACTIVE_USERS, cardinality(uuid));
        aggs.put(AGG_TICKETS, Map.of("filter", term(properties.getActionField(), ACTION_CREATE)));

        Map<String, Object> deviceTerms = terms(properties.getDeviceTypeField(), 10);
        deviceTerms.put("aggs", Map.of(AGG_UNIQUE, cardinality(uuid)));
        aggs.put(AGG_DEVICES, filtered(term(properties.getEventTypeField(), EVENT_LOGIN_SUCCESS), Map.of(AGG_BY_VALUE, deviceTerms)));
        aggs.put(AGG_FAILURES, filtered(term(properties.getEventTypeField(), EVENT_LOGIN_FAILED),
                Map.of(AGG_BY_VALUE, terms(properties.getFailureReasonField(), TERMS_SIZE))));
        aggs.put(AGG_ACTIONS, filtered(term(properties.getEventTypeField(), EVENT_INCIDENT_ACTION),
                Map.of(AGG_BY_VALUE, terms(properties.getActionField(), TERMS_SIZE))));

        Map<String, Object> histogram = new LinkedHashMap<>();
        histogram.put("field", properties.getEventTimeField());
        histogram.put("calendar_interval", "day");
        histogram.put("time_zone", zone.getId());
        histogram.put("min_doc_count", 1);
        Map<String, Object> dailyAggs = new LinkedHashMap<>();
        dailyAggs.put(AGG_ACTIVE_USERS, cardinality(uuid));
        dailyAggs.put(AGG_BY_TYPE, terms(properties.getEventTypeField(), 10));
        dailyAggs.put(AGG_TICKETS, Map.of("filter", term(properties.getActionField(), ACTION_CREATE)));
        Map<String, Object> daily = new LinkedHashMap<>();
        daily.put("date_histogram", histogram);
        daily.put("aggs", dailyAggs);
        aggs.put(AGG_DAILY, daily);
        return aggs;
    }

    private RoleActivity parseActivity(Map<String, Object> aggs, ZoneId zone) {
        RoleActivity activity = new RoleActivity();
        Map<String, Long> byType = termCounts(aggs.get(AGG_BY_TYPE));
        activity.setLogins(byType.getOrDefault(EVENT_LOGIN_SUCCESS, 0L));
        activity.setFailedLogins(byType.getOrDefault(EVENT_LOGIN_FAILED, 0L));
        activity.setIncidentActions(byType.getOrDefault(EVENT_INCIDENT_ACTION, 0L));
        activity.setUniqueLoggedIn(value(map(aggs.get(AGG_UNIQUE_LOGGED_IN)).get(AGG_UNIQUE)));
        activity.setActiveUsers(value(aggs.get(AGG_ACTIVE_USERS)));
        activity.setTicketsRaised(docCount(aggs.get(AGG_TICKETS)));

        for (Map<String, Object> bucket : buckets(map(aggs.get(AGG_DEVICES)).get(AGG_BY_VALUE))) {
            activity.getUsersByDevice().put(String.valueOf(bucket.get("key")), value(bucket.get(AGG_UNIQUE)));
        }
        activity.setFailuresByReason(termCounts(map(aggs.get(AGG_FAILURES)).get(AGG_BY_VALUE)));
        activity.setActionsByAction(termCounts(map(aggs.get(AGG_ACTIONS)).get(AGG_BY_VALUE)));
        for (Map<String, Object> bucket : buckets(aggs.get(AGG_DAILY))) {
            activity.getDailyActiveUsers().put(day(bucket, zone), value(bucket.get(AGG_ACTIVE_USERS)));
        }
        return activity;
    }

    private Map<LocalDate, DailyActivity> parseDaily(Map<String, Object> aggs, ZoneId zone) {
        Map<LocalDate, DailyActivity> daily = new TreeMap<>();
        for (Map<String, Object> bucket : buckets(aggs.get(AGG_DAILY))) {
            Map<String, Long> byType = termCounts(bucket.get(AGG_BY_TYPE));
            DailyActivity day = new DailyActivity();
            day.setDate(day(bucket, zone));
            day.setLogins(byType.getOrDefault(EVENT_LOGIN_SUCCESS, 0L));
            day.setFailedLogins(byType.getOrDefault(EVENT_LOGIN_FAILED, 0L));
            day.setIncidentActions(byType.getOrDefault(EVENT_INCIDENT_ACTION, 0L));
            day.setActiveUsers(value(bucket.get(AGG_ACTIVE_USERS)));
            day.setTicketsRaised(docCount(bucket.get(AGG_TICKETS)));
            daily.put(day.getDate(), day);
        }
        return daily;
    }

    Map<String, Object> query(Instant from, Instant to, List<String> eventTypes) {
        Map<String, Object> range = new LinkedHashMap<>();
        if (from != null) {
            range.put("gte", from.toString());
        }
        range.put("lt", to.toString());

        List<Object> filters = new ArrayList<>();
        filters.add(Map.of("terms", Map.of(properties.getEventTypeField(), eventTypes)));
        filters.add(term(properties.getApplicationField(), properties.getApplication()));
        filters.add(Map.of("range", Map.of(properties.getEventTimeField(), range)));
        return Map.of("bool", Map.of("filter", filters));
    }

    @SuppressWarnings("unchecked")
    Map<String, Object> search(Map<String, Object> query, Map<String, Object> aggs) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("size", 0);
        body.put("query", query);
        body.put("aggs", aggs);

        String url = esHost + ":" + esPort + "/" + properties.getIndex() + "/_search";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.add("Authorization", updateUtils.getESEncodedCredentials());
        try {
            Map<String, Object> response = restTemplate.postForObject(url, new HttpEntity<>(body, headers), Map.class);
            if (response == null) {
                throw new CustomException("USER_ANALYTICS_ES_ERROR", "Empty response from Elasticsearch");
            }
            return response;
        } catch (CustomException e) {
            throw e;
        } catch (Exception e) {
            log.error("User analytics: Elasticsearch search on {} failed", properties.getIndex(), e);
            throw new CustomException("USER_ANALYTICS_ES_ERROR", "Failed to query user analytics: " + e.getMessage());
        }
    }

    private static Map<String, Object> term(String field, Object value) {
        return Map.of("term", Map.of(field, value));
    }

    private static Map<String, Object> terms(String field, int size) {
        Map<String, Object> terms = new LinkedHashMap<>();
        terms.put("terms", Map.of("field", field, "size", size));
        return terms;
    }

    private static Map<String, Object> cardinality(String field) {
        return Map.of("cardinality", Map.of("field", field, "precision_threshold", CARDINALITY_PRECISION));
    }

    private static Map<String, Object> filtered(Map<String, Object> filter, Map<String, Object> aggs) {
        Map<String, Object> agg = new LinkedHashMap<>();
        agg.put("filter", filter);
        agg.put("aggs", aggs);
        return agg;
    }

    private static LocalDate day(Map<String, Object> bucket, ZoneId zone) {
        return Instant.ofEpochMilli(((Number) bucket.get("key")).longValue()).atZone(zone).toLocalDate();
    }

    private static Map<String, Long> termCounts(Object agg) {
        Map<String, Long> counts = new LinkedHashMap<>();
        for (Map<String, Object> bucket : buckets(agg)) {
            counts.put(String.valueOf(bucket.get("key")), docCount(bucket));
        }
        return counts;
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> buckets(Object agg) {
        Object buckets = map(agg).get("buckets");
        return buckets instanceof List<?> list ? (List<Map<String, Object>>) list : Collections.emptyList();
    }

    private static long value(Object agg) {
        Object value = map(agg).get("value");
        return value instanceof Number number ? number.longValue() : 0L;
    }

    private static long docCount(Object agg) {
        Object count = map(agg).get("doc_count");
        return count instanceof Number number ? number.longValue() : 0L;
    }

    private static Map<String, Object> map(Object value) {
        Map<String, Object> map = nullableMap(value);
        return map != null ? map : Collections.emptyMap();
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> nullableMap(Object value) {
        return value instanceof Map<?, ?> map ? (Map<String, Object>) map : null;
    }
}
