package org.selco.e4h.repository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.tracer.model.CustomException;
import org.selco.e4h.config.UserAnalyticsProperties;
import org.selco.e4h.util.UpdateUtils;
import org.selco.e4h.web.models.analytics.PeriodActivity;
import org.selco.e4h.web.models.analytics.RoleActivity;
import org.selco.e4h.web.models.analytics.VendorActivity;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Repository;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.selco.e4h.util.IMConstants.LIVELIHOOD_INCIDENT;
import static org.selco.e4h.util.UserAnalyticsConstants.ENTRY_CHANNEL_MISSING;
import static org.selco.e4h.util.UserAnalyticsConstants.EVENT_LOGIN_FAILED;
import static org.selco.e4h.util.UserAnalyticsConstants.EVENT_LOGIN_SUCCESS;
import static org.selco.e4h.util.UserAnalyticsConstants.EVENT_TICKET_CREATED;
import static org.selco.e4h.util.UserAnalyticsConstants.EVENT_TICKET_UPDATED;
import static org.selco.e4h.util.UserAnalyticsConstants.PERSONA_VENDOR;
import static org.selco.e4h.util.UserAnalyticsConstants.TRACKED_EVENT_TYPES;

/**
 * Aggregation searches over the {@code user-analytics-report} index, plus the ticket count by entry channel
 * from the Livelihood incident index. Every search is {@code size:0}. User-analytics searches are restricted
 * to the Livelihood application and the tracked event types, so other producers sharing the index (e.g. AMC
 * events) are left out.
 */
@Slf4j
@Repository
@RequiredArgsConstructor
public class UserAnalyticsRepository {

    static final String AGG_BY_TYPE = "by_type";
    static final String AGG_UNIQUE_LOGGED_IN = "unique_logged_in";
    static final String AGG_BY_ROLE = "by_role";
    static final String AGG_USERS = "users";
    static final String AGG_TICKETS = "tickets";
    static final String AGG_LAST_ACTION = "last_action";
    static final String AGG_UNIQUE = "unique";
    static final String AGG_BY_CHANNEL = "by_channel";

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
     * Activity over {@code [from, to)}: platform totals and per persona.
     */
    public PeriodActivity fetchPeriodActivity(Instant from, Instant to) {
        Map<String, Object> aggs = new LinkedHashMap<>(activityAggs());

        Map<String, Object> byRole = terms(properties.getPrimaryRoleField(), 10);
        byRole.put("aggs", activityAggs());
        aggs.put(AGG_BY_ROLE, byRole);

        Map<String, Object> response = search(properties.getIndex(), query(from, to, TRACKED_EVENT_TYPES), aggs);
        Map<String, Object> aggregations = map(response.get("aggregations"));

        PeriodActivity period = new PeriodActivity();
        period.setPlatform(parseActivity(aggregations));
        for (Map<String, Object> bucket : buckets(aggregations.get(AGG_BY_ROLE))) {
            period.getByRole().put(String.valueOf(bucket.get("key")), parseActivity(bucket));
        }
        return period;
    }

    /**
     * Uuids of every user with a successful login in {@code [from, to)}.
     */
    public Set<String> fetchLoggedInUsers(Instant from, Instant to) {
        Set<String> uuids = new HashSet<>();
        for (Map<String, Object> bucket : compositeByUser(query(from, to, List.of(EVENT_LOGIN_SUCCESS)), null)) {
            uuids.add(String.valueOf(map(bucket.get("key")).get(AGG_USERS)));
        }
        return uuids;
    }

    /**
     * Ticket update actions per vendor user over {@code [from, to)}. Names are left to the caller.
     */
    public List<VendorActivity> fetchVendorActivity(Instant from, Instant to) {
        Map<String, Object> query = query(from, to, List.of(EVENT_TICKET_UPDATED),
                term(properties.getPrimaryRoleField(), PERSONA_VENDOR));
        Map<String, Object> subAggs = new LinkedHashMap<>();
        subAggs.put(AGG_TICKETS, cardinality(properties.getEntityIdField()));
        subAggs.put(AGG_LAST_ACTION, Map.of("max", Map.of("field", properties.getEventTimeField())));

        List<VendorActivity> vendors = new ArrayList<>();
        for (Map<String, Object> bucket : compositeByUser(query, subAggs)) {
            Object lastAction = map(bucket.get(AGG_LAST_ACTION)).get("value");
            vendors.add(VendorActivity.builder()
                    .uuid(String.valueOf(map(bucket.get("key")).get(AGG_USERS)))
                    .actions(docCount(bucket))
                    .tickets(value(bucket.get(AGG_TICKETS)))
                    .lastAction(lastAction instanceof Number epochMillis ? Instant.ofEpochMilli(epochMillis.longValue()) : null)
                    .build());
        }
        return vendors;
    }

