import 'package:flutter/widgets.dart';

import '../../blocs/localization/app_localization.dart';

/// A localisation key with the design's English text. [en] is also the
/// text to upload (`NEW_UI_LOCALISATION.md`, written by
/// `tool/new_ui_keys.py`).
///
/// Rule: a text the old UI already had keeps what the old UI used: its
/// localisation key (e.g. `LOGIN_USER_ID`), or [UiText.direct] when the old
/// UI wrote it directly in the code. Texts new to the design use a
/// `NEW_UI_` key (to be added on the localisation server).
class UiText {
  const UiText(this.key, this.en);

  /// Plain text, not looked up (the old UI wrote this text in the code).
  const UiText.direct(this.en) : key = '';

  final String key;
  final String en;
}

/// While the new UI is built, a key the server doesn't have yet shows its
/// English, so screens read right before the one-time upload of all keys.
/// X1 (switch-over) sets this to false and then deletes it, so a missing
/// key shows as the key again, like the old UI (E4H bug 13).
const kNewUiTextFallback = true;

extension UiTextX on BuildContext {
  String ui(UiText t) {
    if (t.key.isEmpty) return t.en;
    final message = AppLocalizations.lookupCached(t.key);
    if (message != null && message.isNotEmpty) return message;
    // FALLBACK-L10N: remove at X1.
    return kNewUiTextFallback ? t.en : AppLocalizations.translateCached(t.key);
  }

  /// [ui] with `{name}` placeholders filled.
  String uiArgs(UiText t, Map<String, Object> args) {
    var v = ui(t);
    args.forEach((k, a) => v = v.replaceAll('{$k}', '$a'));
    return v;
  }
}
