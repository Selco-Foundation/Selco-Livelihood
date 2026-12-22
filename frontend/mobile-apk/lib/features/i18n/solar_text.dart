import 'ui_text.dart';

/// Texts of the solar report hub (I1) and Invoice and Send (I5). Old keys
/// where the old summary page had the text (English from the prod
/// localisation); hub and step texts are `NEW_UI_` keys shared with E4H.
abstract final class SolarText {
  static const title = UiText('NEW_UI_SOLAR_REPORT_TITLE', 'Installation report');
  static const saved = UiText('NEW_UI_REPORT_SAVED', 'Saved on this phone as you type. Do the steps in any order.');

  // Unit steps (old summary rows; their old labels were not translated).
  static const batteries = UiText('ASSET_COUNT_BATTERIES', 'Batteries');
  static const inverters = UiText('ASSET_COUNT_INVERTERS', 'Inverter/PCUs');
  static const panels = UiText('ASSET_COUNT_PANELS', 'Panels');
  static const unitsN = UiText('NEW_UI_SOLAR_UNITS_N', '{n} units');
  static const unitsOne = UiText('NEW_UI_SOLAR_UNITS_ONE', '1 unit');
  static const howManyBatteries = UiText('NEW_UI_UNIT_HOW_MANY_BATTERIES', 'How many batteries');
  static const howManyInverters = UiText('NEW_UI_UNIT_HOW_MANY_INVERTERS', 'How many inverter/ PCU units?');
  static const howManyPanels = UiText('NEW_UI_UNIT_HOW_MANY_PANELS', 'How many panels');
  static const unitsNone = UiText('NEW_UI_SOLAR_UNITS_NONE', 'Count, details and photos');

  // Form steps (old summary buttons).
  static const luminaries = UiText('INSTALLATION_REPORT_BOM_LUMINARIES', 'BOM Luminaries');
  static const loadWiring = UiText('INSTALLATION_REPORT_BOM_LOAD_WIRING', 'BOM Load Wiring');
  static const rms = UiText('INSTALLATION_REPORT_BOM_RMS', 'BOM RMS');
  static const solarSystem = UiText('INSTALLATION_REPORT_BOM_SOLAR_SYSTEM', 'BOM Solar System');
  static const systemParameters = UiText('INSTALLATION_REPORT_SYSTEM_PARAMETERS', 'System Parameters');
  static const machines = UiText('NEW_UI_SOLAR_ASSOCIATED_MACHINES', 'Associated Machines');
  static const machinesSub = UiText('NEW_UI_SOLAR_ASSOCIATED_MACHINES_SUB', 'Machines on this system (view only)');
  static const machinesUnavailable =
      UiText('NEW_UI_SOLAR_MACHINES_UNAVAILABLE', 'Associated machine data is unavailable.');
  static const formSub = UiText('NEW_UI_SOLAR_FORM_SUB', 'Fill in the form');
  static const noForms = UiText('NEW_UI_SOLAR_NO_FORMS',
      'Required BOM form configuration is unavailable. Refresh master data to continue.');
  static const selectAvailable = UiText('COMMON_SELECT_AVAILABLE_OPTION', 'Select an available option');

  static const photos = UiText('INSTALLATION_REPORT_INSTALLATION_IMAGES', 'Installation Images');
  static const photosSub = UiText('NEW_UI_REPORT_PHOTOS_SUB', 'Photos of the installation');

  static const send = UiText('NEW_UI_SOLAR_INVOICE_SEND', 'Invoice and Send');
  static const sendSub = UiText('NEW_UI_SOLAR_INVOICE_SEND_SUB', 'Completion report, invoice number and the end user code');
  static const finishFirst = UiText('NEW_UI_AMC_FINISH_FIRST', 'Finish the other steps first');
  static const stillOpen = UiText('NEW_UI_AMC_STILL_OPEN', 'Still open: {steps}');
  static const retry = UiText('CORE_COMMON_RETRY', 'Retry');

