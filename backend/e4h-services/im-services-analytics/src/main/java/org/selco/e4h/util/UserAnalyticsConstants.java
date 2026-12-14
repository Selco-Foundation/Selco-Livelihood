package org.selco.e4h.util;

import java.util.List;
import java.util.Map;

/**
 * Constants of the weekly Livelihood user-analytics report.
 */
public final class UserAnalyticsConstants {

    private UserAnalyticsConstants() {
    }

    public static final String EVENT_LOGIN_SUCCESS = "LOGIN_SUCCESS";
    public static final String EVENT_LOGIN_FAILED = "LOGIN_FAILED";
    public static final String EVENT_TICKET_CREATED = "TICKET_CREATED";
    public static final String EVENT_TICKET_UPDATED = "TICKET_UPDATED";
    public static final List<String> TICKET_EVENT_TYPES = List.of(EVENT_TICKET_CREATED, EVENT_TICKET_UPDATED);
    public static final List<String> TRACKED_EVENT_TYPES =
            List.of(EVENT_LOGIN_SUCCESS, EVENT_LOGIN_FAILED, EVENT_TICKET_CREATED, EVENT_TICKET_UPDATED);

    public static final String PERSONA_END_USER = "END_USER";
    public static final String PERSONA_VENDOR = "VENDOR";
    public static final String PERSONA_PROGRAM_POC = "PROGRAM_POC";
    /** Report row order. */
    public static final List<String> PERSONAS = List.of(PERSONA_END_USER, PERSONA_VENDOR, PERSONA_PROGRAM_POC);
    public static final Map<String, String> PERSONA_LABELS = Map.of(
            PERSONA_END_USER, "End user",
            PERSONA_VENDOR, "Vendor",
            PERSONA_PROGRAM_POC, "Program POC");

    public static final String DEVICE_MOBILE = "MOBILE";
    public static final String DEVICE_TABLET = "TABLET";
    public static final String DEVICE_DESKTOP = "DESKTOP";

    /** Failure reasons in the order the report lists them; unknown reasons follow. */
    public static final List<String> FAILURE_REASONS = List.of(
            "INVALID_CREDENTIALS", "OTP_FAILURE", "ACCOUNT_LOCKED", "ACCOUNT_INACTIVE", "TECHNICAL_ERROR");
    public static final Map<String, String> FAILURE_REASON_LABELS = Map.of(
            "INVALID_CREDENTIALS", "Invalid credentials",
            "OTP_FAILURE", "OTP failure",
            "ACCOUNT_LOCKED", "Account locked",
            "ACCOUNT_INACTIVE", "Account inactive",
            "TECHNICAL_ERROR", "Technical error");

    public static final String SHEET_SUMMARY = "Summary";
    public static final String SHEET_BY_ROLE = "By role";
    public static final String SHEET_LOGIN_FAILURES = "Login failures";
    public static final String SHEET_DAILY_ACTIVITY = "Daily activity";
    public static final String SHEET_INCIDENT_ACTIONS = "Incident actions";

    public static final String NOT_CAPTURED = "Not captured yet";
    public static final String NOT_APPLICABLE = "N/A";

    public static final String REPORT_MAIL_TEMPLATE_PATH = "templates/livelihood_user_analytics_report_email.html";
    public static final String XLSX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
}
