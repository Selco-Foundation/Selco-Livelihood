package org.egov.user.domain.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;

import org.egov.tracer.kafka.CustomKafkaTemplate;
import org.egov.user.domain.model.Role;
import org.egov.user.domain.model.User;
import org.egov.user.domain.model.analytics.AnalyticsUser;
import org.egov.user.domain.model.analytics.UserAnalyticsEvent;
import org.egov.user.domain.service.utils.UserAgentParser;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import lombok.extern.slf4j.Slf4j;

/**
 * Publishes LOGIN_SUCCESS / LOGIN_FAILED events to the user-analytics-event topic.
 * Only users whose roles map to a Livelihood persona (END_USER, VENDOR, PROGRAM_POC) are tracked.
 * Never throws: analytics must not affect login.
 */
@Slf4j
@Service
public class LoginAnalyticsService {

    public static final String EVENT_LOGIN_SUCCESS = "LOGIN_SUCCESS";
    public static final String EVENT_LOGIN_FAILED = "LOGIN_FAILED";

    public static final String REASON_INVALID_CREDENTIALS = "INVALID_CREDENTIALS";
    public static final String REASON_OTP_FAILURE = "OTP_FAILURE";
    public static final String REASON_ACCOUNT_INACTIVE = "ACCOUNT_INACTIVE";
    public static final String REASON_ACCOUNT_LOCKED = "ACCOUNT_LOCKED";
    public static final String REASON_TECHNICAL_ERROR = "TECHNICAL_ERROR";

    private static final String USER_AGENT_HEADER = "User-Agent";
    private static final String MODULE_USER = "USER";
    private static final String ENTITY_TYPE_USER = "USER";

    @Autowired
    private CustomKafkaTemplate<String, Object> kafkaTemplate;

    @Value("${kafka.topics.user.analytics.name}")
    private String userAnalyticsTopic;

    @Value("${user.analytics.enabled:true}")
    private boolean enabled;

    @Value("${user.analytics.application:LIVELIHOOD}")
    private String application;

    @Value("${user.analytics.persona.mapping:}")
    private String personaMapping;

    /** role code -> persona, in priority order (first match wins). */
    private Map<String, String> rolePersona = Collections.emptyMap();

    @PostConstruct
    void init() {
        rolePersona = parsePersonaMapping(personaMapping);
    }

    public void publishLoginSuccess(User user, HttpServletRequest request) {
        publish(EVENT_LOGIN_SUCCESS, null, user, request);
    }

    public void publishLoginFailure(String reason, User user, HttpServletRequest request) {
        publish(EVENT_LOGIN_FAILED, reason, user, request);
    }

    private void publish(String eventType, String failureReason, User user, HttpServletRequest request) {
        if (!enabled) {
            return;
        }
        try {
            if (user == null) {
                log.debug("Skipping {} analytics event: user not resolved", eventType);
                return;
            }
            Map.Entry<String, String> persona = resolvePersona(user.getRoles());
            if (persona == null) {
                log.debug("Skipping {} analytics event: user {} has no tracked persona", eventType, user.getUuid());
                return;
            }
            UserAgentParser.ClientInfo client = UserAgentParser.parse(
                    request != null ? request.getHeader(USER_AGENT_HEADER) : null);

            UserAnalyticsEvent event = UserAnalyticsEvent.builder()
                    .eventId(UUID.randomUUID().toString())
                    .eventType(eventType)
                    .eventTime(Instant.now().toString())
                    .application(application)
                    .user(toAnalyticsUser(user))
                    .systemRole(persona.getKey())
                    .primaryRole(persona.getValue())
                    .userCategory(user.getType() != null ? user.getType().name() : null)
                    .module(MODULE_USER)
                    .entityId(user.getUuid())
                    .entityType(ENTITY_TYPE_USER)
                    .channel(client.getChannel())
                    .deviceType(client.getDeviceType())
                    .os(client.getOs())
                    .browser(client.getBrowser())
                    .failureReason(failureReason)
                    .build();

            kafkaTemplate.send(userAnalyticsTopic, event);
        } catch (Exception e) {
            log.error("Failed to publish {} analytics event", eventType, e);
        }
    }

    /** Returns (matched role code, persona) or null when the user has no tracked role. */
    Map.Entry<String, String> resolvePersona(Set<Role> roles) {
        if (roles == null || roles.isEmpty()) {
            return null;
        }
        Set<String> codes = roles.stream().map(Role::getCode).collect(Collectors.toSet());
        for (Map.Entry<String, String> entry : rolePersona.entrySet()) {
            if (codes.contains(entry.getKey())) {
                return entry;
            }
        }
        return null;
    }

    static Map<String, String> parsePersonaMapping(String mapping) {
        Map<String, String> result = new LinkedHashMap<>();
        if (mapping == null) {
            return result;
        }
        for (String pair : mapping.split(",")) {
            String[] parts = pair.trim().split(":");
            if (parts.length == 2 && !parts[0].trim().isEmpty() && !parts[1].trim().isEmpty()) {
                result.put(parts[0].trim(), parts[1].trim());
            }
        }
        return result;
    }

    private AnalyticsUser toAnalyticsUser(User user) {
        List<AnalyticsUser.AnalyticsRole> roles = new ArrayList<>();
        if (user.getRoles() != null) {
            for (Role role : user.getRoles()) {
                roles.add(AnalyticsUser.AnalyticsRole.builder().code(role.getCode()).tenantId(role.getTenantId()).build());
            }
        }
        return AnalyticsUser.builder()
                .uuid(user.getUuid())
                .userName(user.getUsername())
                .type(user.getType() != null ? user.getType().name() : null)
                .tenantId(user.getTenantId())
                .roles(roles)
                .build();
    }
}
