import 'package:flutter/foundation.dart';

import '../../data/network_manager.dart';
import '../../model/amc/scheduled_visit.dart';
import '../../repositories/amc/amc_bookmark_repo.dart';
import '../../utils/role_login_resolver.dart';
import '../../utils/envConfig.dart';

enum BookmarkResult { done, offline, failed }

/// AMC visit bookmarks: the old lists' phone store, so bookmarks made in
/// the old screens show here. Adding one needs network (the old rule);
/// removing works offline.
class AmcBookmarks extends ChangeNotifier {
  AmcBookmarks({required String userId, ReportBookmarkRepository<ScheduledVisit>? repo})
      : repo = repo ??
            AmcBookmarkRepository(
              tenantId: envConfig.variables.tenantId,
              userId: userId,
              userType: USER_TYPES.AMC.name,
            );

  final ReportBookmarkRepository<ScheduledVisit> repo;
  Set<String> ids = {};
  final Set<String> busy = {};
  bool loaded = false;
  bool _disposed = false;

  Future<void> load() async {
    try {
      ids = await repo.ids();
      loaded = true;
    } catch (_) {}
    _notify();
  }

  Future<List<ScheduledVisit>> list(String query) => repo.list(query: query);

  Future<BookmarkResult> toggle(ScheduledVisit v) async {
    final id = (v.id ?? '').trim();
    if (id.isEmpty || !loaded || busy.contains(id)) return BookmarkResult.done;
    busy.add(id);
    _notify();
    try {
      if (ids.contains(id)) {
        await repo.remove(id);
      } else {
        await NetworkService().ensureOnlineOrThrow();
        await repo.save(v);
      }
      ids = await repo.ids();
      return BookmarkResult.done;
    } on NetworkException {
      return BookmarkResult.offline;
    } catch (_) {
      return BookmarkResult.failed;
    } finally {
      busy.remove(id);
      _notify();
    }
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
