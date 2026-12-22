import 'ui_text.dart';

/// Texts of the machine report (I7). Old machine form keys where it had the
/// text (English from the prod localisation).
abstract final class MachineText {
  static const title = UiText('MACHINE_FORM_MACHINE_REPORT_TITLE', 'Installation Report for Machine');
  static const details = UiText('NEW_UI_MACHINE_DETAILS', 'Machine details');
  static const media = UiText('NEW_UI_MACHINE_PHOTOS', 'Photos and videos');
  static const unavailable = UiText('NEW_UI_MACHINE_FORM_UNAVAILABLE', 'Machine form configuration is unavailable.');
  static const yes = UiText('COMMON_YES', 'Yes');
  static const no = UiText('COMMON_NO', 'No');
  static const requiredN = UiText('NEW_UI_MACHINE_REQUIRED_N', 'Required: {n}');
}
