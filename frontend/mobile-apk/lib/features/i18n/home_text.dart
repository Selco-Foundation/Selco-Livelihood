import 'ui_text.dart';

/// Home texts (P4b). Old keys where the old Home / AMC lists had the text.
abstract final class HomeText {
  static const welcomeBack = UiText('NEW_UI_HOME_WELCOME_BACK', 'Welcome back');
  static const dueInstallations = UiText('NEW_UI_HOME_DUE_INSTALLATIONS', 'Due Installations');
  static const dueAmcs = UiText('NEW_UI_HOME_DUE_AMCS', 'Due AMCs');
  static const tabInstallation = UiText('NEW_UI_HOME_TAB_INSTALLATION', 'Installation');
  static const tabAmc = UiText('NEW_UI_HOME_TAB_AMC', 'AMC');
  static const needsAttention = UiText('NEW_UI_HOME_NEEDS_ATTENTION', 'Needs your attention');
  static const viewAll = UiText('NEW_UI_HOME_VIEW_ALL', 'View all');

  // Installation rows: the old Home's "My Reports" cards.
  static const assigned = UiText('HOME_ASSIGNED', 'Assigned');
  static const approved = UiText('HOME_APPROVED', 'Approved');
  static const pendingApproval = UiText('HOME_PENDING_APPROVAL', 'Pending approval');
  static const resubmission = UiText('HOME_RESUBMISSION_NEEDED', 'Rejected');
  static const projects = UiText('NEW_UI_HOME_PROJECTS', 'Projects');
  static const bookmarked = UiText('NEW_UI_HOME_BOOKMARKED', 'Bookmarked');

  // AMC rows: the old AMC list tabs where they exist.
  static const amcAssigned = UiText('NEW_UI_HOME_AMC_ASSIGNED', 'Assigned');
  static const amcDelayed = UiText('AMC_SELECT_FACILITY_DELAYED_FILTER', 'Delayed');
  static const amcPendingApproval = UiText('AMC_DRAFT_PENDING_APPROVAL', 'Pending approval');
  static const amcPendingCode = UiText('AMC_DRAFT_PENDING_OTP_APPROVAL', 'Pending code');
  static const amcRejected = UiText('INBOX_REJECTED', 'Rejected');
  static const amcApproved = UiText('INBOX_APPROVED', 'Approved');

  static const amcLoading = UiText('COMMON_LOADING', 'Loading');
  static const amcLoadFailed = UiText('AMC_HOME_FORM_SCHEMA_LOAD_FAILED', 'Could not load the AMC form. Try again.');
}
