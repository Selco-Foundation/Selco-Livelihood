package org.egov.user.domain.service.utils;

import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

public class UserAgentParserTest {

    private static final String DESKTOP_CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    private static final String DESKTOP_EDGE = DESKTOP_CHROME + " Edg/120.0.0.0";
    private static final String ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
    private static final String IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
    private static final String IPAD_SAFARI = "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
    private static final String MAC_FIREFOX = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.0; rv:121.0) Gecko/20100101 Firefox/121.0";

    @Test
    public void test_should_classify_desktop_chrome() {
        assertClient(UserAgentParser.parse(DESKTOP_CHROME), "WEB", "DESKTOP", "Windows", "Chrome");
    }

    @Test
    public void test_should_classify_edge_before_chrome() {
        assertClient(UserAgentParser.parse(DESKTOP_EDGE), "WEB", "DESKTOP", "Windows", "Edge");
    }

    @Test
    public void test_should_classify_mac_firefox() {
        assertClient(UserAgentParser.parse(MAC_FIREFOX), "WEB", "DESKTOP", "macOS", "Firefox");
    }

    @Test
    public void test_should_classify_android_chrome_as_mobile() {
        assertClient(UserAgentParser.parse(ANDROID_CHROME), "WEB", "MOBILE", "Android", "Chrome");
    }

    @Test
    public void test_should_classify_iphone_safari_as_mobile() {
        assertClient(UserAgentParser.parse(IPHONE_SAFARI), "WEB", "MOBILE", "iOS", "Safari");
    }

    @Test
    public void test_should_classify_ipad_as_tablet() {
        assertClient(UserAgentParser.parse(IPAD_SAFARI), "WEB", "TABLET", "iOS", "Safari");
    }

    @Test
    public void test_should_classify_dart_client_as_mobile_app() {
        assertClient(UserAgentParser.parse("Dart/3.2 (dart:io)"), "MOBILE_APP", "MOBILE", "UNKNOWN", "UNKNOWN");
    }

    @Test
    public void test_should_classify_okhttp_client_as_mobile_app() {
        assertClient(UserAgentParser.parse("okhttp/4.12.0"), "MOBILE_APP", "MOBILE", "UNKNOWN", "UNKNOWN");
    }

    @Test
    public void test_should_return_unknown_for_missing_user_agent() {
        UserAgentParser.ClientInfo client = UserAgentParser.parse(null);
        assertNull(client.getChannel());
        assertEquals("UNKNOWN", client.getDeviceType());
        assertEquals("UNKNOWN", UserAgentParser.parse("  ").getDeviceType());
    }

    private void assertClient(UserAgentParser.ClientInfo client, String channel, String device, String os, String browser) {
        assertEquals(channel, client.getChannel());
        assertEquals(device, client.getDeviceType());
        assertEquals(os, client.getOs());
        assertEquals(browser, client.getBrowser());
    }
}
