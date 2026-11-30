library i18;

const common = Common();
const welcome = Welcome();
const login = Login();
const home = Home();
const installationReportHome = InstallationReportHome();
const machineForm = MachineForm();
const assetFlow = AssetFlow();
const installationReport = InstallationReport();
const scanner = Scanner();
const syncLoading = SyncLoading();

// AMC. Key strings must stay exactly as they are, so the uploaded
// localization messages apply unchanged.
const amcCommon = AmcCommon();
const amcHome = AmcHome();
const amcReportHome = AmcReportHome();
const amcSelectFacility = AmcSelectFacility();
const amcDynamicForm = AmcDynamicForm();
const amcForm = AmcFormText();
const amcSystemStatus = AmcSystemStatusText();
const amcOtp = AmcOtp();
const amcDraft = AmcDraft();
const amcInbox = AmcInbox();
const amcMediaUpload = AmcMediaUpload();
const amcBookmarks = AmcBookmarks();
const amcSchedule = AmcScheduleText();
const inbox = Inbox();
const sharedCards = SharedCards();
const submitForApproval = SubmitForApproval();

class Common {
  const Common();

  String get appName => 'COMMON_APP_NAME';
  String get appDescriptor => 'COMMON_APP_DESCRIPTOR';
  String get requiredMessage => 'COMMON_REQUIRED_MESSAGE';
  String get poweredBy => 'COMMON_POWERED_BY';
  String get sort => 'COMMON_SORT';
  String get clear => 'COMMON_CLEAR';
  String get back => 'COMMON_BACK';
  String get status => 'COMMON_STATUS';
  String get yes => 'COMMON_YES';
  String get no => 'COMMON_NO';
  String get settings => 'COMMON_SETTINGS';
  String get home => 'COMMON_HOME';
  String get next => 'COMMON_NEXT';
  String get submit => 'COMMON_SUBMIT';
  String get selectAvailableOption => 'COMMON_SELECT_AVAILABLE_OPTION';
  String get optional => 'COMMON_OPTIONAL';
  String get name => 'COMMON_NAME';
  String get type => 'COMMON_TYPE';
  String get count => 'COMMON_COUNT';
  String get edit => 'COMMON_EDIT';
  String get add => 'COMMON_ADD';
  String get view => 'COMMON_VIEW';
  String get required => 'COMMON_REQUIRED';
  String get logout => 'COMMON_LOGOUT';
  String get retry => 'COMMON_RETRY';
  String get loading => 'COMMON_LOADING';
  String get loadingSchema => 'CORE_COMMON_LOADING_SCHEMA';
  String get formSchemaMissing => 'CORE_COMMON_FORM_SCHEMA_MISSING';
  String get isRequired => 'CORE_COMMON_IS_REQUIRED';
  String get hasInvalidFormat => 'CORE_COMMON_HAS_INVALID_FORMAT';
  String get mustBeNumber => 'CORE_COMMON_MUST_BE_NUMBER';
  String get belowMinimum => 'CORE_COMMON_BELOW_MINIMUM';
  String get aboveMaximum => 'CORE_COMMON_ABOVE_MAXIMUM';
  String get pleaseCorrect => 'CORE_COMMON_PLEASE_CORRECT';
  String get somethingWentWrong => 'COMMON_SOMETHING_WENT_WRONG';
  String get sessionExpired => 'COMMON_SESSION_EXPIRED';
}

class Welcome {
  const Welcome();

  String get welcomeTitle => 'WELCOME_TITLE';
  String get welcomeDescription => 'WELCOME_DESCRIPTION';
  String get proceed => 'WELCOME_PROCEED';

