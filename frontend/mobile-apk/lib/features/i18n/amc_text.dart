import 'ui_text.dart';

/// AMC list texts (A1). Old keys where the old AMC lists had the text
/// (New AMC Report, Pending approval tabs, Inbox); `NEW_UI_` keys for texts
/// new to the list. Tab and chip names reuse Home's (same keys).
abstract final class AmcText {
  static const tabAssigned = UiText('AMC_REPORT_HOME_NEW_AMC_REPORT', 'New AMC Report');
  static const viewSchedule = UiText('AMC_HOME_VIEW_SCHEDULE', 'View Schedule');

  static const search = UiText('NEW_UI_AMC_SEARCH', 'Search by end user name or phone');
  static const clearSearch = UiText('NEW_UI_AMC_CLEAR_SEARCH', 'Clear search');
  static const count = UiText('NEW_UI_AMC_COUNT', '{n} visits');
  static const countOne = UiText('NEW_UI_AMC_COUNT_ONE', '1 visit');
  static const offline = UiText('NEW_UI_AMC_OFFLINE', 'No network. Showing what is saved on this phone.');

  // Sort sheet: the old lists' sort popup.
  static const sort = UiText('CORE_COMMON_SORT', 'Sort');
  static const sortTitle = UiText('CORE_COMMON_SORT_BY', 'Sort by');
  static const sortDefault = UiText('NEW_UI_SORT_DEFAULT', 'Default order');
  static const sortNewest = UiText('CORE_COMMON_NEWEST_FIRST', 'Newest first');
  static const sortOldest = UiText('CORE_COMMON_OLDEST_FIRST', 'Oldest first');
  static const sortBookmarked = UiText('AMC_BOOKMARKS_FILTER', 'Bookmarked');

  // States.
  static const loadFailed = UiText('AMC_SELECT_FACILITY_FAILED_TO_LOAD_VISITS', 'Could not load visits');
  static const retry = UiText('COMMON_RETRY', 'Retry');
  static const noMatch = UiText('COMMON_NO_MATCHING_FACILITIES_FOUND', 'No matching end users found');
  static const emptyAssigned = UiText('AMC_SELECT_FACILITY_NO_VISITS_FOUND', 'No visits found');
  static const emptyDelayed = UiText('AMC_SELECT_FACILITY_NO_DELAYED_VISITS_FOUND', 'No delayed visits found');
  static const emptySent = UiText('AMC_DRAFT_NO_DRAFTS_TO_DISPLAY', 'No reports to display');
  static const emptyInbox = UiText('AMC_INBOX_NO_VISITS_TO_DISPLAY', 'No visits to display');
  static const emptyBookmarks = UiText('AMC_BOOKMARKS_EMPTY', 'No bookmarked visits');

  // Card.
  static const statusNew = UiText('NEW_UI_STATUS_NEW', 'New');
  static const statusInProgress = UiText('NEW_UI_STATUS_IN_PROGRESS', 'In progress');
  static const amcNumber = UiText('AMC_NUMBER', 'AMC Number');
  static const amcDate = UiText('AMC_SELECT_FACILITY_AMC_DATE', 'AMC Date');
  static const submissionDate = UiText('CORE_COMMON_SUBMISSION_DATE', 'Submission Date');
  static const rejectedDate = UiText('CORE_COMMON_REJECTED_DATE', 'Rejected Date');
  static const approvedDate = UiText('CORE_COMMON_APPROVED_DATE', 'Approved Date');
  static const state = UiText('CORE_COMMON_STATE', 'State');
  static const expand = UiText('NEW_UI_EXPAND', 'Expand');
  static const collapse = UiText('NEW_UI_COLLAPSE', 'Collapse');

  // Card actions. The old Start / Resume prefix was untranslated English.
  static const start = UiText('NEW_UI_AMC_START', 'Start AMC Report');
  static const resume = UiText('NEW_UI_AMC_CONTINUE', 'Continue AMC Report');
  static const submit = UiText('AMC_SELECT_FACILITY_SUBMIT_FOR_APPROVAL', 'Submit for Approval');
  static const submitCode = UiText('SHARED_CARDS_SUBMIT_FOR_APPROVAL', 'Submit for Approval');
  static const viewReport = UiText('SHARED_CARDS_VIEW_REPORT', 'View Report');

  // Bookmarks.
  static const bookmark = UiText('AMC_BOOKMARKS_ADD', 'Bookmark');
  static const removeBookmark = UiText('AMC_BOOKMARKS_REMOVE', 'Remove bookmark');
  static const bookmarkOnline = UiText('AMC_BOOKMARKS_ONLINE_REQUIRED', 'Connect to the internet to bookmark');
  static const bookmarkFailed = UiText('AMC_BOOKMARKS_SAVE_FAILED', 'Could not save the bookmark');

  // View Schedule (A1b): the old page's keys.
  static const scheduleTitle = UiText('AMC_SCHEDULE_TITLE', 'AMC Schedule');
  static const schedulePrompt = UiText('AMC_SCHEDULE_PERIOD_PROMPT', 'Show visits due in the next');
  static const scheduleDays = UiText('AMC_SCHEDULE_PERIOD_DAYS', '{days} days');
  static const scheduleCount = UiText('AMC_SCHEDULE_COUNT', '{count} visits in the next {days} days');
  static const scheduleDue = UiText('AMC_SCHEDULE_DUE', 'Due {date}');
  static const scheduleEndUser = UiText('AMC_SCHEDULE_END_USER_NAME', 'End user name');
  static const schedulePhone = UiText('AMC_SCHEDULE_PHONE', 'Phone number');
  static const scheduleDate = UiText('AMC_SCHEDULE_SCHEDULED_DATE', 'Scheduled AMC Date');
  static const scheduleMachines = UiText('AMC_SCHEDULE_MACHINES', 'Machines');
  static const scheduleNotInstalled = UiText('AMC_SCHEDULE_MACHINE_NOT_INSTALLED', 'Not installed yet');
  static const scheduleEmpty = UiText('AMC_SCHEDULE_EMPTY', 'No AMC visits due in the next {days} days');
  static const scheduleLoadFailed = UiText('AMC_SCHEDULE_LOAD_FAILED', 'Could not load the schedule');
  static const scheduleOffline = UiText('AMC_SCHEDULE_OFFLINE', 'No network. Showing the schedule saved on this phone.');
  static const scheduleDownload = UiText('AMC_SCHEDULE_DOWNLOAD', 'Download Excel');
  static const scheduleDownloading = UiText('CORE_COMMON_LOADING', 'Loading');
  static const scheduleDownloaded = UiText('AMC_SCHEDULE_DOWNLOADED', 'Saved to {path}');
  static const scheduleDownloadFailed = UiText('AMC_SCHEDULE_DOWNLOAD_FAILED', 'Could not save the file');
  static const scheduleNoApp = UiText('AMC_SCHEDULE_NO_APP_TO_OPEN', 'No app can open the file. It is saved at {path}');
  static const scheduleOpen = UiText('AMC_SCHEDULE_OPEN', 'Open');
  static const district = UiText('CORE_COMMON_DISTRICT', 'District');
  static const block = UiText('CORE_COMMON_BLOCK', 'Block');
  static const close = UiText('NEW_UI_CLOSE', 'Close');
}
