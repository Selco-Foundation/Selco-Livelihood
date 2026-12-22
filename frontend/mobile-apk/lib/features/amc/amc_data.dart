import 'package:flutter/foundation.dart';

import '../../model/amc/scheduled_visit.dart';
import '../../repositories/amc/scheduled_visit_repo.dart';
import 'amc_item.dart';
import 'amc_report_data.dart' show amcReportProgress;

/// One page of visits (the old lists' repository call; tests pass a fake).
typedef AmcFetch = Future<PaginatedScheduledVisits> Function({
  required List<String> statuses,
  String? facilityName,
  String? sortDirection,
  bool delayedOnly,
  int limit,
  int offset,
});

/// Search text and sort, shared by all tabs.
class AmcQuery {
  const AmcQuery({this.text = '', this.sort = AmcSort.none});

  final String text;
  final AmcSort sort;

  bool get hasText => text.trim().isNotEmpty;

  AmcQuery copyWith({String? text, AmcSort? sort}) => AmcQuery(text: text ?? this.text, sort: sort ?? this.sort);
}

/// Swappable checks on the phone's records (tests pass fakes).
class AmcLocalChecks {
  const AmcLocalChecks({this.formSaved, this.sendFailed});

  /// A form for the visit is saved on the phone (the old card's Resume).
  final Future<bool> Function(String visitId)? formSaved;

  /// The visit's send failed and waits on the phone (old: Submit disabled).
  final Future<bool> Function(String visitId)? sendFailed;
}

/// One tab's visits, page by page, as the old list loaded them (server,
/// or the phone's copy when offline). Only the open tab loads its list;
/// the others only count (R3). Every reply is checked against the newest
/// request before it changes anything.
class AmcTabData extends ChangeNotifier {
  AmcTabData({
    required this.tab,
    AmcFetch? fetch,
    Future<List<ScheduledVisit>> Function(String query)? bookmarked,
    AmcLocalChecks local = const AmcLocalChecks(),
    DateTime Function()? now,
  })  : _fetchPage = fetch,
        _bookmarked = bookmarked,
        _local = local,
        _now = now ?? DateTime.now;

  final AmcTab tab;
  final AmcFetch? _fetchPage;
  final Future<List<ScheduledVisit>> Function(String query)? _bookmarked;
  final AmcLocalChecks _local;
  final DateTime Function() _now;
  late final ScheduledVisitRepository _repo = ScheduledVisitRepository();

  final List<ScheduledVisit> _items = [];
  Set<String> started = {};
  Set<String> failedSend = {};

  /// The list has been asked for (open tab); until then only [total].
  bool loaded = false;
  bool loading = false;
  bool loadingMore = false;
  bool hasMore = false;
  bool fromCache = false;

  /// [fromCache] because the server answered with an error, not because
  /// there is no network (R4: the two are told apart).
  bool serverFailed = false;
  bool failed = false;
  int? total;
  int _gen = 0;

  /// Where the next server page starts: the server items received so far
  /// (the list can hold more or fewer, see `PaginatedScheduledVisits.serverItems`).
  int _serverOffset = 0;
  bool _disposed = false;

  List<AmcFacts> get items => [for (final v in _items) AmcFacts(v)];

  AmcFetch get _fetch => _fetchPage ?? _repo.fetchByWorkflowStatus;

  /// Delayed applies to New AMC Report only.
  AmcSort _sortOf(AmcQuery q) => q.sort == AmcSort.delayed && tab != AmcTab.assigned ? AmcSort.none : q.sort;

  String? _direction(AmcQuery q) => switch (_sortOf(q)) {
        AmcSort.newest => 'DESC',
        AmcSort.oldest => 'ASC',
        _ => null,
      };

  /// Forget the list (new search or sort, or back from a report): the
  /// next [count] or [reload] starts over, and late replies are ignored.
  void reset() {
    _gen++;
    loaded = false;
    _items.clear();
    loading = false;
    loadingMore = false;
    hasMore = false;
    failed = false;
    _notify();
  }