  String get viewFacilitiesTitle => 'WELCOME_ITEM_VIEW_FACILITIES_TITLE';
  String get viewFacilitiesDescription =>
      'WELCOME_ITEM_VIEW_FACILITIES_DESCRIPTION';
  String get createReportsTitle => 'WELCOME_ITEM_CREATE_REPORTS_TITLE';
  String get createReportsDescription =>
      'WELCOME_ITEM_CREATE_REPORTS_DESCRIPTION';
  String get saveReportsTitle => 'WELCOME_ITEM_SAVE_REPORTS_TITLE';
  String get saveReportsDescription => 'WELCOME_ITEM_SAVE_REPORTS_DESCRIPTION';
  String get submitForApprovalTitle => 'WELCOME_ITEM_SUBMIT_FOR_APPROVAL_TITLE';
  String get submitForApprovalDescription =>
      'WELCOME_ITEM_SUBMIT_FOR_APPROVAL_DESCRIPTION';
  String get editReportsTitle => 'WELCOME_ITEM_EDIT_REPORTS_TITLE';
  String get editReportsDescription => 'WELCOME_ITEM_EDIT_REPORTS_DESCRIPTION';
}

class Login {
  const Login();

  String get login => 'LOGIN_TITLE';
  String get userId => 'LOGIN_USER_ID';
  String get password => 'LOGIN_PASSWORD';
  String get rememberMe => 'LOGIN_REMEMBER_ME';
  String get consentPrefix => 'LOGIN_CONSENT_PREFIX';
  String get privacyPolicy => 'LOGIN_PRIVACY_POLICY';
  String get consentConnector => 'LOGIN_CONSENT_CONNECTOR';
  String get termsOfUse => 'LOGIN_TERMS_OF_USE';
  String get policyUrlNotConfigured => 'LOGIN_POLICY_URL_NOT_CONFIGURED';
  String get accessRoleRequired => 'LOGIN_ACCESS_ROLE_REQUIRED';
  String get loginFailed => 'LOGIN_FAILED';
  String get missingUserData => 'LOGIN_MISSING_USER_DATA';
  String get errorNoNetwork => 'LOGIN_ERROR_NO_NETWORK';
  String get errorNoInternet => 'LOGIN_ERROR_NO_INTERNET';
  String get errorConnectionFailed => 'LOGIN_ERROR_CONNECTION_FAILED';
  String get errorRequestTimeout => 'LOGIN_ERROR_REQUEST_TIMEOUT';
  String get errorServer => 'LOGIN_ERROR_SERVER';
  String get errorInvalidCredentials => 'LOGIN_ERROR_INVALID_CREDENTIALS';
}

class Home {
  const Home();

  String get quickActions => 'HOME_QUICK_ACTIONS';
  String get installationReport => 'HOME_INSTALLATION_REPORT';
  String get syncPending => 'HOME_SYNC_PENDING';
  String get myReports => 'HOME_MY_REPORTS';
  String get assigned => 'HOME_ASSIGNED';
  String get pendingApproval => 'HOME_PENDING_APPROVAL';
  String get approved => 'HOME_APPROVED';
  String get resubmissionNeeded => 'HOME_RESUBMISSION_NEEDED';
  String get syncPendingWarning => 'HOME_SYNC_PENDING_WARNING';
  String get pendingSyncDescription => 'HOME_PENDING_SYNC_DESCRIPTION';
  String get help => 'HOME_HELP';
  String get homeActionNotConnected => 'HOME_ACTION_NOT_CONNECTED';
}

class InstallationReportHome {
  const InstallationReportHome();

