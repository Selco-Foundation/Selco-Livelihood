import 'ui_text.dart';

/// P5 Installations list. Old list keys are reused where the old pages had
/// the text (English from the server's texts).
abstract final class InstallationsText {
  static const title = UiText('HOME_INSTALLATION_REPORT', 'Installation Report');
  static const search = UiText('INSTALLATION_REPORT_HOME_SEARCH_HEALTH_FACILITY', 'Search End Users');
  static const clearSearch = UiText('NEW_UI_AMC_CLEAR_SEARCH', 'Clear search');
  static const count = UiText('NEW_UI_INST_COUNT', '{n} installations');
  static const countOne = UiText('NEW_UI_INST_COUNT_ONE', '1 installation');
  static const assets = UiText('NEW_UI_INST_ASSETS', '{n} assets');
  static const assetsOne = UiText('NEW_UI_INST_ASSETS_ONE', '1 asset');
  static const offline =
      UiText('NEW_UI_INST_OFFLINE', 'No network. Showing what is saved on this phone; the list may not be complete.');
  static const loadFailed = UiText('NEW_UI_INST_LOAD_FAILED', 'Could not load the installations.');
  static const retry = UiText('COMMON_RETRY', 'Retry');
  static const noMatch = UiText('COMMON_NO_MATCHING_FACILITIES_FOUND', 'No matching results found');
  static const empty = UiText('INSTALLATION_REPORT_HOME_NO_REPORTS_FOUND', 'No reports found');
  static const expand = UiText('NEW_UI_EXPAND', 'Expand');
  static const collapse = UiText('NEW_UI_COLLAPSE', 'Collapse');

  // Tabs (the old pages' titles).
  static const tabAssigned = UiText('HOME_ASSIGNED', 'Assigned');
  static const tabPending = UiText('HOME_PENDING_APPROVAL', 'Pending Approval');
  static const tabRejected = UiText('INSTALLATION_REPORT_HOME_RESUBMISSION_NEEDED_SINGLE_LINE', 'Resubmission Needed');
  static const tabApproved = UiText('HOME_APPROVED', 'Approved');

  // Chips.
  static const statusNew = UiText('INSTALLATION_REPORT_HOME_PENDING_INSTALLATION', 'Pending Installation');
  static const statusProgress = UiText('NEW_UI_INST_STATUS_IN_PROGRESS', 'In progress');
  static const statusCode = UiText('DRAFT_PENDING_OTP_APPROVAL', 'Pending OTP Approval');
  static const statusSync = UiText('NEW_UI_INST_STATUS_SYNC', 'Waiting to sync');
  static const statusPending = UiText('HOME_PENDING_APPROVAL', 'Pending Approval');
  static const statusRejected = UiText('INSTALLATION_REPORT_HOME_RESUBMISSION_NEEDED_SINGLE_LINE', 'Resubmission Needed');
  static const statusApproved = UiText('HOME_APPROVED', 'Approved');

  // Panel rows and actions (the old card's).
  static const state = UiText('INSTALLATION_REPORT_HOME_STATE', 'State');
  static const startDate = UiText('INSTALLATION_REPORT_HOME_START_DATE', 'Start Date');
  static const submissionDate = UiText('INSTALLATION_REPORT_HOME_SUBMISSION_DATE', 'Submission Date');
  static const filled = UiText('NEW_UI_INST_FILLED', 'Filled');
  static const start = UiText('INSTALLATION_REPORT_HOME_START_INSTALLATION_REPORT', 'Start Installation Report');
  static const resume = UiText('INSTALLATION_REPORT_HOME_RESUME_INSTALLATION_REPORT', 'Resume Installation Report');
  static const viewSummary = UiText('INSTALLATION_REPORT_HOME_VIEW_SUMMARY', 'View Summary');
  static const viewDetails = UiText('INSTALLATION_REPORT_HOME_VIEW_DETAILS', 'View Details');
  static const openReport = UiText('NEW_UI_INST_OPEN_REPORT', 'Open Report');
  static const sync = UiText('DRAFT_SYNC', 'Sync');
  static const solar = UiText('NEW_UI_INST_SOLAR_SYSTEM', 'Solar System');

  // Sort (the old sort popup) and filter.
  static const sort = UiText('INSTALLATION_REPORT_HOME_SORT_BY', 'Sort By');
  static const sortNewest = UiText('INSTALLATION_REPORT_HOME_NEWEST_FIRST', 'Newest First');
  static const sortOldest = UiText('INSTALLATION_REPORT_HOME_OLDEST_FIRST', 'Oldest First');
  static const filter = UiText('NEW_UI_INST_FILTER', 'Filter');
  static const district = UiText('INSTALLATION_REPORT_HOME_DISTRICT', 'District');
  static const block = UiText('INSTALLATION_REPORT_HOME_BLOCK', 'Block');
  static const filterClear = UiText('NEW_UI_INST_FILTER_CLEAR', 'Clear all');
  static const filterApply = UiText('NEW_UI_INST_FILTER_APPLY', 'Apply');
  static const filterSearch = UiText('NEW_UI_INST_FILTER_SEARCH', 'Search');
  static const filterNone = UiText('NEW_UI_INST_FILTER_NONE', 'No matches');
}
