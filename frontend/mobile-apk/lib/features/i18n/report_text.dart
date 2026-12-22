import 'ui_text.dart';

/// Texts shared by the report screens (step hub, photos, file viewer). Same
/// `NEW_UI_` keys as E4H's report screens, so one upload covers both apps;
/// old keys where the old pages had the text.
abstract final class ReportText {
  static const stepsDone = UiText('NEW_UI_REPORT_STEPS_DONE', '{n} of {m} steps done');

  // Step states (hub chips).
  static const done = UiText('NEW_UI_REPORT_STEP_DONE', 'Done');
  static const inProgress = UiText('NEW_UI_STATUS_IN_PROGRESS', 'In progress');
  static const notStarted = UiText('NEW_UI_REPORT_STEP_NOT_STARTED', 'Not started');
  static const locked = UiText('NEW_UI_REPORT_STEP_LOCKED', 'Locked');
  static const view = UiText('NEW_UI_REPORT_STEP_VIEW', 'View');

  // Photos.
  static const addPhoto = UiText('NEW_UI_UNIT_ADD_PHOTO', 'Add photo');
  static const removePhoto = UiText('NEW_UI_UNIT_REMOVE_PHOTO', 'Remove photo');
  static const replacePhoto = UiText('NEW_UI_PHOTOS_REPLACE', 'Replace photo');
  static const photoN = UiText('NEW_UI_PHOTOS_PHOTO_N', 'Photo {n}');
  static const takePhoto = UiText('NEW_UI_UNIT_TAKE_PHOTO', 'Take photo');
  static const takePhotoSub = UiText('NEW_UI_UNIT_TAKE_PHOTO_SUB', 'Use the phone camera');
  static const uploadPhoto = UiText('NEW_UI_UNIT_UPLOAD_PHOTO', 'Upload from phone');
  static const uploadPhotoSub = UiText('NEW_UI_UNIT_UPLOAD_PHOTO_SUB', 'Pick a photo from the gallery');
  static const photoFailed = UiText('MACHINE_FORM_MEDIA_PICKER_ERROR', "Couldn't use this photo. Please try again.");
  static const galleryPermission =
      UiText('MACHINE_FORM_GALLERY_PERMISSION_REQUIRED', 'Gallery permission is needed to pick photos.');
  static const noLocation = UiText('CORE_COMMON_COULD_NOT_FETCH_LOCATION', 'Could not fetch the location');
  static const save = UiText('NEW_UI_FORM_SAVE', 'Save');

  // File viewer.
  static const viewerPlay = UiText('NEW_UI_VIEWER_PLAY', 'Play');
  static const viewerPause = UiText('NEW_UI_VIEWER_PAUSE', 'Pause');
  static const documents = UiText('NEW_UI_REPORT_DOCUMENTS', 'Report documents');
  static const viewerClose = UiText('NEW_UI_VIEWER_CLOSE', 'Close');
  static const viewerFailed = UiText('NEW_UI_VIEWER_FAILED', "Couldn't open this file.");

  // Rejections.
  static const rejectedOn = UiText('NEW_UI_REJ_ON', 'Rejected on {date}');
  static const reviewer = UiText('NEW_UI_REJ_REVIEWER', 'Reviewer:');

  // Form step (I3; same keys as E4H's form renderer).
  static const select = UiText('NEW_UI_UNIT_SELECT', 'Select');
  static const enterValue = UiText('NEW_UI_FORM_ENTER_VALUE', 'Enter value');
  static const enterNumber = UiText('NEW_UI_FORM_ENTER_NUMBER', 'Enter number');
  static const enterMobile = UiText('NEW_UI_FORM_ENTER_MOBILE', 'Enter 10-digit mobile number');
  static const invalidMobile = UiText('NEW_UI_FORM_INVALID_MOBILE', 'Enter a valid 10-digit mobile number');
  static const enterANumber = UiText('NEW_UI_FORM_ENTER_A_NUMBER', 'Enter a number');
  static const cancel = UiText('NEW_UI_CANCEL', 'Cancel');
  static const formMissing = UiText('CORE_COMMON_FORM_SCHEMA_MISSING', "This form isn't on the phone yet. Sync and try again.");
  static const toFill = UiText('NEW_UI_FORM_TO_FILL', '{n} to fill');
  static const pickDate = UiText('NEW_UI_PICK_DATE', 'Select date');
  static const pickTime = UiText('NEW_UI_PICK_TIME', 'Select time');
  static const pickSelect = UiText('NEW_UI_PICK_SELECT', 'Select');
  static const selectAvailable = UiText('COMMON_SELECT_AVAILABLE_OPTION', 'Select an available option');
}