  String get installationReportHome => 'INSTALLATION_REPORT_HOME_TITLE';
  String get newReport => 'INSTALLATION_REPORT_HOME_NEW_REPORT';
  String get newReportDescription =>
      'INSTALLATION_REPORT_HOME_NEW_REPORT_DESCRIPTION';
  String get pendingApprovalDescription =>
      'INSTALLATION_REPORT_HOME_PENDING_APPROVAL_DESCRIPTION';
  String get resubmissionNeededSingleLine =>
      'INSTALLATION_REPORT_HOME_RESUBMISSION_NEEDED_SINGLE_LINE';
  String get resubmissionDescription =>
      'INSTALLATION_REPORT_HOME_RESUBMISSION_DESCRIPTION';
  String get approvedDescription =>
      'INSTALLATION_REPORT_HOME_APPROVED_DESCRIPTION';
  String get searchHealthFacility =>
      'INSTALLATION_REPORT_HOME_SEARCH_HEALTH_FACILITY';
  String get sortBy => 'INSTALLATION_REPORT_HOME_SORT_BY';
  String get submissionDate => 'INSTALLATION_REPORT_HOME_SUBMISSION_DATE';
  String get newestFirst => 'INSTALLATION_REPORT_HOME_NEWEST_FIRST';
  String get oldestFirst => 'INSTALLATION_REPORT_HOME_OLDEST_FIRST';
  String get startDate => 'INSTALLATION_REPORT_HOME_START_DATE';
  String get endDate => 'INSTALLATION_REPORT_HOME_END_DATE';
  String get state => 'INSTALLATION_REPORT_HOME_STATE';
  String get district => 'INSTALLATION_REPORT_HOME_DISTRICT';
  String get block => 'INSTALLATION_REPORT_HOME_BLOCK';
  String get pendingInstallation =>
      'INSTALLATION_REPORT_HOME_PENDING_INSTALLATION';
  String get startInstallationReport =>
      'INSTALLATION_REPORT_HOME_START_INSTALLATION_REPORT';
  String get resumeInstallationReport =>
      'INSTALLATION_REPORT_HOME_RESUME_INSTALLATION_REPORT';
  String get submitForApproval =>
      'INSTALLATION_REPORT_HOME_SUBMIT_FOR_APPROVAL';
  String get viewSummary => 'INSTALLATION_REPORT_HOME_VIEW_SUMMARY';
  String get viewDetails => 'INSTALLATION_REPORT_HOME_VIEW_DETAILS';
  String get resubmitForApproval =>
      'INSTALLATION_REPORT_HOME_RESUBMIT_FOR_APPROVAL';
  String get reportActionNotConnected =>
      'INSTALLATION_REPORT_HOME_REPORT_ACTION_NOT_CONNECTED';
  String get noReportsFound => 'INSTALLATION_REPORT_HOME_NO_REPORTS_FOUND';
  String get pendingOtpApproval => 'DRAFT_PENDING_OTP_APPROVAL';
  String get pendingApprovalTab => 'DRAFT_PENDING_APPROVAL';
  String get noDraftsToDisplay => 'DRAFT_NO_DRAFTS_TO_DISPLAY';
  String get sync => 'DRAFT_SYNC';
}

class MachineForm {
  const MachineForm();

  String get machineReportTitle => 'MACHINE_FORM_MACHINE_REPORT_TITLE';
  String get poNumber => 'MACHINE_FORM_PO_NUMBER';
  String get enterPoNumber => 'MACHINE_FORM_ENTER_PO_NUMBER';
  String get machineSerialNumber => 'MACHINE_FORM_MACHINE_SERIAL_NUMBER';
  String get enterSerialNumber => 'MACHINE_FORM_ENTER_SERIAL_NUMBER';
  String get manufacturerInvoiceNumber =>
      'MACHINE_FORM_MANUFACTURER_INVOICE_NUMBER';
  String get enterInvoiceNumber => 'MACHINE_FORM_ENTER_INVOICE_NUMBER';
  String get machineCapacity => 'MACHINE_FORM_MACHINE_CAPACITY';
  String get enterCapacity => 'MACHINE_FORM_ENTER_CAPACITY';
  String get warrantyYears => 'MACHINE_FORM_WARRANTY_YEARS';
  String get enterYears => 'MACHINE_FORM_ENTER_YEARS';
  String get electricBoard => 'MACHINE_FORM_ELECTRIC_BOARD';
  String get rawMaterialDemo => 'MACHINE_FORM_RAW_MATERIAL_DEMO';
  String get photoWithEndUser => 'MACHINE_FORM_PHOTO_WITH_END_USER';
  String get takePhoto => 'MACHINE_FORM_TAKE_PHOTO';
  String get takeVideo => 'MACHINE_FORM_TAKE_VIDEO';
  String get camera => 'MACHINE_FORM_CAMERA';
  String get myFiles => 'MACHINE_FORM_MY_FILES';
  String get replace => 'MACHINE_FORM_REPLACE';
  String get trainedEndUser => 'MACHINE_FORM_TRAINED_END_USER';
  String get validateTrainingOtp => 'MACHINE_FORM_VALIDATE_TRAINING_OTP';
  String get validateInstallationOtp =>
      'MACHINE_FORM_VALIDATE_INSTALLATION_OTP';
  String get enterOtp => 'MACHINE_FORM_ENTER_OTP';
  String get verify => 'MACHINE_FORM_VERIFY';
  String get resendOtp => 'MACHINE_FORM_RESEND_OTP';
  String get requestOtp => 'MACHINE_FORM_REQUEST_OTP';
  String get otpRequired => 'MACHINE_FORM_OTP_REQUIRED';
  String get otpVerified => 'MACHINE_FORM_OTP_VERIFIED';
  String get otpResent => 'MACHINE_FORM_OTP_RESENT';
  String get otpRequestSent => 'MACHINE_FORM_OTP_REQUEST_SENT';
  String get otpRequestFailed => 'MACHINE_FORM_OTP_REQUEST_FAILED';
  String get mediaPickerError => 'MACHINE_FORM_MEDIA_PICKER_ERROR';
  String get cameraPermissionRequired =>
      'MACHINE_FORM_CAMERA_PERMISSION_REQUIRED';
  String get galleryPermissionRequired =>
      'MACHINE_FORM_GALLERY_PERMISSION_REQUIRED';
  String get locationPermissionRequired =>
      'MACHINE_FORM_LOCATION_PERMISSION_REQUIRED';
  String get saveAsDraft => 'MACHINE_FORM_SAVE_AS_DRAFT';
  String get submitReport => 'MACHINE_FORM_SUBMIT_REPORT';
  String get dataSavedSuccessfully => 'MACHINE_FORM_DATA_SAVED_SUCCESSFULLY';
  String get dataSavedDescription => 'MACHINE_FORM_DATA_SAVED_DESCRIPTION';
  String get submittedSuccessfully => 'MACHINE_FORM_SUBMITTED_SUCCESSFULLY';
  String get submittedDescription => 'MACHINE_FORM_SUBMITTED_DESCRIPTION';
}

