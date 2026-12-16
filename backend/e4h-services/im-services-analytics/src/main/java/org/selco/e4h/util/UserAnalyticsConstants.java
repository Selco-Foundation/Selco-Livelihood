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

    /** Incident entry channels (im-services {@code IMConstants.ENTRY_CHANNEL_*}) in report order; others follow. */
    public static final String ENTRY_CHANNEL_MISSING = "NOT_RECORDED";
    public static final List<String> ENTRY_CHANNELS = List.of("DIRECT", "POC_MANUAL", "RMS", "IVR_WHATSAPP");
    public static final Map<String, String> ENTRY_CHANNEL_LABELS = Map.of(
            "DIRECT", "End user (app/web)",
            "POC_MANUAL", "Program POC",
            "RMS", "RMS (automatic)",
            "IVR_WHATSAPP", "IVR / WhatsApp",
            ENTRY_CHANNEL_MISSING, "Not recorded");

    public static final String SHEET_SUMMARY = "Summary";
    public static final String SHEET_BY_ROLE = "By role";
    public static final String SHEET_TICKETS = "Tickets";
    public static final String SHEET_VENDORS = "Most active vendors";

    public static final String NOT_APPLICABLE = "N/A";

    public static final String REPORT_MAIL_TEMPLATE_PATH = "templates/livelihood_user_analytics_report_email.html";
    public static final String XLSX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
}
