import 'ui_text.dart';

/// Splash and login texts (P4). Old keys where the old login page had the
/// text; `NEW_UI_` keys for texts new to the design.
abstract final class ShellText {
  static const poweredBy = UiText('COMMON_POWERED_BY', 'Powered by');

  static const loginTitle = UiText('NEW_UI_LOGIN_TITLE', 'Welcome');
  static const loginSubtitle = UiText('NEW_UI_LOGIN_SUBTITLE', 'Please enter your details to login.');
  static const userIdLabel = UiText('LOGIN_USER_ID', 'User ID');
  static const userIdPlaceholder = UiText('NEW_UI_LOGIN_USER_ID_PLACEHOLDER', 'Enter user ID');
  static const passwordLabel = UiText('LOGIN_PASSWORD', 'Password');
  static const passwordPlaceholder = UiText('NEW_UI_LOGIN_PASSWORD_PLACEHOLDER', 'Enter password');
  // The design's messages (the old page had one "Required" for both).
  static const userIdRequired = UiText('NEW_UI_LOGIN_USER_ID_REQUIRED', 'Enter your user ID');
  static const passwordRequired = UiText('NEW_UI_LOGIN_PASSWORD_REQUIRED', 'Enter your password');
  static const showPassword = UiText('NEW_UI_LOGIN_SHOW_PASSWORD', 'Show password');
  static const hidePassword = UiText('NEW_UI_LOGIN_HIDE_PASSWORD', 'Hide password');
  static const rememberMe = UiText('LOGIN_REMEMBER_ME', 'Remember me');
  static const login = UiText('LOGIN_TITLE', 'Log in');
  static const loggingIn = UiText('COMMON_LOADING', 'Logging in');
  static const changeLanguage = UiText('NEW_UI_CHANGE_LANGUAGE', 'Change language');
  static const helpPrefix = UiText('NEW_UI_LOGIN_HELP_PREFIX', 'Trouble logging in?');
  static const helpLink = UiText('NEW_UI_LOGIN_HELP_LINK', 'Visit the Help Section');
  static const back = UiText('CORE_COMMON_BACK', 'Back');

  // Consent line, as on the old login.
  static const consentPrefix = UiText('LOGIN_CONSENT_PREFIX', 'I agree to the');
  static const privacyPolicy = UiText('LOGIN_PRIVACY_POLICY', 'Privacy Policy');
  static const consentConnector = UiText('LOGIN_CONSENT_CONNECTOR', 'and');
  static const termsOfUse = UiText('LOGIN_TERMS_OF_USE', 'Terms of Use');

  // Side menu and log out.
  static const menu = UiText('NEW_UI_MENU', 'Menu');
  static const help = UiText('NEW_UI_MENU_HELP', 'Help Section');
  static const logout = UiText('COMMON_LOGOUT', 'Log out');
  static const logoutTitle = UiText('NEW_UI_LOGOUT_TITLE', 'Log out?');
  static const logoutBody = UiText(
    'NEW_UI_LOGOUT_BODY',
    "Reports you haven't sent stay saved on this phone. You'll need your user ID and password to log in again.",
  );
  static const cancel = UiText('NEW_UI_CANCEL', 'Cancel');

  // Bottom bar (P4c). Screen-reader labels: the bar is icon-only.
  static const navHome = UiText('COMMON_HOME', 'Home');
  static const navInstallations = UiText('NEW_UI_NAV_INSTALLATIONS', 'Installations');
  static const navAmc = UiText('NEW_UI_NAV_AMC', 'AMC');
}