    /**
     * Livelihood tickets created in {@code [from, to)} per incident entry channel, whoever raised them.
     * Tickets without an entry channel are counted under {@code NOT_RECORDED}.
     */
    public Map<String, Long> fetchTicketsBySource(Instant from, Instant to) {
        Map<String, Object> range = new LinkedHashMap<>();
        range.put("gte", from.toEpochMilli());
        range.put("lt", to.toEpochMilli());
        List<Object> filters = List.of(
                term(properties.getIncidentBusinessServiceField(), LIVELIHOOD_INCIDENT),
                Map.of("range", Map.of(properties.getIncidentCreatedTimeField(), range)));

        Map<String, Object> channelTerms = new LinkedHashMap<>();
        channelTerms.put("field", properties.getIncidentEntryChannelField());
        channelTerms.put("size", TERMS_SIZE);
        channelTerms.put("missing", ENTRY_CHANNEL_MISSING);

        Map<String, Object> response = search(properties.getIncidentIndex(), Map.of("bool", Map.of("filter", filters)),
                Map.of(AGG_BY_CHANNEL, Map.of("terms", channelTerms)));
        return termCounts(map(response.get("aggregations")).get(AGG_BY_CHANNEL));
    }

    /** Every per-user bucket of the query, paged through a composite aggregation on the user uuid. */
    private List<Map<String, Object>> compositeByUser(Map<String, Object> query, Map<String, Object> subAggs) {
        List<Map<String, Object>> all = new ArrayList<>();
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
            if (subAggs != null) {
                users.put("aggs", subAggs);
            }

            Map<String, Object> response = search(properties.getIndex(), query, Map.of(AGG_USERS, users));
            Map<String, Object> usersAgg = map(map(response.get("aggregations")).get(AGG_USERS));
            List<Map<String, Object>> page = buckets(usersAgg);
            page.stream().filter(bucket -> map(bucket.get("key")).get(AGG_USERS) != null).forEach(all::add);
            afterKey = page.isEmpty() ? null : nullableMap(usersAgg.get("after_key"));
        } while (afterKey != null);
        return all;
    }

    /** Sub-aggregations shared by the platform level and each persona bucket. */
    private Map<String, Object> activityAggs() {
        Map<String, Object> aggs = new LinkedHashMap<>();
        aggs.put(AGG_BY_TYPE, terms(properties.getEventTypeField(), 10));
        aggs.put(AGG_UNIQUE_LOGGED_IN, filtered(term(properties.getEventTypeField(), EVENT_LOGIN_SUCCESS),
                Map.of(AGG_UNIQUE, cardinality(properties.getUserUuidField()))));
        return aggs;
    }

    private RoleActivity parseActivity(Map<String, Object> aggs) {
        RoleActivity activity = new RoleActivity();
        Map<String, Long> byType = termCounts(aggs.get(AGG_BY_TYPE));
        activity.setLogins(byType.getOrDefault(EVENT_LOGIN_SUCCESS, 0L));
        activity.setFailedLogins(byType.getOrDefault(EVENT_LOGIN_FAILED, 0L));
        activity.setTicketsCreated(byType.getOrDefault(EVENT_TICKET_CREATED, 0L));
        activity.setTicketUpdates(byType.getOrDefault(EVENT_TICKET_UPDATED, 0L));
        activity.setUniqueLoggedIn(value(map(aggs.get(AGG_UNIQUE_LOGGED_IN)).get(AGG_UNIQUE)));
        return activity;
    }

    Map<String, Object> query(Instant from, Instant to, List<String> eventTypes, Object... extraFilters) {
        Map<String, Object> range = new LinkedHashMap<>();
        range.put("gte", from.toString());
        range.put("lt", to.toString());

        List<Object> filters = new ArrayList<>();
        filters.add(Map.of("terms", Map.of(properties.getEventTypeField(), eventTypes)));
        filters.add(term(properties.getApplicationField(), properties.getApplication()));
        filters.add(Map.of("range", Map.of(properties.getEventTimeField(), range)));
        filters.addAll(List.of(extraFilters));
        return Map.of("bool", Map.of("filter", filters));
    }

    @SuppressWarnings("unchecked")
    Map<String, Object> search(String index, Map<String, Object> query, Map<String, Object> aggs) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("size", 0);
        body.put("query", query);
        body.put("aggs", aggs);

        String url = esHost + ":" + esPort + "/" + index + "/_search";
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
            log.error("User analytics: Elasticsearch search on {} failed", index, e);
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
