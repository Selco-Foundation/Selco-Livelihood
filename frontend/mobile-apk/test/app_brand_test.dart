import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:livelihood/features/brand/app_brand.dart';

void main() {
  // A typo in a path or a missing pubspec entry only shows at runtime as a
  // blank logo, so check every brand file is bundled.
  test('every brand asset is bundled', () async {
    const files = [
      'setu-white-primary-combo-1.svg',
      'setu-white-primary.svg',
      'setu-colored-primary-combo-2.svg',
      'login-hero.webp',
      'setu-splash.webp',
    ];
    for (final f in files) {
      final data = await rootBundle.load('assets/images/brand/$f');
      expect(data.lengthInBytes, greaterThan(0), reason: f);
    }
  });

  testWidgets('splash plays the SETU animation, then finishes', (tester) async {
    var done = false;
    await tester.pumpWidget(FieldBrandScope(
      brand: appBrand,
      child: MaterialApp(
        home: FieldSplashScreen(
          duration: const Duration(milliseconds: 3900),
          onFinished: () => done = true,
        ),
      ),
    ));
    expect(find.bySemanticsLabel('SETU'), findsOneWidget);
    expect(find.textContaining('SELCO', findRichText: true), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 4000));
    expect(done, isTrue);
  });
}
