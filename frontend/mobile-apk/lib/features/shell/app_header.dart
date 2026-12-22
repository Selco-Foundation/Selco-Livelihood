import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';

import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import 'app_languages.dart';
import 'side_menu.dart';

/// The signed-in header every new page shows: menu, SETU logo, language
/// (hidden with fewer than 2 languages).
Widget appHeader(BuildContext context) {
  final languages = appLanguages(context);
  return FieldAppHeader(
    onMenu: () => openSideMenu(context),
    menuLabel: context.ui(ShellText.menu),
    languages: languages.length > 1 ? languages : null,
    currentLanguage: currentLanguage(context),
    onLanguageChanged: (code) => switchLanguage(context, code),
    languageLabel: context.ui(ShellText.changeLanguage),
  );
}
