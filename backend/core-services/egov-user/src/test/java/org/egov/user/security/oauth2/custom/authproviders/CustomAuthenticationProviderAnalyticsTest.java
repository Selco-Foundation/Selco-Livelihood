package org.egov.user.security.oauth2.custom.authproviders;

import java.util.Collections;
import java.util.LinkedHashMap;

import javax.servlet.http.HttpServletRequest;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.utils.MultiStateInstanceUtil;
import org.egov.tracer.model.ServiceCallException;
import org.egov.user.domain.exception.UserNotFoundException;
import org.egov.user.domain.model.Role;
import org.egov.user.domain.model.User;
import org.egov.user.domain.model.UserSearchCriteria;
import org.egov.user.domain.model.enums.UserType;
import org.egov.user.domain.service.LoginAnalyticsService;
import org.egov.user.domain.service.UserService;
import org.egov.user.domain.service.utils.EncryptionDecryptionUtil;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.mockito.Mock;
import org.mockito.runners.MockitoJUnitRunner;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.common.exceptions.OAuth2Exception;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.fail;
import static org.mockito.Matchers.any;
import static org.mockito.Matchers.anyString;
import static org.mockito.Matchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyZeroInteractions;
import static org.mockito.Mockito.when;

@RunWith(MockitoJUnitRunner.class)
public class CustomAuthenticationProviderAnalyticsTest {

    private static final String TENANT = "livelihood";
    private static final String USERNAME = "vendor1";
    private static final String PASSWORD = "correct-password";

    @Mock
    private UserService userService;

    @Mock
    private MultiStateInstanceUtil centralInstanceUtil;

    @Mock
    private EncryptionDecryptionUtil encryptionDecryptionUtil;

    @Mock
    private HttpServletRequest request;

    @Mock
    private LoginAnalyticsService loginAnalyticsService;

    private CustomAuthenticationProvider provider;

    @Before
    public void setUp() {
        provider = new CustomAuthenticationProvider(userService);
        ReflectionTestUtils.setField(provider, "centraInstanceUtil", centralInstanceUtil);
        ReflectionTestUtils.setField(provider, "encryptionDecryptionUtil", encryptionDecryptionUtil);
        ReflectionTestUtils.setField(provider, "request", request);
        ReflectionTestUtils.setField(provider, "loginAnalyticsService", loginAnalyticsService);
        ReflectionTestUtils.setField(provider, "citizenLoginPasswordOtpEnabled", false);
        ReflectionTestUtils.setField(provider, "employeeLoginPasswordOtpEnabled", false);
        ReflectionTestUtils.setField(provider, "fixedOTPPassword", "");
        ReflectionTestUtils.setField(provider, "fixedOTPEnabled", false);
        when(centralInstanceUtil.getIsEnvironmentCentralInstance()).thenReturn(false);
    }

    @Test
    public void test_should_publish_login_success() {
        User user = givenUser(UserType.EMPLOYEE, true, false);

        Authentication result = provider.authenticate(auth(PASSWORD, "EMPLOYEE"));

        assertNotNull(result);
        verify(loginAnalyticsService).publishLoginSuccess(user, request);
        verify(loginAnalyticsService, never()).publishLoginFailure(anyString(), any(User.class), any(HttpServletRequest.class));
    }

    @Test
    public void test_should_publish_invalid_credentials_on_wrong_password() {
        User user = givenUser(UserType.EMPLOYEE, true, false);

        expectFailure(auth("wrong", "EMPLOYEE"), "Invalid login credentials");

        verify(loginAnalyticsService).publishLoginFailure(LoginAnalyticsService.REASON_INVALID_CREDENTIALS, user, request);
        verify(userService).handleFailedLogin(eq(user), anyString(), any(RequestInfo.class));
    }