  // Invoice and Send.
  static const completion = UiText('INSTALLATION_REPORT_INSTALLATION_COMPLETION_REPORT', 'Installation Completion Report');
  static const completionHelp =
      UiText('INSTALLATION_REPORT_COMPLETION_INSTRUCTIONS', 'Please fill out all sections of the report or upload relevant documents.');
  static const upload = UiText('INSTALLATION_REPORT_UPLOAD_PROMPT', 'Upload the relevant document.');
  static const addFile = UiText('NEW_UI_SOLAR_ADD_FILE', 'Add file');
  static const removeFile = UiText('NEW_UI_SOLAR_REMOVE_FILE', 'Remove file');
  static const pickerError = UiText('INSTALLATION_REPORT_FILE_PICKER_ERROR', 'Could not open the file picker.');
  static const invoiceNumber = UiText('INSTALLATION_REPORT_INVOICE_NUMBER', 'Manufacturer Invoice Number');
  static const codeTitle = UiText('NEW_UI_SOLAR_CODE_TITLE', 'End user code');
  static const codeHelp = UiText('NEW_UI_SOLAR_CODE_HELP', 'Send a code to the end user and enter it here to send the report.');
  static const enterCode = UiText('MACHINE_FORM_ENTER_OTP', 'Enter OTP');
  static const requestCode = UiText('MACHINE_FORM_REQUEST_OTP', 'Request OTP');
  static const resendCode = UiText('MACHINE_FORM_RESEND_OTP', 'Resend OTP');
  static const verify = UiText('MACHINE_FORM_VERIFY', 'Verify');
  static const codeRequired = UiText('MACHINE_FORM_OTP_REQUIRED', 'Enter an OTP before verification.');
  static const codeVerified = UiText('MACHINE_FORM_OTP_VERIFIED', 'OTP verified successfully.');
  static const codeResent = UiText('MACHINE_FORM_OTP_RESENT', 'A new OTP has been requested.');
  static const codeSent = UiText('MACHINE_FORM_OTP_REQUEST_SENT', 'OTP sent to the end user contact');
  static const codeFailed = UiText('MACHINE_FORM_OTP_REQUEST_FAILED', 'Failed to send OTP. Please try again.');
  static const codeNetwork = UiText('NEW_UI_SOLAR_CODE_NETWORK', 'Sending the code and checking it need network.');
  static const saveDraft = UiText('MACHINE_FORM_SAVE_AS_DRAFT', 'Save Draft');
  static const submit = UiText('CORE_COMMON_SUBMIT', 'Submit');
  static const resubmit = UiText('INSTALLATION_REPORT_RESUBMIT', 'Resubmit');
  static const verifyFirst = UiText('NEW_UI_SOLAR_VERIFY_FIRST', 'Verify the end user code first');