  /// Only the number (tab badge), for a tab that is not open.
  Future<void> count(AmcQuery q) async {
    if (loaded) return;
    final gen = ++_gen;
    try {
      final int n;
      if (_sortOf(q) == AmcSort.bookmarked) {
        n = (await _bookmarksFor(q)).length;
      } else {
        final r = await _fetch(
          statuses: amcStatusesFor(tab),
          facilityName: q.hasText ? q.text.trim() : null,
          sortDirection: _direction(q),
          delayedOnly: _sortOf(q) == AmcSort.delayed,
          limit: 1,
          offset: 0,
        );
        n = r.totalCount;
      }
      if (gen != _gen) return;
      total = n;
    } catch (_) {
      if (gen != _gen) return;
      total = null;
    }
    _notify();
  }

  /// First page, fresh.
  Future<void> reload(AmcQuery q) async {
    final gen = ++_gen;
    loaded = true;
    _items.clear();
    _serverOffset = 0;
    loading = true;
    loadingMore = false;
    failed = false;
    hasMore = false;
    _notify();
    await _load(q, gen, offset: 0);
  }

  Future<void> loadMore(AmcQuery q) async {
    if (!loaded || loading || loadingMore || !hasMore) return;
    loadingMore = true;
    _notify();
    await _load(q, _gen, offset: _serverOffset);
  }

  Future<void> _load(AmcQuery q, int gen, {required int offset}) async {
    try {
      final List<ScheduledVisit> page;
      final int count;
      final bool cached;
      var serverDown = false;
      int? fromServer;
      if (_sortOf(q) == AmcSort.bookmarked) {
        page = await _bookmarksFor(q);
        count = page.length;
        cached = false;
      } else {
        final r = await _fetch(
          statuses: amcStatusesFor(tab),
          facilityName: q.hasText ? q.text.trim() : null,
          sortDirection: _direction(q),
          delayedOnly: _sortOf(q) == AmcSort.delayed,
          limit: ScheduledVisitRepository.defaultPageSize,
          offset: offset,
        );
        page = r.items;
        count = r.totalCount;
        cached = r.fromCache;
        serverDown = r.serverFailed;
        fromServer = r.serverItems;
      }
      final (s, f) = await _readLocal(page);
      // Stale: a newer request owns the tab now (R3).
      if (gen != _gen) return;
      final seen = _items.map((e) => e.id).toSet();
      _items.addAll(page.where((e) => seen.add(e.id)));
      started = {...started, ...s};
      failedSend = {...failedSend, ...f};
      fromCache = cached;
      serverFailed = serverDown;
      total = count;
      final received = fromServer ?? page.length;
      _serverOffset = offset + received;
      hasMore = _sortOf(q) != AmcSort.bookmarked && received > 0 && _serverOffset < count;
    } catch (_) {
      if (gen != _gen) return;
      failed = _items.isEmpty;
      hasMore = false;
    }
    loading = false;
    loadingMore = false;
    _notify();
  }

  /// Bookmarked view: the saved copies that belong in this tab (old: by
  /// status, and New AMC Report only within the 30-day window).
  Future<List<ScheduledVisit>> _bookmarksFor(AmcQuery q) async {
    final all = await (_bookmarked?.call(q.text.trim()) ?? Future.value(const <ScheduledVisit>[]));
    final statuses = amcStatusesFor(tab);
    final now = _now();
    return [
      for (final v in all)
        if (statuses.contains(v.status) && v.isWithinAmcSubmissionWindow(now)) v,
    ];
  }

  /// New AMC Report only: which visits are started on the phone and which
  /// failed to send. Started is what the report hub shows: System Status,
  /// the form or a photo saved (the card said New while the hub had steps
  /// done).
  Future<(Set<String>, Set<String>)> _readLocal(List<ScheduledVisit> page) async {
    if (tab != AmcTab.assigned) return (<String>{}, <String>{});
    final s = <String>{};
    final f = <String>{};
    for (final v in page) {
      final id = (v.id ?? '').trim();
      if (id.isEmpty) continue;
      try {
        final formSaved = _local.formSaved;
        final sendFailed = _local.sendFailed;
        if (formSaved != null || sendFailed != null) {
          if (await (formSaved?.call(id) ?? Future.value(false))) s.add(id);
          if (await (sendFailed?.call(id) ?? Future.value(false))) f.add(id);
          continue;
        }
        final p = await amcReportProgress(v);
        if (p.status || p.form || p.photos) s.add(id);
        if (p.failedSend) f.add(id);
      } catch (_) {
        // A phone read failing leaves the card as New with Submit off.
      }
    }
    return (s, f);
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
