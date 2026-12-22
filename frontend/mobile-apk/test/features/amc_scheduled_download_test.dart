import 'dart:async';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:isar/isar.dart';
import 'package:livelihood/data/nosql/cache_amc_failed_scheduled_visit.dart';
import 'package:livelihood/data/nosql/cache_prefilled_scheduled_visit.dart';
import 'package:livelihood/data/nosql/cache_scheduled_visit.dart';
import 'package:livelihood/model/amc/scheduled_visit.dart';
import 'package:livelihood/repositories/amc/scheduled_visit_repo.dart';

/// Counts downloads; each answer waits until the test releases it.
class _CountingRemote extends ScheduledVisitRemoteRepository {
  int downloads = 0;
  final gate = Completer<void>();

  @override
  Future<List<ScheduledVisit>> fetchAllScheduled({String? searchText, int pageSize = 50, int maxPages = 40}) async {
    downloads++;
    await gate.future;
    final now = DateTime.now();
    return [
      ScheduledVisit(id: 'late', status: 'SCHEDULED', scheduledDate: now.subtract(const Duration(days: 3))),
      ScheduledVisit(id: 'soon', status: 'SCHEDULED', scheduledDate: now.add(const Duration(days: 3))),
    ];
  }
}

void main() {
  test("Home's New AMC Report and Delayed counts download the visits once, and a later reload downloads again",
      () async {
    final dir = await Directory.systemTemp.createTemp('amc-download-');
    final isar = await Isar.open(
      [CacheScheduledVisitSchema, CachePrefilledScheduledVisitSchema, CacheAmcFailedScheduledVisitSchema],
      directory: dir.path,
      inspector: false,
    );
    addTearDown(() async {
      await isar.close(deleteFromDisk: true);
      await dir.delete(recursive: true);
    });
    final remote = _CountingRemote();
    final repo = ScheduledVisitRepository(isar: isar, remote: remote);

    final assigned = repo.fetchByWorkflowStatus(statuses: const ['SCHEDULED'], limit: 1);
    final delayed = repo.fetchByWorkflowStatus(statuses: const ['SCHEDULED'], delayedOnly: true, limit: 1);
    remote.gate.complete();
    final r = await Future.wait([assigned, delayed]);
    expect(remote.downloads, 1);
    expect(r[0].totalCount, 2);
    expect(r[1].totalCount, 1);

    await repo.fetchByWorkflowStatus(statuses: const ['SCHEDULED'], limit: 10);
    expect(remote.downloads, 2, reason: 'a finished download is never reused');
  });
}
