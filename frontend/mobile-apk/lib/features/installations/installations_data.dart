import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../model/activity_facility/activity_facility.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/facility_report.dart';
import '../../repositories/activity_facility_repo.dart';
import '../../repositories/pending_submission_repository.dart';
import '../../utils/envConfig.dart';
import '../../utils/workflow_status.dart';
import 'installation_item.dart';

/// The old list's server call (`activities/_search` by workflow status).
typedef InstFetch = Future<PaginatedActivityFacilities> Function({
  required ActivityFacilitySearchModel body,
  required List<String> workflowStatuses,
  required int limit,
  required int offset,
  required String sortDirection,
});

/// Search, sort and filters of the list.
@immutable
class InstQuery {
  const InstQuery({this.text = '', this.sort = defaultSortDirection, this.districts = const {}, this.blocks = const {}});

  final String text;

  /// `DESC` newest first (old default) or `ASC`.
  final String sort;
  final Set<String> districts;
  final Set<String> blocks;

  bool get hasText => text.trim().isNotEmpty;
  bool get filtered => districts.isNotEmpty || blocks.isNotEmpty;

  InstQuery copyWith({String? text, String? sort, Set<String>? districts, Set<String>? blocks}) => InstQuery(
        text: text ?? this.text,
        sort: sort ?? this.sort,
        districts: districts ?? this.districts,
        blocks: blocks ?? this.blocks,
      );

  bool matches(AssetItem a) =>
      (districts.isEmpty || districts.contains(a.locality.district)) &&
      (blocks.isEmpty || blocks.contains(a.locality.block));
}

/// Most pages read when a District / Block filter is on.
const int kInstFilterMaxPages = 30;

/// One tab's list: the old page's loader (same statuses, search, sort and
/// paging), plus, on Pending Approval, the reports saved on this phone as
/// the old Pending Approval page showed them. Only the open tab loads (R3);
/// every reply is checked against the newest request before any state
/// changes.
class InstTabData extends ChangeNotifier {
  InstTabData({
    required this.tab,
    InstFetch? fetch,
    String? tenantId,
    Future<List<PendingSubmissionRecord>> Function()? localRecords,
    Future<void> Function(Iterable<String> serverIds)? confirmLocal,
    Future<double> Function(ActivityFacilityWorkflow wf)? progress,
  })  : _fetchPage = fetch,
        _tenantId = tenantId,
        _localRecords = localRecords,
        _confirmLocal = confirmLocal,
        _progress = progress;

  final InstallationTab tab;
  final InstFetch? _fetchPage;
  final String? _tenantId;
  final Future<List<PendingSubmissionRecord>> Function()? _localRecords;
  final Future<void> Function(Iterable<String>)? _confirmLocal;
  final Future<double> Function(ActivityFacilityWorkflow)? _progress;

  InstFetch get _fetch => _fetchPage ?? activityFacilityRepository.fetchByWorkflowPaginated;

  static const int pageSize = 10;

  final List<AssetItem> _items = [];
  bool loaded = false;
  bool loading = false;
  bool loadingMore = false;
  bool hasMore = false;
  bool fromCache = false;
  bool failed = false;
  int? total;
  int _nextOffset = 0;
  int _localCount = 0;
  int _gen = 0;
  bool _disposed = false;

  List<AssetItem> get items => List.unmodifiable(_items);
  List<Centre> get centres => groupByCentre(_items);

  /// District and block names of what is loaded, for the filter sheet.
  /// DUMMY-BACKEND: N3 returns the user's districts and blocks; until then
  /// the loaded records' (all pages are read while a filter is on).
  ({Set<String> districts, Set<String> blocks}) get places => (
        districts: {for (final a in _items) if (a.locality.district.isNotEmpty) a.locality.district},
        blocks: {for (final a in _items) if (a.locality.block.isNotEmpty) a.locality.block},
      );

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  void reset() {
    _gen++;
    _items.clear();
    loaded = false;
    loading = false;
    loadingMore = false;
    hasMore = false;
    fromCache = false;
    failed = false;
    _nextOffset = 0;
  }

  Future<void> reload(InstQuery q) async {
    final gen = ++_gen;
    _items.clear();
    loaded = true;
    loading = true;
    loadingMore = false;
    failed = false;
    _nextOffset = 0;
    _localCount = 0;
    _notify();
    await _load(q, gen, first: true);
  }

  Future<void> loadMore(InstQuery q) async {
    if (!loaded || loading || loadingMore || !hasMore) return;
    loadingMore = true;
    _notify();
    await _load(q, _gen, first: false);
  }

  Future<void> _load(InstQuery q, int gen, {required bool first}) async {
    try {
      final body = ActivityFacilitySearchModel(
        tenantId: _tenantId ?? envConfig.variables.tenantId,
        facilityName: q.hasText ? q.text.trim() : null,
      );
      final statuses = modeOf(tab).workflowStatuses;
      var offset = _nextOffset;
      final server = <ActivityFacilityWorkflow>[];
      PaginatedActivityFacilities page;
      var pages = 0;
      // A filter is applied on the phone (DUMMY-BACKEND until C2 takes
      // district / block), so it reads every page first: filtering one page
      // at a time would hide matches on later pages.
      do {
        page = await _fetch(
          body: body,
          workflowStatuses: statuses,
          limit: pageSize,
          offset: offset,
          sortDirection: q.sort,
        );
        server.addAll(page.items);
        offset = page.nextOffset;
        pages++;
      } while (q.filtered && page.hasMore && pages < kInstFilterMaxPages);

      var locals = <AssetItem>[];
      if (first && tab == InstallationTab.pending) {
        final ids = server.map((w) => w.activityFacility.id).whereType<String>();
        await (_confirmLocal ?? pendingSubmissionRepository.removeConfirmed)(ids);
        final serverIds = ids.toSet();
        final query = q.text.trim().toLowerCase();
        final records = await (_localRecords ?? pendingSubmissionRepository.readAll)();
        locals = [
          for (final r in records)
            if (!serverIds.contains(r.activityFacilityId) &&
                (query.isEmpty || r.workflow.facilityTitle.toLowerCase().contains(query)))
              AssetItem.local(r),
        ];
      }

      final progressOf = _progress ?? (wf) async => (await wf.installationState()).fraction;
      final assets = tab == InstallationTab.assigned
          ? await Future.wait(server.map((wf) async => AssetItem.server(wf, progress: await _safe(progressOf, wf))))
          : [for (final wf in server) AssetItem.server(wf)];

      // Stale: a newer request owns the tab now (R3).
      if (gen != _gen) return;
      final seen = _items.map((a) => a.id).toSet();
      final fresh = [...locals, ...assets].where((a) => q.matches(a) && seen.add(a.id));
      _items.addAll(fresh);
      _nextOffset = offset;
      hasMore = !q.filtered && page.hasMore;
      fromCache = page.fromCache;
      if (first) _localCount = locals.length;
      // Server total plus this phone's reports (the old page listed both).
      total = q.filtered ? _items.length : page.totalCount + _localCount;
    } catch (_) {
      if (gen != _gen) return;
      failed = _items.isEmpty;
      hasMore = false;
    }
    if (gen != _gen) return;
    loading = false;
    loadingMore = false;
    _notify();
  }

  static Future<double> _safe(Future<double> Function(ActivityFacilityWorkflow) f, ActivityFacilityWorkflow wf) async {
    try {
      return await f(wf).timeout(const Duration(seconds: 3));
    } catch (_) {
      return 0;
    }
  }
}