class AssetFlow {
  const AssetFlow();

  String get assetCountTitle => 'ASSET_FLOW_ASSET_COUNT_TITLE';
  String get chooseAssetCount => 'ASSET_FLOW_CHOOSE_ASSET_COUNT';
  String get batteries => 'ASSET_FLOW_BATTERIES';
  String get inverters => 'ASSET_FLOW_INVERTERS';
  String get panels => 'ASSET_FLOW_PANELS';
  String get selectAssetTypeTitle => 'ASSET_FLOW_SELECT_ASSET_TYPE_TITLE';
  String get selectAssetType => 'ASSET_FLOW_SELECT_ASSET_TYPE';
  String get specifications => 'ASSET_FLOW_SPECIFICATIONS';
  String get system => 'ASSET_FLOW_SYSTEM';
  String get solution => 'ASSET_FLOW_SOLUTION';
  String get totalCapacity => 'ASSET_FLOW_TOTAL_CAPACITY';
  String get unit => 'ASSET_FLOW_UNIT';
  String get details => 'ASSET_FLOW_DETAILS';
  String get warrantyStartDate => 'ASSET_FLOW_WARRANTY_START_DATE';
  String get warrantyDuration => 'ASSET_FLOW_WARRANTY_DURATION';
  String get brand => 'ASSET_FLOW_BRAND';
  String get serialNumber => 'ASSET_FLOW_SERIAL_NUMBER';
  String get scan => 'ASSET_FLOW_SCAN';
  String get scanSerialNumber => 'ASSET_FLOW_SCAN_SERIAL_NUMBER';
  String get supportingPhoto => 'ASSET_FLOW_SUPPORTING_PHOTO';
  String get capacity => 'ASSET_FLOW_CAPACITY';
  String get assetType => 'ASSET_FLOW_ASSET_TYPE';
  String get uploadImages => 'ASSET_FLOW_UPLOAD_IMAGES';
  String get uploadVideos => 'ASSET_FLOW_UPLOAD_VIDEOS';
  String get images => 'ASSET_FLOW_IMAGES';
  String get videos => 'ASSET_FLOW_VIDEOS';
  String get addAllImages => 'ASSET_FLOW_ADD_ALL_IMAGES';
  String get summary => 'ASSET_FLOW_SUMMARY';
  String get healthFacilityDetails => 'ASSET_FLOW_HEALTH_FACILITY_DETAILS';
  String get addMoreAssets => 'ASSET_FLOW_ADD_MORE_ASSETS';
}

