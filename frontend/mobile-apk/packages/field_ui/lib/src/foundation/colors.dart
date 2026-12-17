import 'package:flutter/painting.dart';

/// Colour tokens. Screens use the semantic names; the numbered scales exist
/// to build new semantics.
abstract final class FieldColors {
  // Primary scale (green): actions, progress, accents.
  static const primary25 = Color(0xFFE7F9EB);
  static const primary50 = Color(0xFFD2EBD8);
  static const primary100 = Color(0xFFBEDDC5);
  static const primary200 = Color(0xFF95C0A0);
  static const primary300 = Color(0xFF6CA47A);
  static const primary400 = Color(0xFF438755);
  static const primary500 = Color(0xFF1A6B2F);
  static const primary600 = Color(0xFF155626);
  static const primary700 = Color(0xFF10401C);
  static const primary800 = Color(0xFF0A2B13);
  static const primary900 = Color(0xFF051509);
  static const primary950 = Color(0xFF030B05);

  // Secondary scale (deep teal): the app's chrome (header, side menu,
  // Overview band, badge icons, step numbers, info toast, pickers).
  static const secondary25 = Color(0xFFD5F4EB);
  static const secondary50 = Color(0xFFC2E3D9);
  static const secondary100 = Color(0xFFAED1C7);
  static const secondary200 = Color(0xFF87AFA3);
  static const secondary300 = Color(0xFF618C80);
  static const secondary400 = Color(0xFF3A6A5C);
  static const secondary500 = Color(0xFF134738);
  static const secondary600 = Color(0xFF0F392D);
  static const secondary700 = Color(0xFF0B2B22);
  static const secondary800 = Color(0xFF081C16);
  static const secondary900 = Color(0xFF061511);
  static const secondary950 = Color(0xFF040E0B);

  // Blue, used only for the info tone of Home status rows (Assigned,
  // Projects, Pending code) so they never read as success green.
  static const blue50 = Color(0xFFEEF6FE);
  static const blue600 = Color(0xFF02669E);

  // Neutral scale
  static const neutral25 = Color(0xFFFFFFFF);
  static const neutral50 = Color(0xFFFAFAFA);
  static const neutral100 = Color(0xFFF4F4F5);
  static const neutral200 = Color(0xFFE4E4E7);
  static const neutral300 = Color(0xFFD1D1D6);
  static const neutral400 = Color(0xFFA0A0AB);
  static const neutral500 = Color(0xFF70707B);
  static const neutral600 = Color(0xFF51525C);
  static const neutral700 = Color(0xFF3F3F46);
  static const neutral800 = Color(0xFF26272B);
  static const neutral900 = Color(0xFF1A1A1E);
  static const neutral950 = Color(0xFF1C1C1C);

  // System
  static const success = Color(0xFF079455);
  static const successSoft = primary25;
  static const warning = Color(0xFFF79009);
  static const warningSoft = Color(0xFFFFF0DB);
  static const error = Color(0xFFD92D20);
  static const errorSoft = Color(0xFFFFEDED);

  // Toasts and alerts
  static const infoSurface = secondary25;
  static const infoBorder = secondary500;
  static const alertSurface = Color(0xFFFFF0DB);
  static const alertBorder = Color(0xFFF79009);
  static const successSurface = primary25;
  static const successBorder = Color(0xFF134738);
  static const successSoftBorder = primary100; // success Notice border
  static const errorSoftBorder = Color(0xFFFECDCA); // error Notice border
  static const errorSurface = Color(0xFFFFEDED);

  // Semantic
  static const bgPage = neutral50;
  static const surface = neutral25;
  static const surfaceSubtle = neutral100;
  static const surfaceAccent = primary50;
  static const textPrimary = neutral950;
  static const textSecondary = neutral600;
  static const textTertiary = neutral500;
  static const textDisabled = neutral400;
  static const textPlaceholder = neutral500; // README: neutral-300 fails contrast
  static const textOnPrimary = neutral25;
  static const textLink = primary600;
  static const borderDefault = neutral200;
  static const borderInput = neutral300;
  static const borderAccent = primary200; // outline of every green card
  static const borderFocus = primary500;
  static const actionPrimary = primary500;
  static const actionPrimaryHover = primary700;
  static const actionPrimaryPressed = primary800;
  static const actionSecondaryHover = primary400;
  static const actionDisabled = neutral300;
  static const headerBg = secondary500; // header, side menu, Overview band
  static const navActive = primary600;
  static const dividerOnPrimary = neutral25; // divider under the logo in the side menu
  static const progressFill = primary600;
  static const progressTrack = neutral100;
  static const focusRing = primary700;
  static const scrim = Color(0x661A1A1E);
  static const dueCard = Color(0x47438755); // primary-400 at 28%
  static const dueCardBorder = Color(0x996CA47A); // primary-300 at 60%
  static const dueCardIcon = Color(0xCCE7F9EB); // primary-25 at 80%, disc behind the Due card icon
  static const stepChip = primary25;
  static const stepChipBorder = primary50;
  static const tableStripe = primary50;
  static const tooltipSurface = secondary25;

  // Badges: the disc behind section icons, step numbers and the photo + tile.
  static const badgeSurface = primary25;
  static const badgeBorder = primary50;
  static const badgeIcon = secondary500;

  // Icons
  static const iconDefault = neutral950;
  static const iconMuted = neutral500;
  static const iconInteractive = primary500;
  static const iconOnPrimary = neutral25;
  static const iconDisabled = neutral300;

  // Camera and barcode scanner (design `.cam`, `.vf`, `.scanbox`, `.laser`, `.found`).
  static const cameraBg = Color(0xFF000000);
  static const cameraViewfinder = Color(0xFF111111);
  static const cameraHintBg = Color(0x73000000); // black 45%
  static const cameraCardBg = Color(0x14FFFFFF); // white 8%
  static const cameraTextMuted = Color(0xFFC9C9CF);
  static const cameraTextSoft = neutral200;
  static const scanFound = Color(0xFF3DDC97);
  static const scanLaser = Color(0xFFFF4D4D);

  // Photo tile actions (design `.tacts` drop-shadow: black 50%).
  static const photoActionShadow = Color(0x80000000);
}