    @Test
    public void test_should_publish_otp_failure_on_wrong_otp() {
        ReflectionTestUtils.setField(provider, "citizenLoginPasswordOtpEnabled", true);
        User user = givenUser(UserType.CITIZEN, true, false);
        when(userService.validateOtp(user)).thenReturn(false);

        expectFailure(auth("123456", "CITIZEN"), "Invalid login credentials");

        verify(loginAnalyticsService).publishLoginFailure(LoginAnalyticsService.REASON_OTP_FAILURE, user, request);
    }

    @Test
    public void test_should_publish_technical_error_when_otp_service_fails() {
        ReflectionTestUtils.setField(provider, "citizenLoginPasswordOtpEnabled", true);
        User user = givenUser(UserType.CITIZEN, true, false);
        when(userService.validateOtp(user)).thenThrow(new ServiceCallException("otp service down"));

        expectFailure(auth("123456", "CITIZEN"), "Invalid login credentials");

        verify(loginAnalyticsService).publishLoginFailure(LoginAnalyticsService.REASON_TECHNICAL_ERROR, user, request);
    }

    @Test
    public void test_should_publish_account_inactive() {
        User user = givenUser(UserType.EMPLOYEE, false, false);

        expectFailure(auth(PASSWORD, "EMPLOYEE"), "Please activate your account");

        verify(loginAnalyticsService).publishLoginFailure(LoginAnalyticsService.REASON_ACCOUNT_INACTIVE, user, request);
    }

    @Test
    public void test_should_publish_account_locked() {
        User user = givenUser(UserType.EMPLOYEE, true, true);
        when(userService.isAccountUnlockAble(user)).thenReturn(false);

        expectFailure(auth(PASSWORD, "EMPLOYEE"), "Account locked");

        verify(loginAnalyticsService).publishLoginFailure(LoginAnalyticsService.REASON_ACCOUNT_LOCKED, user, request);
    }

    @Test
    public void test_should_not_publish_when_user_not_found() {
        when(userService.getUniqueUser(USERNAME, TENANT, UserType.EMPLOYEE)).thenThrow(new UserNotFoundException(new UserSearchCriteria()));

        expectFailure(auth(PASSWORD, "EMPLOYEE"), "Invalid login credentials");

        verifyZeroInteractions(loginAnalyticsService);
    }

    @Test
    public void test_should_not_publish_when_tenant_missing() {
        LinkedHashMap<String, String> details = new LinkedHashMap<>();
        details.put("userType", "EMPLOYEE");
        UsernamePasswordAuthenticationToken token = new UsernamePasswordAuthenticationToken(USERNAME, PASSWORD);
        token.setDetails(details);

        expectFailure(token, "TenantId is mandatory");

        verifyZeroInteractions(loginAnalyticsService);
    }

    private User givenUser(UserType type, boolean active, boolean locked) {
        User user = User.builder().id(1L).uuid("uuid-1").username(USERNAME).tenantId(TENANT).type(type)
                .active(active).accountLocked(locked)
                .password(new BCryptPasswordEncoder().encode(PASSWORD))
                .roles(Collections.singleton(Role.builder().code("LIVELIHOOD_VENDOR").tenantId(TENANT).build()))
                .build();
        when(userService.getUniqueUser(USERNAME, TENANT, type)).thenReturn(user);
        when(encryptionDecryptionUtil.<User, User>decryptObject(eq(user), eq("UserSelf"), eq(User.class), any(RequestInfo.class)))
                .thenReturn(user);
        return user;
    }

    private static Authentication auth(String password, String userType) {
        LinkedHashMap<String, String> details = new LinkedHashMap<>();
        details.put("tenantId", TENANT);
        details.put("userType", userType);
        UsernamePasswordAuthenticationToken token = new UsernamePasswordAuthenticationToken(USERNAME, password);
        token.setDetails(details);
        return token;
    }

    private void expectFailure(Authentication authentication, String message) {
        try {
            provider.authenticate(authentication);
            fail("Expected OAuth2Exception");
        } catch (OAuth2Exception e) {
            assertEquals(message, e.getMessage());
        }
    }
}
