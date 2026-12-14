package org.egov.im.web.models;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.egov.common.contract.request.User;

/**
 * Event published to the user-analytics-event topic and indexed into user-analytics-report.
 * The first 12 fields must stay compatible with the egov-user / amc-scheduler-service schema.
 * {@code user} must carry no PII (no mobile number, email or password).
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class UserAnalyticsEvent {

    @JsonProperty("event_id")
    private String eventId;

    @JsonProperty("event_type")
    private String eventType;

    @JsonProperty("event_time")
    private String eventTime;

    @JsonProperty("application")
    private String application;

    @JsonProperty("user")
    private User user;

    @JsonProperty("system_role")
    private String systemRole;

    @JsonProperty("primary_role")
    private String primaryRole;

    @JsonProperty("user_category")
    private String userCategory;

    @JsonProperty("module")
    private String module;

    @JsonProperty("state")
    private String state;

    @JsonProperty("entity_id")
    private String entityId;

    @JsonProperty("entity_type")
    private String entityType;

    @JsonProperty("channel")
    private String channel;

    @JsonProperty("device_type")
    private String deviceType;

    @JsonProperty("os")
    private String os;

    @JsonProperty("browser")
    private String browser;

    @JsonProperty("action")
    private String action;

    @JsonProperty("from_status")
    private String fromStatus;

    @JsonProperty("to_status")
    private String toStatus;
}