class InstallationReport {
  const InstallationReport();

  String get installationCompletionReport =>
      'INSTALLATION_REPORT_INSTALLATION_COMPLETION_REPORT';
  String get completionInstructions =>
      'INSTALLATION_REPORT_COMPLETION_INSTRUCTIONS';
  String get sectionSaveFailed => 'INSTALLATION_REPORT_SECTION_SAVE_FAILED';
  String get backToNewReports => 'INSTALLATION_REPORT_BACK_TO_NEW_REPORTS';
  String get systemParameters => 'INSTALLATION_REPORT_SYSTEM_PARAMETERS';
  String get bomSolarSystem => 'INSTALLATION_REPORT_BOM_SOLAR_SYSTEM';
  String get bomRms => 'INSTALLATION_REPORT_BOM_RMS';
  String get bomLoadWiring => 'INSTALLATION_REPORT_BOM_LOAD_WIRING';
  String get bomLuminaries => 'INSTALLATION_REPORT_BOM_LUMINARIES';
  String get installationImages => 'INSTALLATION_REPORT_INSTALLATION_IMAGES';
  String get dynamicFormNotConnected =>
      'INSTALLATION_REPORT_DYNAMIC_FORM_NOT_CONNECTED';
  String get uploadPrompt => 'INSTALLATION_REPORT_UPLOAD_PROMPT';
  String get invoiceNumber => 'INSTALLATION_REPORT_INVOICE_NUMBER';
  String get uploadPdf => 'INSTALLATION_REPORT_UPLOAD_PDF';
  String get filePickerError => 'INSTALLATION_REPORT_FILE_PICKER_ERROR';
  String get rejectionReasons => 'INSTALLATION_REPORT_REJECTION_REASONS';
  String get incorrectInstallationDetails =>
      'INSTALLATION_REPORT_INCORRECT_INSTALLATION_DETAILS';
  String get rejectedSerialReason =>
      'INSTALLATION_REPORT_REJECTED_SERIAL_REASON';
  String get resubmit => 'INSTALLATION_REPORT_RESUBMIT';
  String get completeBeforeResubmitting =>
      'INSTALLATION_REPORT_COMPLETE_BEFORE_RESUBMITTING';
}

class SyncLoading {
  const SyncLoading();

  String get preparingSync => 'SYNC_LOADING_PREPARING_SYNC';
  String get syncingReports => 'SYNC_LOADING_SYNCING_REPORTS';
  String get successful => 'SYNC_LOADING_SUCCESSFUL';
  String get failed => 'SYNC_LOADING_FAILED';
  String get pleaseWait => 'SYNC_LOADING_PLEASE_WAIT';
  String get somethingWentWrong => 'SYNC_LOADING_SOMETHING_WENT_WRONG';
  String get failurePreparation => 'SYNC_LOADING_FAILURE_PREPARATION';
  String get failureMedia => 'SYNC_LOADING_FAILURE_MEDIA';
  String get failureBom => 'SYNC_LOADING_FAILURE_BOM';
  String get failureAssets => 'SYNC_LOADING_FAILURE_ASSETS';
  String get failureAssetVerification =>
      'SYNC_LOADING_FAILURE_ASSET_VERIFICATION';
  String get failureWorkflow => 'SYNC_LOADING_FAILURE_WORKFLOW';
  String get failureCleanup => 'SYNC_LOADING_FAILURE_CLEANUP';
  String get failureGeneric => 'SYNC_LOADING_FAILURE_GENERIC';
  String get progressSavedRetry => 'SYNC_LOADING_PROGRESS_SAVED_RETRY';
  String get of => 'SYNC_LOADING_OF';
  String get completedSuffix => 'SYNC_LOADING_COMPLETED_SUFFIX';
}

class Scanner {
  const Scanner();

  String get scannerTitle => 'SCANNER_TITLE';
  String get scanInstruction => 'SCANNER_SCAN_INSTRUCTION';
  String get enterManualCode => 'SCANNER_ENTER_MANUAL_CODE';
  String get uploadFromGallery => 'SCANNER_UPLOAD_FROM_GALLERY';
  String get scannerUnavailable => 'SCANNER_UNAVAILABLE';
}

