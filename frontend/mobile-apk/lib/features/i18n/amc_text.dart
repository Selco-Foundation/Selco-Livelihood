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
  static const offline =
      UiText('NEW_UI_AMC_OFFLINE', 'No network. Showing what is saved on this phone; the list may not be complete.');
  static const serverCopy = UiText('NEW_UI_AMC_SERVER_COPY',
      'Could not load from the server. Showing what is saved on this phone; the list may not be complete.');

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
  static const scheduleOffline =
      UiText('AMC_SCHEDULE_OFFLINE', 'No network. Showing the schedule saved on this phone.');
  static const scheduleDownload = UiText('AMC_SCHEDULE_DOWNLOAD', 'Download Excel');
  static const scheduleDownloading = UiText('CORE_COMMON_LOADING', 'Loading');
  static const scheduleDownloaded = UiText('AMC_SCHEDULE_DOWNLOADED', 'Saved to {path}');
  static const scheduleDownloadFailed = UiText('AMC_SCHEDULE_DOWNLOAD_FAILED', 'Could not save the file');
  static const scheduleNoApp = UiText('AMC_SCHEDULE_NO_APP_TO_OPEN', 'No app can open the file. It is saved at {path}');
  static const scheduleOpen = UiText('AMC_SCHEDULE_OPEN', 'Open');
  static const district = UiText('CORE_COMMON_DISTRICT', 'District');
  static const block = UiText('CORE_COMMON_BLOCK', 'Block');
  static const close = UiText('NEW_UI_CLOSE', 'Close');

  // AMC report hub (A2): the old report's screens as steps, in the old order.
  static const reportTitle = UiText('NEW_UI_AMC_REPORT_TITLE', 'AMC Report');
  static const statusStep = UiText('AMC_SYSTEM_STATUS_TITLE', 'System Status');
  static const statusSub = UiText('NEW_UI_AMC_STATUS_SUB', 'Is the system in use and working?');
  static const formStep = UiText('NEW_UI_AMC_FORM_STEP', 'AMC Form');
  static const formSaveFailed = UiText('NEW_UI_UNIT_SAVE_FAILED', "Couldn't save. Please try again.");
  static const formSub = UiText('NEW_UI_AMC_FORM_SUB', 'Readings and checks');
  static const photosStep = UiText('AMC_MEDIA_UPLOAD_VERIFICATION_PHOTO_TITLE', 'Verification Photograph');
  static const photosSub = UiText('NEW_UI_AMC_PHOTOS_SUB', 'You with the end user at the system');
  static const sendSub = UiText('NEW_UI_AMC_SEND_SUB', 'Send the report, then enter the end user code');
  static const statusFirst = UiText('NEW_UI_AMC_STATUS_FIRST', 'Answer System Status first');
  static const finishFirst = UiText('NEW_UI_SEND_FINISH_FIRST', 'Finish the other steps first');
  static const stillOpen = UiText('NEW_UI_AMC_STILL_OPEN', 'Still open: {steps}');
  static const failedSend = UiText('NEW_UI_AMC_FAILED_SEND', 'This report could not be sent. Submit it again.');
  static const sending = UiText('CORE_COMMON_LOADING', 'Loading');
  static const rejectedTitle = UiText('NEW_UI_AMC_REJECTED', 'Report rejected');
  static const rejectedBody = UiText('NEW_UI_AMC_REJECTED_BODY', 'Correct the report and submit it again.');
  static const reasonsTitle = UiText('INSTALLATION_REPORT_REJECTION_REASONS', 'Rejection reasons');

  // System status step: the old page's keys.
  static const statusDescription =
      UiText('AMC_SYSTEM_STATUS_DESCRIPTION', 'Answer these questions before filling the AMC report.');
  static const inUseQuestion = UiText('AMC_SYSTEM_STATUS_IN_USE_QUESTION', 'Is the end user using the system?');
  static const functionalQuestion = UiText('AMC_SYSTEM_STATUS_FUNCTIONAL_QUESTION', 'Is the system functional?');
  static const functionalSolarOnly = UiText('AMC_SYSTEM_STATUS_FUNCTIONAL_SOLAR_ONLY', 'Solar system only');
  static const pocNotified =
      UiText('AMC_SYSTEM_STATUS_POC_NOTIFIED', 'The Program POC has been notified that the system is not functional.');
  static const pocQueued = UiText('AMC_SYSTEM_STATUS_POC_NOTIFY_QUEUED',
      'You are offline. The Program POC will be notified when you are back online.');
  static const pocFailed = UiText(
      'AMC_SYSTEM_STATUS_POC_NOTIFY_FAILED', 'Could not notify the Program POC. You can continue with the report.');
  static const yes = UiText('COMMON_YES', 'Yes');
  static const no = UiText('COMMON_NO', 'No');
  static const required = UiText('CORE_COMMON_IS_REQUIRED', 'Required');
  static const save = UiText('NEW_UI_FORM_SAVE', 'Save');
  static const saveFailed = UiText('NEW_UI_UNIT_SAVE_FAILED', "Couldn't save. Please try again.");

  // Verification photograph step: the old media page's keys.
  static const photoInstruction = UiText('AMC_MEDIA_UPLOAD_VERIFICATION_PHOTO_INSTRUCTION',
      'Take a photo of yourself with the end user in front of the system.');
  static const photoRequired = UiText('AMC_MEDIA_UPLOAD_PHOTO_REQUIRED', 'Photo is required');
  static const photoSaveFailed =
      UiText('AMC_MEDIA_UPLOAD_PHOTO_SAVE_FAILED', 'Failed to save the photo. Please try again.');
  static const photoCount = UiText('NEW_UI_AMC_PHOTO_COUNT', '{n} photos');
  static const photoCountOne = UiText('NEW_UI_AMC_PHOTO_COUNT_ONE', '1 photo');

  // A3 end user code (old AMC OTP page; English from the server's texts).
  static const codeTitle = UiText('OTP_PLACEHOLDER', 'Service completion code');
  static const codeInstruction =
      UiText('AMC_OTP_INSTRUCTION', 'Please ask the end user for the AMC Service completion code');
  static const codeSentTo = UiText('AMC_OTP_RECEIVER_INSTRUCTION_1', 'Service completion code is delivered to');
  static const codeOnPhone = UiText('AMC_OTP_RECEIVER_INSTRUCTION_2', 'on phone number');
  static const codeMaskedPhone = UiText('AMC_OTP_MASKED_PHONE', 'XXXXXX');
  static const codeLabel = UiText('AMC_OTP_ENTER_CODE', 'Enter AMC Service completion code');
  static const codeRequired = UiText('OTP_PLACEHOLDER_IS_REQUIRED', 'Service completion code is required');
  static const codeResend = UiText('AMC_OTP_RESEND_CODE', 'Resend AMC Service completion code');
  static const codeResending = UiText('AMC_OTP_RESENDING', 'Resending...');
  static const codeResent = UiText('AMC_OTP_RESEND_SUCCESS', 'AMC Service completion code resent successfully');
  static const codeNetwork = UiText('AMC_OTP_NETWORK_WARNING',
      'If there is no network, the service completion code may not be delivered. You can collect and submit it later from Pending Approval section.');
  static const codeSubmit = UiText('CORE_COMMON_SUBMIT', 'Submit');
  static const codeVerified = UiText('AMC_OTP_VERIFY_SUCCESS', 'AMC Service completion code verified successfully');
  static const codeApproved = UiText('AMC_OTP_REPORT_APPROVED', 'Code verified. AMC report approved.');
  static const codeForReview = UiText('AMC_OTP_REPORT_SENT_FOR_REVIEW', 'Code verified. AMC report sent for review.');
  static const codeOffline = UiText('AMC_OTP_OFFLINE', 'You are offline. Connect to the internet and try again.');
  static const codeUnreachable =
      UiText('AMC_OTP_SERVER_UNREACHABLE', 'Unable to reach the server. Please try again later.');
  static const codeInvalid =
      UiText('AMC_OTP_INVALID_CODE', 'Invalid AMC Service completion code. Please check and try again.');
  static const codeSubmitFailed = UiText('AMC_OTP_SUBMIT_FAILED', 'Failed to submit the AMC report. Please try again.');
  static const codeResendFailed =
      UiText('AMC_OTP_RESEND_FAILED', 'Failed to resend the AMC Service completion code. Please try again.');

  /// The bloc's message keys, with their English.
  static const codeErrors = [codeOffline, codeUnreachable, codeInvalid, codeSubmitFailed, codeResendFailed];
}
