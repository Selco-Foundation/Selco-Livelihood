import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/activity_facility_counts/activity_facility_counts.dart';
import '../../router/app_router.dart';
import '../../utils/amc/amc_system_status_sync.dart';
import '../../utils/post_login_navigation.dart';
import '../../widgets/mdms/mdms_loading_gate.dart';
import '../i18n/home_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import '../shell/user_modules.dart';
import '../amc/amc_item.dart';
import '../installations/installation_item.dart';
import 'home_counts.dart';

enum HomeTab { installation, amc }

/// New Home (replaces the old Home, the installation report hub, role
/// selection and the AMC home). AMC rows open the new AMC list on their tab;
/// installation rows open the old list pages until the new list (P5).
@RoutePage(name: 'FieldHomeRoute')
class FieldHomePage extends StatefulWidget {
  const FieldHomePage({super.key});

  @override
  State<FieldHomePage> createState() => _FieldHomePageState();
}

class _FieldHomePageState extends State<FieldHomePage> with AutoRouteAwareStateMixin<FieldHomePage> {
  late final UserModules _modules = UserModules.of(context);
  late HomeTab _tab = _modules.installation ? HomeTab.installation : HomeTab.amc;
  AmcCounts? _amc;
  int _amcRequest = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      // As the old AMC home did: send queued "system not functional" updates.
      if (_modules.amc) AmcSystemStatusSync.instance.flush();
      unawaited(_refresh());
    });
  }

  // Coming back from a list: the numbers may have changed (R1).
  @override
  void didPopNext() {
    _selectUserType();
    unawaited(_refresh());
  }

  /// Old screens read the user type; keep it in step with the open tab.
  void _selectUserType() => selectUserTypeFor(context, _modules, amc: _tab == HomeTab.amc);

  Future<void> _refresh() async {
    if (!mounted) return;
    if (_modules.installation) {
      context.read<ActivityFacilityCountsBloc?>()?.add(const ActivityFacilityCountsEvent.fetch(forceRefresh: true));
    }
    if (_modules.amc) await _refreshAmc();
  }

  Future<void> _refreshAmc() async {
    // Only the newest request may change the numbers (R3).
    final request = ++_amcRequest;
    final counts = await amcHomeCounts();
    if (!mounted || request != _amcRequest) return;
    setState(() => _amc = counts);
  }

  void _openInstallations(PageRouteInfo route) {
    _tab = HomeTab.installation;
    unawaited(openInstallations(context, route));
  }

  void _openAmc(PageRouteInfo route) {
    _tab = HomeTab.amc;
    unawaited(openAmc(context, route));
  }

  List<Widget> _installationRows(ActivityFacilityCountsState state) {
    int? pick(int Function(int assigned, int pending, int resubmission, int approved) f) => state.maybeWhen(
          loaded: (assigned, pending, resubmission, approved, _) => f(assigned, pending, resubmission, approved),
          orElse: () => null,
        );
    Widget row(String key, UiText label, String icon, int? n, FieldStatusTone tone, PageRouteInfo route) =>
        FieldStatusCard(
          key: ValueKey(key),
          label: context.ui(label),
          icon: icon,
          count: n,
          tone: tone,
          onTap: () => _openInstallations(route),
        );
    // Projects is on hold and installation bookmarks are not built (both
    // design-only, waiting for the user's decision).
    return [
      row('home-inst-assigned', HomeText.assigned, FieldIcons.stAssigned, pick((a, _, __, ___) => a),
          FieldStatusTone.primary, FieldInstallationsRoute(initialTab: InstallationTab.assigned.name)),
      row('home-inst-approved', HomeText.approved, FieldIcons.stApproved, pick((_, __, ___, ap) => ap),
          FieldStatusTone.success, FieldInstallationsRoute(initialTab: InstallationTab.approved.name)),
      row('home-inst-pending', HomeText.pendingApproval, FieldIcons.stPending, pick((_, p, __, ___) => p),
          FieldStatusTone.warning, FieldInstallationsRoute(initialTab: InstallationTab.pending.name)),
      row('home-inst-rejected', HomeText.resubmission, FieldIcons.stRejected, pick((_, __, r, ___) => r),
          FieldStatusTone.error, FieldInstallationsRoute(initialTab: InstallationTab.rejected.name)),
    ];
  }

  List<Widget> _amcRows() {
    final a = _amc;
    Widget row(String key, UiText label, String icon, int? n, FieldStatusTone tone, PageRouteInfo route) =>
        FieldStatusCard(
          key: ValueKey(key),
          label: context.ui(label),
          icon: icon,
          count: n,
          tone: tone,
          onTap: () => _openAmc(route),
        );
    return [
      row('home-amc-assigned', HomeText.amcAssigned, FieldIcons.stAssigned, a?.assigned, FieldStatusTone.primary,
          FieldAmcRoute()),
      row('home-amc-delayed', HomeText.amcDelayed, FieldIcons.stPending, a?.delayed, FieldStatusTone.error,
          FieldAmcRoute(delayed: true)),
      row('home-amc-pending', HomeText.amcPendingApproval, FieldIcons.stPending, a?.pendingApproval,
          FieldStatusTone.warning, FieldAmcRoute(initialTab: AmcTab.pending.name)),
      row('home-amc-code', HomeText.amcPendingCode, FieldIcons.stCode, a?.pendingCode, FieldStatusTone.primary,
          FieldAmcRoute(initialTab: AmcTab.pendingCode.name)),
      row('home-amc-rejected', HomeText.amcRejected, FieldIcons.stRejected, a?.rejected, FieldStatusTone.error,
          FieldAmcRoute(initialTab: AmcTab.rejected.name)),
      row('home-amc-approved', HomeText.amcApproved, FieldIcons.stApproved, a?.approved, FieldStatusTone.success,
          FieldAmcRoute(initialTab: AmcTab.approved.name)),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final m = _modules;
    final languages = appLanguages(context);
    final counts = context.watch<ActivityFacilityCountsBloc?>()?.state ?? const ActivityFacilityCountsState.initial();
    final dueInstallations = counts.maybeWhen(loaded: (assigned, _, __, ___, ____) => assigned, orElse: () => null);

    final home = FieldHomeScreen(
      header: FieldAppHeader(
        elevated: false,
        onMenu: () => openSideMenu(context),
        menuLabel: context.ui(ShellText.menu),
        languages: languages.length > 1 ? languages : null,
        currentLanguage: currentLanguage(context),
        onLanguageChanged: (code) => switchLanguage(context, code),
        languageLabel: context.ui(ShellText.changeLanguage),
      ),
      title: context.ui(HomeText.welcomeBack),
      dueCards: [
        if (m.installation)
          FieldDueCard(
            key: const ValueKey('home-due-installations'),
            label: context.ui(HomeText.dueInstallations),
            icon: FieldIcons.wrench,
            count: dueInstallations,
            full: !m.both,
            onTap: () => _openInstallations(FieldInstallationsRoute(initialTab: InstallationTab.assigned.name)),
          ),
        if (m.amc)
          FieldDueCard(
            key: const ValueKey('home-due-amcs'),
            label: context.ui(HomeText.dueAmcs),
            icon: FieldIcons.cogs,
            count: _amc?.due,
            full: !m.both,
            onTap: () => _openAmc(FieldAmcRoute()),
          ),
      ],
      tabs: m.both
          ? FieldTabs<HomeTab>(
              variant: FieldTabsVariant.header,
              value: _tab,
              onChanged: (t) => setState(() {
                _tab = t;
                _selectUserType();
              }),
              items: [
                FieldTabItem(value: HomeTab.installation, label: context.ui(HomeText.tabInstallation)),
                FieldTabItem(value: HomeTab.amc, label: context.ui(HomeText.tabAmc)),
              ],
            )
          : null,
      attentionTitle: context.ui(HomeText.needsAttention),
      viewAllLabel: context.ui(HomeText.viewAll),
      onViewAll: _tab == HomeTab.amc
          ? () => _openAmc(FieldAmcRoute())
          : () => _openInstallations(FieldInstallationsRoute()),
      statusCards: _tab == HomeTab.amc ? _amcRows() : _installationRows(counts),
      onRefresh: _refresh,
      bottomNav: appBottomNav(context, AppNavTab.home),
    );
    // Installation masters load behind the old blocking gate, as on the old
    // Home. AMC-only users skip it; AMC loads its form on the first AMC tap.
    return m.installation ? MdmsLoadingGate(child: home) : home;
  }
}
