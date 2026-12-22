import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/auth/authbloc.dart';
import '../../model/amc/scheduled_visit.dart';
import '../../router/app_router.dart';
import '../i18n/amc_text.dart';
import '../i18n/home_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import 'amc_actions.dart';
import 'amc_bookmarks.dart';
import 'amc_data.dart';
import 'amc_item.dart';

/// Builds a tab's loader. Swappable in tests (fake fetch and phone checks).
AmcTabData Function(AmcTab tab, Future<List<ScheduledVisit>> Function(String query) bookmarked) amcTabDataFactory =
    (tab, bookmarked) => AmcTabData(tab: tab, bookmarked: bookmarked);

/// New AMC list (A1): the old New AMC Report, Pending approval (both tabs)
/// and Inbox lists as one page with tabs, search, sort and bookmarks.
/// Reports still open in the old AMC screens until A2 / A3.
@RoutePage(name: 'FieldAmcRoute')
class FieldAmcPage extends StatefulWidget {
  const FieldAmcPage({
    super.key,
    @QueryParam('tab') this.initialTab,
    @QueryParam('delayed') this.delayed = false,
  });

  /// [AmcTab] name, e.g. "rejected". Default: New AMC Report.
  final String? initialTab;

  /// Opens New AMC Report showing delayed visits only (Home's Delayed row).
  final bool delayed;

  @override
  State<FieldAmcPage> createState() => _FieldAmcPageState();
}

class _FieldAmcPageState extends State<FieldAmcPage> with AutoRouteAwareStateMixin<FieldAmcPage> {
  late AmcTab _tab = _tabOf(widget.initialTab);
  late AmcQuery _q = AmcQuery(sort: widget.delayed ? AmcSort.delayed : AmcSort.none);
  late final AmcBookmarks _bookmarks = AmcBookmarks(
    userId: context.read<AuthBloc?>()?.state.maybeWhen(
              authenticated: (_, __, u) => u.uuid,
              orElse: () => '',
            ) ??
        '',
  );
  late final Map<AmcTab, AmcTabData> _data = {
    for (final t in AmcTab.values) t: amcTabDataFactory(t, _bookmarks.list),
  };
  final _search = TextEditingController();
  Timer? _debounce;
  String? _expanded;
  bool _opened = false;
  bool _busy = false;

  static AmcTab _tabOf(String? name) =>
      AmcTab.values.where((t) => t.name == name).firstOrNull ?? AmcTab.assigned;