/// `Common` keys used by the AMC screens (`CORE_COMMON_*` strings, where
/// this app's own [Common] uses `COMMON_*`).
class AmcCommon {
  const AmcCommon();

  String get back => 'CORE_COMMON_BACK';
  String get help => 'CORE_COMMON_HELP';
  String get status => 'CORE_COMMON_STATUS';
  String get state => 'CORE_COMMON_STATE';
  String get district => 'CORE_COMMON_DISTRICT';
  String get block => 'CORE_COMMON_BLOCK';
  String get sort => 'CORE_COMMON_SORT';
  String get sortBy => 'CORE_COMMON_SORT_BY';
  String get clear => 'CORE_COMMON_CLEAR';
  String get newestFirst => 'CORE_COMMON_NEWEST_FIRST';
  String get oldestFirst => 'CORE_COMMON_OLDEST_FIRST';
  String get retry => 'CORE_COMMON_RETRY';
  String get loading => 'CORE_COMMON_LOADING';
  String get loadingAppData => 'CORE_COMMON_LOADING_APP_DATA';
  String get loadingSchema => 'CORE_COMMON_LOADING_SCHEMA';
  String get formSchemaMissing => 'CORE_COMMON_FORM_SCHEMA_MISSING';
  String get isRequired => 'CORE_COMMON_IS_REQUIRED';
  String get hasInvalidFormat => 'CORE_COMMON_HAS_INVALID_FORMAT';
  String get mustBeNumber => 'CORE_COMMON_MUST_BE_NUMBER';
  String get belowMinimum => 'CORE_COMMON_BELOW_MINIMUM';
  String get aboveMaximum => 'CORE_COMMON_ABOVE_MAXIMUM';
  String get pleaseCorrect => 'CORE_COMMON_PLEASE_CORRECT';
  String get coreCommonNext => 'CORE_COMMON_NEXT';
  String get coreCommonSubmit => 'CORE_COMMON_SUBMIT';
  String get backToHome => 'CORE_COMMON_BACK_TO_HOME';
  String get images => 'CORE_COMMON_IMAGES';
  String get couldNotFetchLocation => 'CORE_COMMON_COULD_NOT_FETCH_LOCATION';
  String get noMatchingFacilitiesFound => 'COMMON_NO_MATCHING_FACILITIES_FOUND';
  String get submissionDate => 'CORE_COMMON_SUBMISSION_DATE';
  String get approvedDate => 'CORE_COMMON_APPROVED_DATE';
  String get rejectedDate => 'CORE_COMMON_REJECTED_DATE';
  String get somethingWentWrong => 'HOME_SOMETHING_WENT_WRONG';
}

class AmcHome {
  const AmcHome();

  String get formSchemaLoadFailed => 'AMC_HOME_FORM_SCHEMA_LOAD_FAILED';
  String get amcReport => 'AMC_HOME_AMC_REPORT';
  String get dataSync => 'AMC_HOME_DATA_SYNC';
  String get viewSchedule => 'AMC_HOME_VIEW_SCHEDULE';
}

/// View Schedule. `{days}`, `{count}`, `{date}` and `{path}` are
/// replaced in the app.
class AmcScheduleText {
  const AmcScheduleText();

  String get title => 'AMC_SCHEDULE_TITLE';
  String get periodPrompt => 'AMC_SCHEDULE_PERIOD_PROMPT';
  String get periodDays => 'AMC_SCHEDULE_PERIOD_DAYS';
  String get count => 'AMC_SCHEDULE_COUNT';
  String get due => 'AMC_SCHEDULE_DUE';
  String get endUserName => 'AMC_SCHEDULE_END_USER_NAME';
  String get phone => 'AMC_SCHEDULE_PHONE';
  String get scheduledDate => 'AMC_SCHEDULE_SCHEDULED_DATE';
  String get machines => 'AMC_SCHEDULE_MACHINES';
  String get machineNotInstalled => 'AMC_SCHEDULE_MACHINE_NOT_INSTALLED';
  String get empty => 'AMC_SCHEDULE_EMPTY';
  String get loadFailed => 'AMC_SCHEDULE_LOAD_FAILED';
  String get offline => 'AMC_SCHEDULE_OFFLINE';
  String get download => 'AMC_SCHEDULE_DOWNLOAD';
  String get downloaded => 'AMC_SCHEDULE_DOWNLOADED';
  String get downloadFailed => 'AMC_SCHEDULE_DOWNLOAD_FAILED';
  String get noAppToOpen => 'AMC_SCHEDULE_NO_APP_TO_OPEN';
  String get open => 'AMC_SCHEDULE_OPEN';
}

