package org.egov.im.service;

import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.im.config.IMConfiguration;
import org.egov.im.producer.Producer;
import org.egov.im.util.UserAgentParser;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.UserAnalyticsEvent;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Publishes a TICKET_CREATED / TICKET_UPDATED user-analytics event for every incident create / workflow action taken by
 * a Livelihood END_USER, VENDOR or PROGRAM_POC. Other actors (SYSTEM, RMS, IVR, admins) are skipped.
 * Never throws: analytics must not affect incident processing.
 */
@Slf4j
@Service
public class UserAnalyticsService {

    public static final String EVENT_TICKET_CREATED = "TICKET_CREATED";
    public static final String EVENT_TICKET_UPDATED = "TICKET_UPDATED";
    public static final String ACTION_CREATE = "CREATE";

    private static final String MODULE_IM = "IM";
    private static final String ENTITY_TYPE_INCIDENT = "INCIDENT";
    private static final String USER_AGENT_HEADER = "User-Agent";
    private static final String SYSTEM_USER_TYPE = "SYSTEM";
    private static final String SYSTEM_USER_ROLE = "SYSTEM_USER";

    private final Producer producer;
    private final IMConfiguration config;

    /** role code -> persona, in priority order (first match wins). */
    private Map<String, String> rolePersona = Collections.emptyMap();

    public UserAnalyticsService(Producer producer, IMConfiguration config) {
        this.producer = producer;
        this.config = config;
    }

    @PostConstruct
    void init() {
        rolePersona = parsePersonaMapping(config.getUserAnalyticsPersonaMapping());
    }

    public void publishIncidentCreate(IncidentRequest request) {
        publish(request, EVENT_TICKET_CREATED, ACTION_CREATE, null);
    }

    /**
     * @param request    the incident request after the workflow transition
     * @param fromStatus the status before the action
     */
    public void publishIncidentUpdate(IncidentRequest request, String fromStatus) {
        String action = request.getWorkflow() != null ? request.getWorkflow().getAction() : null;
        publish(request, EVENT_TICKET_UPDATED, action, fromStatus);
    }

    private void publish(IncidentRequest request, String eventType, String action, String fromStatus) {
        if (!Boolean.TRUE.equals(config.getUserAnalyticsEnabled())) {
            return;
        }
        try {
            User actor = request.getRequestInfo() != null ? request.getRequestInfo().getUserInfo() : null;
            if (actor == null || isSystemActor(actor)) {
                return;
            }
            Map.Entry<String, String> persona = resolvePersona(actor.getRoles());
            if (persona == null) {
                log.debug("Skipping incident analytics event: actor {} has no tracked persona", actor.getUuid());
                return;
            }
            Incident incident = request.getIncident();
            UserAgentParser.ClientInfo client = UserAgentParser.parse(currentUserAgent());

            UserAnalyticsEvent event = UserAnalyticsEvent.builder()
                    .eventId(UUID.randomUUID().toString())
                    .eventType(eventType)
                    .eventTime(Instant.now().toString())
                    .application(config.getUserAnalyticsApplication())
                    .user(trimUser(actor))
                    .systemRole(persona.getKey())
                    .primaryRole(persona.getValue())
                    .userCategory(actor.getType())
                    .module(MODULE_IM)
                    .entityId(incident.getIncidentId())
                    .entityType(ENTITY_TYPE_INCIDENT)
                    .channel(client.getChannel())
                    .deviceType(client.getDeviceType())
                    .os(client.getOs())
                    .browser(client.getBrowser())
                    .action(action)
                    .fromStatus(fromStatus)
                    .toStatus(incident.getApplicationStatus())
                    .build();

            producer.push(incident.getTenantId(), config.getUserAnalyticsTopic(), event);
        } catch (Exception e) {
            log.error("Failed to publish incident analytics event", e);
        }
    }

    /** Returns (matched role code, persona) or null when the actor has no tracked role. */
    Map.Entry<String, String> resolvePersona(List<Role> roles) {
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

    private static boolean isSystemActor(User actor) {
        if (SYSTEM_USER_TYPE.equalsIgnoreCase(actor.getType())) {
            return true;
        }
        return actor.getRoles() != null
                && actor.getRoles().stream().anyMatch(r -> SYSTEM_USER_ROLE.equalsIgnoreCase(r.getCode()));
    }

    static Map<String, String> parsePersonaMapping(String mapping) {
        Map<String, String> result = new LinkedHashMap<>();
        if (mapping == null) {
            return result;
        }
        for (String pair : mapping.split(",")) {
            String[] parts = pair.trim().split(":");
            if (parts.length == 2 && !parts[0].isBlank() && !parts[1].isBlank()) {
                result.put(parts[0].trim(), parts[1].trim());
            }
        }
        return result;
    }

    private static User trimUser(User actor) {
        List<Role> roles = actor.getRoles() == null ? Collections.emptyList() : actor.getRoles().stream()
                .map(r -> Role.builder().code(r.getCode()).tenantId(r.getTenantId()).build())
                .collect(Collectors.toList());
        return User.builder()
                .uuid(actor.getUuid())
                .userName(actor.getUserName())
                .type(actor.getType())
                .tenantId(actor.getTenantId())
                .roles(roles)
                .build();
    }

    private static String currentUserAgent() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes) {
            HttpServletRequest httpRequest = attributes.getRequest();
            return httpRequest.getHeader(USER_AGENT_HEADER);
        }
        return null;
    }
}