  @override
  void initState() {
    super.initState();
    for (final d in _data.values) {
      d.addListener(_changed);
    }
    _bookmarks.addListener(_changed);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      unawaited(_bookmarks.load());
      _refreshAll();
    });
  }

  // Opened again (Home row, bottom bar) on another tab or view (R1).
  @override
  void didUpdateWidget(covariant FieldAmcPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialTab == oldWidget.initialTab && widget.delayed == oldWidget.delayed) return;
    setState(() {
      _tab = _tabOf(widget.initialTab);
      _q = _q.copyWith(sort: widget.delayed ? AmcSort.delayed : AmcSort.none);
    });
    _refreshAll();
  }

  // Back from a report: statuses may have changed.
  @override
  void didPopNext() {
    if (!_opened) return;
    _opened = false;
    unawaited(_bookmarks.load());
    _refreshAll();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    for (final d in _data.values) {
      d.dispose();
    }
    _bookmarks.dispose();
    super.dispose();
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  /// The open tab loads its list; the others only count (R3).
  void _refreshAll() {
    for (final d in _data.values) {
      d.reset();
    }
    unawaited(_data[_tab]!.reload(_q));
    for (final t in AmcTab.values) {
      if (t != _tab) unawaited(_data[t]!.count(_q));
    }
  }

  void _onTab(AmcTab t) {
    setState(() => _tab = t);
    final d = _data[t]!;
    if (!d.loaded) unawaited(d.reload(_q));
  }

  void _setQuery(AmcQuery q) {
    if (q.text.trim() == _q.text.trim() && q.sort == _q.sort) return;
    setState(() => _q = q);
    _refreshAll();
  }

  void _onSearch(String text) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () => _setQuery(_q.copyWith(text: text)));
  }

  void _clearSearch() {
    _debounce?.cancel();
    _search.clear();
    _setQuery(_q.copyWith(text: ''));
  }

  Future<void> _pickSort() async {
    final s = await showFieldSortSheet<AmcSort>(
      context,
      title: context.ui(AmcText.sortTitle),
      options: [
        FieldOption(AmcSort.none, context.ui(AmcText.sortDefault)),
        FieldOption(AmcSort.newest, context.ui(AmcText.sortNewest)),
        FieldOption(AmcSort.oldest, context.ui(AmcText.sortOldest)),
        FieldOption(AmcSort.bookmarked, context.ui(AmcText.sortBookmarked)),
        // As on the old New AMC Report list only.
        if (_tab == AmcTab.assigned) FieldOption(AmcSort.delayed, context.ui(HomeText.amcDelayed)),
      ],
      current: _q.sort,
      cancelLabel: context.ui(ShellText.cancel),
      applyLabel: context.ui(AmcText.sort),
    );
    if (s != null && mounted) _setQuery(_q.copyWith(sort: s));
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

  Future<void> _toggleBookmark(AmcFacts f) async {
    final r = await _bookmarks.toggle(f.visit);
    if (!mounted) return;
    if (r == BookmarkResult.offline) {
      showFieldToast(context, title: context.ui(AmcText.bookmarkOnline), tone: FieldTone.warning);
    } else if (r == BookmarkResult.failed) {
      showFieldToast(context, title: context.ui(AmcText.bookmarkFailed), tone: FieldTone.error);
    } else if (_q.sort == AmcSort.bookmarked) {
      unawaited(_data[_tab]!.reload(_q));
    }
  }

  String _countText(int n) => n == 1 ? context.ui(AmcText.countOne) : context.uiArgs(AmcText.count, {'n': n});

  Widget _empty(AmcTab tab) {
    if (_q.hasText) {
      return FieldEmptyState(
        key: const ValueKey('amc-empty'),
        title: context.ui(AmcText.noMatch),
        icon: FieldIcons.search,
        actionLabel: context.ui(AmcText.clearSearch),
        onAction: _clearSearch,
      );
    }
    final UiText text = _q.sort == AmcSort.bookmarked
        ? AmcText.emptyBookmarks
        : switch (tab) {
            AmcTab.assigned => _q.sort == AmcSort.delayed ? AmcText.emptyDelayed : AmcText.emptyAssigned,
            AmcTab.pendingCode || AmcTab.pending => AmcText.emptySent,
            AmcTab.rejected || AmcTab.approved => AmcText.emptyInbox,
          };
    return FieldEmptyState(key: const ValueKey('amc-empty'), title: context.ui(text));
  }

  Widget _pane(BuildContext context, AmcTab tab) {
    final d = _data[tab]!;
    final items = d.items;
    final waiting = (d.loading || !d.loaded) && items.isEmpty;
    return FieldListPane(
      loading: waiting,
      loadingMore: d.loadingMore,
      hasMore: d.hasMore,
      onLoadMore: () => d.loadMore(_q),
      onRefresh: () => d.reload(_q),
      countText: waiting ? null : _countText(d.total ?? items.length),
      notice: d.fromCache
          ? FieldNotice(context.ui(d.serverFailed ? AmcText.serverCopy : AmcText.offline), tone: FieldTone.warning)
          : null,
      empty: d.failed
          ? FieldEmptyState(
              key: const ValueKey('amc-failed'),
              title: context.ui(AmcText.loadFailed),
              icon: FieldIcons.alertCircle,
              actionLabel: context.ui(AmcText.retry),
              onAction: () => d.reload(_q),
            )
          : _empty(tab),
      items: [for (final f in items) _card(f, d)],
    );
  }

  Widget _card(AmcFacts f, AmcTabData d) {
    final status = amcCardStatusOf(f.visit, d.tab, started: d.started.contains(f.id));
    final (chip, tone) = amcChipOf(status);
    final key = '${d.tab.name}-${f.id}';
    String t(UiText x) => context.ui(x);
    void open() => unawaited(_run(() => openAmcVisit(context, f.visit, status)));
    final actions = switch (status) {
      AmcCardStatus.fresh || AmcCardStatus.delayed => [
          FieldButton(key: ValueKey('amc-open-$key'), label: t(AmcText.start), onPressed: open, fullWidth: true),
        ],
      AmcCardStatus.inProgress => [
          FieldButton.secondary(
              key: ValueKey('amc-open-$key'), label: t(AmcText.resume), onPressed: open, fullWidth: true),
          // Old rule: not while a failed send of this visit waits.
          FieldButton(
            key: ValueKey('amc-submit-$key'),
            label: t(AmcText.submit),
            onPressed: d.failedSend.contains(f.id)
                ? null
                : () => unawaited(_run(() => submitAmcVisit(context, f.visit))),
            fullWidth: true,
          ),
        ],
      AmcCardStatus.pendingCode => [
          FieldButton(key: ValueKey('amc-open-$key'), label: t(AmcText.submitCode), onPressed: open, fullWidth: true),
        ],
      AmcCardStatus.pending || AmcCardStatus.rejected || AmcCardStatus.approved => [
          FieldButton(key: ValueKey('amc-open-$key'), label: t(AmcText.viewReport), onPressed: open, fullWidth: true),
        ],
    };
    final date = f.date;
    return FieldInstallationCard(
      key: ValueKey('amc-card-$key'),
      title: f.name,
      place: f.place,
      statusLabel: t(chip),
      statusTone: tone,
      expanded: _expanded == key,
      onToggle: () => setState(() => _expanded = _expanded == key ? null : key),
      expandLabel: t(AmcText.expand),
      collapseLabel: t(AmcText.collapse),
      bookmarked: _bookmarks.ids.contains(f.id),
      bookmarkBusy: !_bookmarks.loaded || _bookmarks.busy.contains(f.id),
      onBookmark: f.id.isEmpty ? null : () => _toggleBookmark(f),
      bookmarkLabel: t(AmcText.bookmark),
      removeBookmarkLabel: t(AmcText.removeBookmark),
      details: [
        (t(AmcText.amcNumber), f.amcNumber),
        if (date != null) (t(amcDateLabel(d.tab)), fieldDateText(date.toLocal())),
        if (f.state.isNotEmpty) (t(AmcText.state), f.state),
      ],
      actions: actions,
    );
  }

  @override
  Widget build(BuildContext context) {
    final languages = appLanguages(context);
    return FieldTabbedListScreen<AmcTab>(
      header: FieldAppHeader(
        onMenu: () => openSideMenu(context),
        menuLabel: context.ui(ShellText.menu),
        languages: languages.length > 1 ? languages : null,
        currentLanguage: currentLanguage(context),
        onLanguageChanged: (code) => switchLanguage(context, code),
        languageLabel: context.ui(ShellText.changeLanguage),
      ),
      title: context.ui(ShellText.navAmc),
      onBack: context.router.canPop() ? () => context.router.maybePop() : null,
      backLabel: context.ui(ShellText.back),
      search: FieldSearchBar(
        controller: _search,
        onChanged: _onSearch,
        onSubmitted: (text) {
          _debounce?.cancel();
          _setQuery(_q.copyWith(text: text));
        },
        placeholder: context.ui(AmcText.search),
        clearLabel: context.ui(AmcText.clearSearch),
      ),
      tools: [
        // View Schedule (the old AMC home had its only entry).
        FieldIconButton(
          key: const ValueKey('amc-view-schedule'),
          icon: FieldIcons.calendar,
          label: context.ui(AmcText.viewSchedule),
          variant: FieldIconButtonVariant.secondary,
          size: FieldIconButtonSize.sm,
          compactHitArea: true,
          onPressed: () => unawaited(_run(() => context.router.push(FieldAmcScheduleRoute()))),
        ),
        FieldIconButton(
          key: const ValueKey('amc-sort'),
          icon: FieldIcons.arrowUpDown,
          label: context.ui(AmcText.sort),
          variant: FieldIconButtonVariant.secondary,
          size: FieldIconButtonSize.sm,
          compactHitArea: true,
          active: _q.sort != AmcSort.none,
          onPressed: _pickSort,
        ),
      ],
      tabs: [
        for (final t in AmcTab.values)
          FieldTabItem(value: t, label: context.ui(amcTabLabel(t)), count: _data[t]!.total),
      ],
      value: _tab,
      onTabChanged: _onTab,
      paneBuilder: _pane,
      bottomNav: appBottomNav(context, AppNavTab.amc),
    );
  }
}
