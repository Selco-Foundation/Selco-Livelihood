import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../../router/app_router.dart';
import '../../utils/amc/amc_module_readiness.dart';
import '../../utils/post_login_navigation.dart';
import '../home/home_counts.dart';
import '../i18n/home_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import 'user_modules.dart';

enum AppNavTab { home, installations, amc }

/// Bottom bar shared by the new pages. A tab the user has no role for is
/// hidden (one role: two pills that share the width). [selected] null
/// (Help, Privacy, Terms) highlights no tab.
///
/// Old pages keep the old app bar and drawer and get no bar.
Widget appBottomNav(BuildContext context, AppNavTab? selected) {
  final m = UserModules.of(context);
  return FieldBottomNav<AppNavTab?>(
    key: const ValueKey('bottom-nav'),
    items: [
      FieldNavItem(value: AppNavTab.home, label: context.ui(ShellText.navHome), icon: FieldIcons.home),
      if (m.installation)
        FieldNavItem(
          value: AppNavTab.installations,
          label: context.ui(ShellText.navInstallations),
          icon: FieldIcons.wrench,
        ),
      if (m.amc) FieldNavItem(value: AppNavTab.amc, label: context.ui(ShellText.navAmc), icon: FieldIcons.cogs),
    ],
    value: selected,
    onChanged: (v) {
      if (v == selected) return;
      switch (v) {
        case null:
          return;
        case AppNavTab.home:
          unawaited(context.router.navigate(const FieldHomeRoute()));
        case AppNavTab.installations:
          unawaited(openInstallations(context, FieldInstallationsRoute()));
        case AppNavTab.amc:
          unawaited(openAmc(context, FieldAmcRoute()));
      }
    },
  );
}

/// Opens an installation page. Old pages read the user type, so it is set
/// to installation field staff first.
Future<void> openInstallations(BuildContext context, PageRouteInfo route) async {
  selectUserTypeFor(context, UserModules.of(context), amc: false);
  // navigate: the list already open (bottom bar) is reused on the asked
  // tab instead of stacking a second one, as for AMC.
  await context.router.navigate(route);
}

bool _openingAmc = false;

/// Opens an AMC page. The AMC form schema must be loaded once per session
/// before any AMC screen opens (the old AMC home's gate); it is loaded on the
/// first AMC tap, so installation-only work never waits for it.
Future<void> openAmc(BuildContext context, PageRouteInfo route) async {
  if (_openingAmc) return; // double tap (R1)
  _openingAmc = true;
  try {
    selectUserTypeFor(context, UserModules.of(context), amc: true);
    if (!AmcModuleReadiness.isReady && !await _prepareAmc(context)) return;
    // Not awaited: push completes only when the page closes, and the guard
    // must not outlive the opening.
    // navigate: the AMC list already open (bottom bar) is reused, on the
    // asked tab, instead of stacking a second one.
    if (context.mounted) unawaited(context.router.navigate(route));
  } finally {
    _openingAmc = false;
  }
}

Future<bool> _prepareAmc(BuildContext context) async {
  final navigator = Navigator.of(context, rootNavigator: true);
  unawaited(showFieldModal<void>(
    context,
    dismissible: false,
    builder: (_) => PopScope(canPop: false, child: FieldLoadingModal(text: context.ui(HomeText.amcLoading))),
  ));
  var ok = false;
  try {
    await prepareAmcModule();
    AmcModuleReadiness.markReady();
    ok = true;
  } catch (e) {
    debugPrint('[AMC] form schema load failed: $e');
  }
  navigator.pop();
  if (!ok && context.mounted) {
    showFieldToast(context, title: context.ui(HomeText.amcLoadFailed), tone: FieldTone.error);
  }
  return ok;
}
