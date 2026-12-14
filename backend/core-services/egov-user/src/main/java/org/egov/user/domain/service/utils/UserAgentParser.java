package org.egov.user.domain.service.utils;

import java.util.regex.Pattern;

import lombok.AllArgsConstructor;
import lombok.Getter;

/**
 * Minimal User-Agent classifier for user analytics (channel, device type, OS, browser).
 * Keep in sync with im-services org.egov.im.util.UserAgentParser.
 */
public final class UserAgentParser {

    public static final String CHANNEL_WEB = "WEB";
    public static final String CHANNEL_MOBILE_APP = "MOBILE_APP";
    public static final String DEVICE_DESKTOP = "DESKTOP";
    public static final String DEVICE_MOBILE = "MOBILE";
    public static final String DEVICE_TABLET = "TABLET";
    public static final String UNKNOWN = "UNKNOWN";

    private static final Pattern MOBILE_APP = Pattern.compile("^Dart/|okhttp", Pattern.CASE_INSENSITIVE);
    private static final Pattern TABLET = Pattern.compile("iPad|Tablet", Pattern.CASE_INSENSITIVE);
    private static final Pattern MOBILE = Pattern.compile("Mobi|Android|iPhone", Pattern.CASE_INSENSITIVE);

    private UserAgentParser() {
    }

    @Getter
    @AllArgsConstructor
    public static class ClientInfo {
        private final String channel;
        private final String deviceType;
        private final String os;
        private final String browser;
    }

    public static ClientInfo parse(String userAgent) {
        if (userAgent == null || userAgent.trim().isEmpty()) {
            return new ClientInfo(null, UNKNOWN, UNKNOWN, UNKNOWN);
        }
        if (MOBILE_APP.matcher(userAgent).find()) {
            return new ClientInfo(CHANNEL_MOBILE_APP, DEVICE_MOBILE, os(userAgent), UNKNOWN);
        }
        String deviceType;
        if (TABLET.matcher(userAgent).find()) {
            deviceType = DEVICE_TABLET;
        } else if (MOBILE.matcher(userAgent).find()) {
            deviceType = DEVICE_MOBILE;
        } else {
            deviceType = DEVICE_DESKTOP;
        }
        return new ClientInfo(CHANNEL_WEB, deviceType, os(userAgent), browser(userAgent));
    }

    private static String os(String ua) {
        if (ua.contains("Android")) return "Android";
        if (ua.contains("iPhone") || ua.contains("iPad") || ua.contains("iOS")) return "iOS";
        if (ua.contains("Windows")) return "Windows";
        if (ua.contains("Mac OS") || ua.contains("Macintosh")) return "macOS";
        if (ua.contains("Linux")) return "Linux";
        return UNKNOWN;
    }

    private static String browser(String ua) {
        if (ua.contains("Edg/") || ua.contains("Edge/")) return "Edge";
        if (ua.contains("Chrome/") || ua.contains("CriOS/")) return "Chrome";
        if (ua.contains("Firefox/") || ua.contains("FxiOS/")) return "Firefox";
        if (ua.contains("Safari/")) return "Safari";
        return UNKNOWN;
    }
}
