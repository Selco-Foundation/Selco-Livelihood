package org.egov.activity.config;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;

import java.io.InputStream;
import java.util.Properties;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

/**
 * The installation completion code SMS must match DLT template 1777179628785240812 word for word:
 * the SMS service sends no template id, so the provider matches on the text.
 */
class OtpSmsTemplateTest {

    private static final String KEY = "activity.facility.otp.sms.message.template";
    private static final String EXPECTED_WITH_CODE = "Your Installation Completion Code is 4821. Please share this code "
            + "with the technician to confirm that the installation is complete. - SELCO Foundation";

    @Test
    void propertyMatchesTheRegisteredTemplate() throws Exception {
        Properties props = new Properties();
        try (InputStream in = getClass().getClassLoader().getResourceAsStream("application.properties")) {
            assertNotNull(in, "application.properties not on the classpath");
            props.load(in);
        }
        assertEquals(EXPECTED_WITH_CODE, props.getProperty(KEY).replace("{otp}", "4821"));
    }

    @Test
    void fallbackMatchesTheRegisteredTemplate() throws Exception {
        String expression = ActivityConfiguration.class.getDeclaredField("otpSmsTemplate")
                .getAnnotation(Value.class).value();
        String prefix = "${" + KEY + ":";
        String fallback = expression.substring(prefix.length(), expression.length() - 1);
        assertEquals(EXPECTED_WITH_CODE, fallback.replace("{otp}", "4821"));
    }
}