class AmcReportHome {
  const AmcReportHome();

  String get installationReport => 'AMC_REPORT_HOME_INSTALLATION_REPORT';
  String get newAmcReport => 'AMC_REPORT_HOME_NEW_AMC_REPORT';
  String get newAmcReportDescription =>
      'AMC_REPORT_HOME_NEW_AMC_REPORT_DESCRIPTION';
  String get inboxDescription => 'AMC_REPORT_HOME_INBOX_DESCRIPTION';
  String get pendingApprovalDescription =>
      'AMC_REPORT_HOME_PENDING_APPROVAL_DESCRIPTION';
}

class AmcSelectFacility {
  const AmcSelectFacility();

  String get title => 'AMC_SELECT_FACILITY_TITLE';
  String get noVisitsFound => 'AMC_SELECT_FACILITY_NO_VISITS_FOUND';
  String get failedToLoadVisits => 'AMC_SELECT_FACILITY_FAILED_TO_LOAD_VISITS';
  String get amcDate => 'AMC_SELECT_FACILITY_AMC_DATE';
  String get amcNumber => 'AMC_NUMBER';
  String get report => 'AMC_SELECT_FACILITY_REPORT';
  String get submitForApproval => 'AMC_SELECT_FACILITY_SUBMIT_FOR_APPROVAL';
  String get delayedFilter => 'AMC_SELECT_FACILITY_DELAYED_FILTER';
  String get noDelayedVisitsFound =>
      'AMC_SELECT_FACILITY_NO_DELAYED_VISITS_FOUND';
}

class AmcDynamicForm {
  const AmcDynamicForm();

  String get loading => 'AMC_DYNAMIC_FORM_LOADING';
}

/// Livelihood AMC report form. The field labels, section headings and
/// options are in the form's MDMS record (`AMC_FORM_*`).
class AmcFormText {
  const AmcFormText();

  String get naNote => 'AMC_FORM_NA_NOTE';
  String get photoRequired => 'AMC_FORM_PHOTO_REQUIRED';
}

/// Pre-report system status questions.
class AmcSystemStatusText {
  const AmcSystemStatusText();

  String get title => 'AMC_SYSTEM_STATUS_TITLE';
  String get description => 'AMC_SYSTEM_STATUS_DESCRIPTION';
  String get inUseQuestion => 'AMC_SYSTEM_STATUS_IN_USE_QUESTION';
  String get functionalQuestion => 'AMC_SYSTEM_STATUS_FUNCTIONAL_QUESTION';
  String get functionalSolarOnly => 'AMC_SYSTEM_STATUS_FUNCTIONAL_SOLAR_ONLY';
  String get pocNotified => 'AMC_SYSTEM_STATUS_POC_NOTIFIED';
  String get pocNotifyQueued => 'AMC_SYSTEM_STATUS_POC_NOTIFY_QUEUED';
  String get pocNotifyFailed => 'AMC_SYSTEM_STATUS_POC_NOTIFY_FAILED';
}

class AmcOtp {
  const AmcOtp();

  String get resendSuccess => 'AMC_OTP_RESEND_SUCCESS';
  String get verifySuccess => 'AMC_OTP_VERIFY_SUCCESS';
  String get resending => 'AMC_OTP_RESENDING';
  String get instruction => 'AMC_OTP_INSTRUCTION';
  String get enterCode => 'AMC_OTP_ENTER_CODE';
  String get resendCode => 'AMC_OTP_RESEND_CODE';
  String get amcOtpReceiverInstruction1 => 'AMC_OTP_RECEIVER_INSTRUCTION_1';
  String get amcOtpReceiverInstruction2 => 'AMC_OTP_RECEIVER_INSTRUCTION_2';
  String get amcOtpMaskedPhone => 'AMC_OTP_MASKED_PHONE';
  String get amcOtpNetworkWarning => 'AMC_OTP_NETWORK_WARNING';