  // Unit step (I2; old unit pages' texts).
  static const details = UiText('ASSET_FLOW_DETAILS', 'Details');
  static const warrantyStart = UiText('ASSET_FLOW_WARRANTY_START_DATE', 'Warranty Start Date');
  static const warrantyDuration = UiText('ASSET_FLOW_WARRANTY_DURATION', 'Warranty Duration');
  static const make = UiText.direct('Make');
  static const capacity = UiText('ASSET_FLOW_CAPACITY', 'Capacity');
  static const type = UiText('ASSET_FLOW_ASSET_TYPE', 'Type');
  static const serial = UiText('ASSET_FLOW_SERIAL_NUMBER', 'Serial Number');
  static const scan = UiText('ASSET_FLOW_SCAN', 'Scan');
  static const scanSerial = UiText('ASSET_FLOW_SCAN_SERIAL_NUMBER', 'Scan Serial Number');
  static const supportingPhoto = UiText('ASSET_FLOW_SUPPORTING_PHOTO', 'Supporting Photo');
  static const images = UiText('ASSET_FLOW_IMAGES', 'Images');
  static const addAllImages = UiText('ASSET_FLOW_ADD_ALL_IMAGES', 'Add all images for');
  static const videos = UiText('ASSET_FLOW_VIDEOS', 'Videos');
  static const optional = UiText('COMMON_OPTIONAL', '(Optional)');
  static const uploadImages = UiText('ASSET_FLOW_UPLOAD_IMAGES', 'Upload Images');
  static const uploadVideos = UiText('ASSET_FLOW_UPLOAD_VIDEOS', 'Upload Videos');
  static const unitN = UiText('NEW_UI_SOLAR_UNIT_N', '{unit} {n}');
  static const save = UiText('CORE_COMMON_SAVE', 'Save');
  static const unitSaved = UiText('NEW_UI_PAGE_SAVED', '{page} saved.');
  static const required = UiText('CORE_COMMON_IS_REQUIRED', 'Required');
  static const fixFields = UiText('NEW_UI_SOLAR_FIX_FIELDS', 'Fill in the marked fields');
  static const sectionSaveFailed =
      UiText('INSTALLATION_REPORT_SECTION_SAVE_FAILED', 'Unable to save section. Please try Submit again.');
  static const saveFailed = UiText('NEW_UI_UNIT_SAVE_FAILED', "Couldn't save. Please try again.");
  static const videoFailed = UiText('MACHINE_FORM_MEDIA_PICKER_ERROR', "Couldn't use this photo. Please try again.");

  // Sending and result (I6; old sync overlay and success page texts).
  static const sending = UiText('SYNC_LOADING_SYNCING_REPORTS', 'Submitting report…');
  static const sendingWait = UiText('SYNC_LOADING_PLEASE_WAIT', 'Please wait while your report is being submitted.');
  static const sendFailed = UiText('SYNC_LOADING_FAILED', 'Submission failed');
  static const savedRetry = UiText('SYNC_LOADING_PROGRESS_SAVED_RETRY', 'Your progress has been saved. Please try again.');
  static const failureTexts = [
    UiText('SYNC_LOADING_FAILURE_PREPARATION', 'Unable to prepare the report for submission.'),
    UiText('SYNC_LOADING_FAILURE_MEDIA', 'Unable to upload the required files.'),
    UiText('SYNC_LOADING_FAILURE_BOM', 'Unable to submit the bill of materials.'),
    UiText('SYNC_LOADING_FAILURE_ASSETS', 'Unable to submit the assets.'),
    UiText('SYNC_LOADING_FAILURE_ASSET_VERIFICATION', 'Unable to verify the submitted assets.'),
    UiText('SYNC_LOADING_FAILURE_WORKFLOW', 'Unable to complete the report submission.'),
    UiText('SYNC_LOADING_FAILURE_CLEANUP', 'The report was submitted, but local cleanup could not be completed.'),
    UiText('SYNC_LOADING_FAILURE_GENERIC', 'Unable to submit this report.'),
  ];
  // Bulk Sync (old sync page).
  static const preparingSync = UiText('SYNC_LOADING_PREPARING_SYNC', 'Preparing submission…');
  static const syncDone = UiText('SYNC_LOADING_SUCCESSFUL', 'Submission successful');
  static const syncCount = UiText('NEW_UI_SYNC_COUNT', '{done} of {total} reports completed');
  static const sentTitle = UiText('MACHINE_FORM_SUBMITTED_SUCCESSFULLY', 'Submitted Successfully');
  static const sentBody = UiText('MACHINE_FORM_SUBMITTED_DESCRIPTION', 'The installation report has been submitted successfully.');
  static const backToNewReports = UiText('INSTALLATION_REPORT_BACK_TO_NEW_REPORTS', 'Back to New Reports');
  static const home = UiText('COMMON_HOME', 'Home');
  static const draftSaved = UiText('MACHINE_FORM_DATA_SAVED_SUCCESSFULLY', 'Data Saved Successfully');
  static const draftSavedBody =
      UiText('MACHINE_FORM_DATA_SAVED_DESCRIPTION', 'The installation report has been saved successfully.');
}
