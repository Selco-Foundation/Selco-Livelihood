import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/activity_facility_counts/activity_facility_counts.dart';
import '../../router/app_router.dart';
import '../i18n/installations_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_header.dart';
import '../shell/bottom_nav.dart';
import 'installation_actions.dart';
import 'installation_item.dart';
import 'installations_data.dart';

/// Builds a tab's loader. Swappable in tests (fake fetch and phone records).
InstTabData Function(InstallationTab tab) instTabDataFactory = (tab) => InstTabData(tab: tab);

/// New Installations list (P5): the old New Report, Pending Approval,
/// Resubmission Needed and Approved pages as one page with tabs, search,
/// sort and the District / Block filter. Each card is a centre with its
/// assets of that tab (design multi-asset card). Reports still open in the
/// old screens until I1–I9.
@RoutePage(name: 'FieldInstallationsRoute')
class FieldInstallationsPage extends StatefulWidget {
  const FieldInstallationsPage({super.key, @QueryParam('tab') this.initialTab});

  /// [InstallationTab] name, e.g. "rejected". Default: Assigned.
  final String? initialTab;

  @override
  State<FieldInstallationsPage> createState() => _FieldInstallationsPageState();
}

class _FieldInstallationsPageState extends State<FieldInstallationsPage>
    with AutoRouteAwareStateMixin<FieldInstallationsPage> {
  late InstallationTab _tab = _tabOf(widget.initialTab);
  InstQuery _q = const InstQuery();
  late final Map<InstallationTab, InstTabData> _data = {
    for (final t in InstallationTab.values) t: instTabDataFactory(t),
  };
  final _search = TextEditingController();
  Timer? _debounce;
  String? _expanded;
  bool _opened = false;
  bool _busy = false;

  static InstallationTab _tabOf(String? name) =>
      InstallationTab.values.where((t) => t.name == name).firstOrNull ?? InstallationTab.assigned;

  @override
  void initState() {
    super.initState();
    for (final d in _data.values) {
      d.addListener(_changed);
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _refreshAll();
    });
  }

  // Opened again (Home row, bottom bar) on another tab (R1).
  @override
  void didUpdateWidget(covariant FieldInstallationsPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialTab == oldWidget.initialTab) return;
    setState(() => _tab = _tabOf(widget.initialTab));
    _refreshAll();
  }

  // Back from a report: statuses and the phone's records may have changed.
  @override
  void didPopNext() {
    if (!_opened) return;
    _opened = false;
    _refreshAll();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    for (final d in _data.values) {
      d.dispose();
    }
    super.dispose();
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  /// The open tab loads its list; the others show Home's counts (R3, R2).
  void _refreshAll() {
    for (final d in _data.values) {
      d.reset();
    }
    unawaited(_data[_tab]!.reload(_q));
    context.read<ActivityFacilityCountsBloc?>()?.add(const ActivityFacilityCountsEvent.fetch(forceRefresh: true));
  }

  void _onTab(InstallationTab t) {
    setState(() => _tab = t);
    final d = _data[t]!;
    if (!d.loaded) unawaited(d.reload(_q));
  }

  void _setQuery(InstQuery q) {
    setState(() => _q = q);
    for (final d in _data.values) {
      d.reset();
    }
    unawaited(_data[_tab]!.reload(_q));
  }

  void _onSearch(String text) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () {
      if (text.trim() != _q.text.trim()) _setQuery(_q.copyWith(text: text));
    });
  }

  void _clearSearch() {
    _debounce?.cancel();
    _search.clear();
    _setQuery(_q.copyWith(text: ''));
  }

  Future<void> _pickSort() async {
    final s = await showFieldSortSheet<String>(
      context,
      title: context.ui(InstallationsText.sort),
      options: [
        FieldOption('DESC', context.ui(InstallationsText.sortNewest)),
        FieldOption('ASC', context.ui(InstallationsText.sortOldest)),
      ],
      current: _q.sort,
      cancelLabel: context.ui(ShellText.cancel),
      applyLabel: context.ui(InstallationsText.sort),
    );
    if (s != null && s != _q.sort && mounted) _setQuery(_q.copyWith(sort: s));
  }

  Future<void> _pickFilter() async {
    final places = _data[_tab]!.places;
    List<FieldOption<String>> opts(Set<String> names) =>
        [for (final n in (names.toList()..sort())) FieldOption(n, n)];
    final picked = await showFieldFilterSheet(
      context,
      categories: [
        FieldFilterCategory(
            key: 'district',
            label: context.ui(InstallationsText.district),
            options: opts({...places.districts, ..._q.districts})),
        FieldFilterCategory(
            key: 'block', label: context.ui(InstallationsText.block), options: opts({...places.blocks, ..._q.blocks})),
      ],
      selected: {'district': _q.districts, 'block': _q.blocks},
      strings: FieldFilterStrings(
        title: context.ui(InstallationsText.filter),
        clearAll: context.ui(InstallationsText.filterClear),
        cancel: context.ui(ShellText.cancel),
        apply: context.ui(InstallationsText.filterApply),
        search: context.ui(InstallationsText.filterSearch),
        noMatches: context.ui(InstallationsText.filterNone),
      ),
    );
    if (picked == null || !mounted) return;
    _setQuery(_q.copyWith(districts: picked['district'] ?? const {}, blocks: picked['block'] ?? const {}));
  }

  /// One report screen at a time (R1: double tap).
  Future<void> _run(Future<void> Function() open) async {
    if (_busy) return;
    _busy = true;
    _opened = true;
    try {
      await open();
    } finally {
      _busy = false;
    }
  }

  String _countText(int n) =>
      n == 1 ? context.ui(InstallationsText.countOne) : context.uiArgs(InstallationsText.count, {'n': n});

  int? _homeCount(InstallationTab t) => context.watch<ActivityFacilityCountsBloc?>()?.state.maybeWhen(
        loaded: (assigned, pending, resubmission, approved, _) => switch (t) {
          InstallationTab.assigned => assigned,
          InstallationTab.pending => pending,
          InstallationTab.rejected => resubmission,
          InstallationTab.approved => approved,
        },
        orElse: () => null,
      );

  Widget _empty() {
    if (_q.hasText || _q.filtered) {
      return FieldEmptyState(
        key: const ValueKey('inst-empty'),
        title: context.ui(InstallationsText.noMatch),
        icon: FieldIcons.search,
        actionLabel: _q.hasText ? context.ui(InstallationsText.clearSearch) : null,
        onAction: _q.hasText ? _clearSearch : null,
      );
    }
    return FieldEmptyState(key: const ValueKey('inst-empty'), title: context.ui(InstallationsText.empty));
  }

  Widget _pane(BuildContext context, InstallationTab tab) {
    final d = _data[tab]!;
    final centres = d.centres;
    final waiting = (d.loading || !d.loaded) && centres.isEmpty;
    return FieldListPane(
      loading: waiting,
      loadingMore: d.loadingMore,
      hasMore: d.hasMore,
      onLoadMore: () => d.loadMore(_q),
      onRefresh: () => d.reload(_q),
      countText: waiting ? null : _countText(d.total ?? d.items.length),
      notice: d.fromCache ? FieldNotice(context.ui(InstallationsText.offline), tone: FieldTone.warning) : null,
      empty: d.failed
          ? FieldEmptyState(
              key: const ValueKey('inst-failed'),
              title: context.ui(InstallationsText.loadFailed),
              icon: FieldIcons.alertCircle,
              actionLabel: context.ui(InstallationsText.retry),
              onAction: () => d.reload(_q),
            )
          : _empty(),
      items: [for (final c in centres) _card(c, tab)],
    );
  }

  Widget _card(Centre c, InstallationTab tab) {
    final key = '${tab.name}-${c.id}';
    String t(UiText x) => context.ui(x);
    final n = c.assets.length;
    return FieldCentreCard(
      key: ValueKey('inst-card-$key'),
      title: c.name,
      place: c.place,
      countLabel: n == 1 ? t(InstallationsText.assetsOne) : context.uiArgs(InstallationsText.assets, {'n': n}),
      expanded: _expanded == key,
      onToggle: () => setState(() => _expanded = _expanded == key ? null : key),
      expandLabel: t(InstallationsText.expand),
      collapseLabel: t(InstallationsText.collapse),
      assets: [for (final a in c.assets) _panel(a, tab)],
    );
  }

  FieldAssetPanel _panel(AssetItem a, InstallationTab tab) {
    final status = statusOf(a, tab);
    final (chip, tone) = chipOf(status);
    String t(UiText x) => context.ui(x);
    final key = '${tab.name}-${a.id}';
    void open() => unawaited(_run(() => openAssetReport(context, a, tab)));
    FieldButton primary(UiText label) =>
        FieldButton(key: ValueKey('inst-open-$key'), label: t(label), onPressed: open, fullWidth: true);
    final actions = switch (status) {
      AssetStatus.fresh => [primary(InstallationsText.start)],
      AssetStatus.inProgress || AssetStatus.pendingCode => [primary(InstallationsText.resume)],
      AssetStatus.waitingSync => [
          FieldButton.secondary(
              key: ValueKey('inst-open-$key'), label: t(InstallationsText.openReport), onPressed: open, fullWidth: true),
          FieldButton(
            key: ValueKey('inst-sync-$key'),
            label: t(InstallationsText.sync),
            onPressed: () => unawaited(_run(() => syncWaitingReports(context))),
            fullWidth: true,
          ),
        ],
      AssetStatus.pending || AssetStatus.approved => [primary(InstallationsText.viewSummary)],
      AssetStatus.rejected => [primary(InstallationsText.viewDetails)],
    };
    final start = a.start;
    final submitted = a.submitted;
    return FieldAssetPanel(
      key: ValueKey('inst-asset-$key'),
      name: a.isMachine ? a.machineName : t(InstallationsText.solar),
      spec: a.spec,
      statusLabel: t(chip),
      statusTone: tone,
      details: [
        if (a.locality.state.isNotEmpty) (t(InstallationsText.state), a.locality.state),
        if (tab == InstallationTab.assigned)
          (t(InstallationsText.startDate), start == null ? '-' : fieldDateText(start))
        else if (a.local == null && submitted != null)
          (t(InstallationsText.submissionDate), fieldDateText(submitted)),
      ],
      progress: status == AssetStatus.inProgress ? a.progress : null,
      progressCaption: status == AssetStatus.inProgress ? t(InstallationsText.filled) : null,
      actions: actions,
    );
  }

  @override
  Widget build(BuildContext context) {
    return FieldTabbedListScreen<InstallationTab>(
      header: appHeader(context),
      title: context.ui(InstallationsText.title),
      onBack: context.router.canPop() ? () => context.router.maybePop() : null,
      backLabel: context.ui(ShellText.back),
      search: FieldSearchBar(
        controller: _search,
        onChanged: _onSearch,
        onSubmitted: (text) {
          _debounce?.cancel();
          if (text.trim() != _q.text.trim()) _setQuery(_q.copyWith(text: text));
        },
        placeholder: context.ui(InstallationsText.search),
        clearLabel: context.ui(InstallationsText.clearSearch),
      ),
      tools: [
        FieldIconButton(
          key: const ValueKey('inst-filter'),
          icon: FieldIcons.filter,
          label: context.ui(InstallationsText.filter),
          variant: FieldIconButtonVariant.secondary,
          size: FieldIconButtonSize.sm,
          compactHitArea: true,
          active: _q.filtered,
          onPressed: _pickFilter,
        ),
        FieldIconButton(
          key: const ValueKey('inst-sort'),
          icon: FieldIcons.arrowUpDown,
          label: context.ui(InstallationsText.sort),
          variant: FieldIconButtonVariant.secondary,
          size: FieldIconButtonSize.sm,
          compactHitArea: true,
          active: _q.sort != 'DESC',
          onPressed: _pickSort,
        ),
      ],
      tabs: [
        for (final t in InstallationTab.values)
          FieldTabItem(
            value: t,
            label: context.ui(tabLabel(t)),
            count: _data[t]!.loaded && !_data[t]!.loading ? _data[t]!.total : _homeCount(t),
          ),
      ],
      value: _tab,
      onTabChanged: _onTab,
      paneBuilder: _pane,
      bottomNav: appBottomNav(context, AppNavTab.installations),
    );
  }
}