  // Verification outcome and actionable errors.
  String get offline => 'AMC_OTP_OFFLINE';
  String get serverUnreachable => 'AMC_OTP_SERVER_UNREACHABLE';
  String get invalidCode => 'AMC_OTP_INVALID_CODE';
  String get submitFailed => 'AMC_OTP_SUBMIT_FAILED';
  String get resendFailed => 'AMC_OTP_RESEND_FAILED';
  String get reportApproved => 'AMC_OTP_REPORT_APPROVED';
  String get reportSentForReview => 'AMC_OTP_REPORT_SENT_FOR_REVIEW';

  String get otpPlaceholder => 'OTP_PLACEHOLDER';
}

class AmcDraft {
  const AmcDraft();

  String get pendingOtpApproval => 'AMC_DRAFT_PENDING_OTP_APPROVAL';
  String get pendingApproval => 'AMC_DRAFT_PENDING_APPROVAL';
  String get noDraftsToDisplay => 'AMC_DRAFT_NO_DRAFTS_TO_DISPLAY';
  String get amcDraftPendingCompletionApproval =>
      'AMC_DRAFT_PENDING_COMPLETION_CODE_APPROVAL';
}

class AmcInbox {
  const AmcInbox();

  String get noVisitsToDisplay => 'AMC_INBOX_NO_VISITS_TO_DISPLAY';
}

class AmcMediaUpload {
  const AmcMediaUpload();

  String get selfieInstruction => 'AMC_MEDIA_UPLOAD_SELFIE_INSTRUCTION';

  // Mandatory verification photograph.
  String get verificationPhotoTitle =>
      'AMC_MEDIA_UPLOAD_VERIFICATION_PHOTO_TITLE';
  String get verificationPhotoInstruction =>
      'AMC_MEDIA_UPLOAD_VERIFICATION_PHOTO_INSTRUCTION';
  String get photoRequired => 'AMC_MEDIA_UPLOAD_PHOTO_REQUIRED';
  String get saveAndNext => 'AMC_MEDIA_UPLOAD_SAVE_AND_NEXT';
  String get reportSaved => 'AMC_MEDIA_UPLOAD_REPORT_SAVED';
  String get photoSaveFailed => 'AMC_MEDIA_UPLOAD_PHOTO_SAVE_FAILED';
}

class AmcBookmarks {
  const AmcBookmarks();

  String get onlineRequired => 'AMC_BOOKMARKS_ONLINE_REQUIRED';
  String get filter => 'AMC_BOOKMARKS_FILTER';
  String get title => 'AMC_BOOKMARKS_TITLE';
  String get description => 'AMC_BOOKMARKS_DESCRIPTION';
  String get add => 'AMC_BOOKMARKS_ADD';
  String get remove => 'AMC_BOOKMARKS_REMOVE';
  String get empty => 'AMC_BOOKMARKS_EMPTY';
  String get saveFailed => 'AMC_BOOKMARKS_SAVE_FAILED';
  String get savedAt => 'AMC_BOOKMARKS_SAVED_AT';
}

class Inbox {
  const Inbox();

  String get rejected => 'INBOX_REJECTED';
  String get approved => 'INBOX_APPROVED';
  String get title => 'INBOX_TITLE';
  String get searchHealthFacility => 'INBOX_SEARCH_HEALTH_FACILITY';
}

class SharedCards {
  const SharedCards();

  String get viewSummary => 'SHARED_CARDS_VIEW_SUMMARY';
  String get submitForApproval => 'SHARED_CARDS_SUBMIT_FOR_APPROVAL';
  String get viewReport => 'SHARED_CARDS_VIEW_REPORT';
}

class SubmitForApproval {
  const SubmitForApproval();

  String get view => 'SUBMIT_FOR_APPROVAL_VIEW';
  String get rejectionReasons => 'SUBMIT_FOR_APPROVAL_REJECTION_REASONS';
  String get reason => 'SUBMIT_FOR_APPROVAL_REASON';
}
