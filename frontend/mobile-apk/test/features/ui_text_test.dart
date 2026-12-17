import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:livelihood/blocs/localization/app_localization.dart';
import 'package:livelihood/data/nosql/localization.dart' show Localization;
import 'package:livelihood/features/i18n/ui_text.dart';

void main() {
  const text = UiText('NEW_UI_TEST_KEY', 'Design English');

  Future<String> shown(WidgetTester tester, UiText t) async {
    late String value;
    await tester.pumpWidget(Builder(builder: (context) {
      value = context.ui(t);
      return const SizedBox();
    }));
    return value;
  }

  tearDown(() => AppLocalizations.debugSeedLocalizations(const []));

  testWidgets('a key the server has shows the server text', (tester) async {
    AppLocalizations.debugSeedLocalizations([
      Localization()
        ..code = 'NEW_UI_TEST_KEY'
        ..message = 'Server text'
        ..locale = 'en_IN',
    ]);
    expect(await shown(tester, text), 'Server text');
  });

  testWidgets('a key the server lacks shows the design English (until X1)', (tester) async {
    AppLocalizations.debugSeedLocalizations([
      Localization()
        ..code = 'OTHER'
        ..message = 'x'
        ..locale = 'en_IN',
    ]);
    expect(kNewUiTextFallback, isTrue);
    expect(await shown(tester, text), 'Design English');
  });

  testWidgets('with nothing loaded yet the design English shows', (tester) async {
    expect(await shown(tester, text), 'Design English');
  });

  testWidgets('direct texts are never looked up', (tester) async {
    expect(await shown(tester, const UiText.direct('As written')), 'As written');
  });
}
