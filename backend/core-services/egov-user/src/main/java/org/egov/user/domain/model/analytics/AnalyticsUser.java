package org.egov.user.domain.model.analytics;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * PII-free view of a user for user-analytics events. Never add mobile number, email or password here.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class AnalyticsUser {

    private String uuid;

    private String userName;

    private String type;

    private String tenantId;

    private List<AnalyticsRole> roles;

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AnalyticsRole {
        private String code;
        private String tenantId;
    }
}
