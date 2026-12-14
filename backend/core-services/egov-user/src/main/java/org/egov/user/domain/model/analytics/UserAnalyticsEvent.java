package org.egov.user.domain.model.analytics;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Event published to the user-analytics-event topic and indexed into user-analytics-report.
 * The first 12 fields must stay compatible with the im-services / amc-scheduler-service schema.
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
    private AnalyticsUser user;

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

    @JsonProperty("failure_reason")
    private String failureReason;
}
