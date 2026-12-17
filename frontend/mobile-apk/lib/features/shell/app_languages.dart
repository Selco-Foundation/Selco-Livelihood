import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/app_init/app_init.dart';
import '../../blocs/localization/localization.dart';
import '../../model/appconfig/mdmsResponse.dart';

// Nullable reads: before the app config has loaded (first start offline)
// neither bloc is above the login page, and the language switch hides.
AppConfigListItems? _config(BuildContext context) =>
    context.read<AppInitialization?>()?.cachedAppConfig?.appConfig?.appConfig?.firstOrNull;

/// Languages from the app config (MDMS), as the language menu shows them.
List<FieldLanguage> appLanguages(BuildContext context) {
  final config = _config(context);
  return [for (final l in config?.languages ?? const []) FieldLanguage(code: l.value, nativeName: l.label)];
}

String? currentLanguage(BuildContext context) => context.read<LocalizationBloc?>()?.locale;

/// Switches the whole app; the localisation bloc saves the choice, and the
/// app starts in it next time (main.dart).
void switchLanguage(BuildContext context, String code) {
  final config = _config(context);
  context.read<LocalizationBloc?>()?.add(LocalizationEvent.onSelect(locale: code, moduleList: config?.backendInterface));
}
