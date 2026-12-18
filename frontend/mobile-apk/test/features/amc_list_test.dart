import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:livelihood/features/amc/amc_data.dart';
import 'package:livelihood/features/amc/amc_item.dart';
import 'package:livelihood/features/home/home_counts.dart';
import 'package:livelihood/model/amc/scheduled_visit.dart';
import 'package:livelihood/repositories/amc/scheduled_visit_repo.dart';

ScheduledVisit visit(String id, {String status = 'SCHEDULED', DateTime? scheduled}) =>
    ScheduledVisit(id: id, status: status, scheduledDate: scheduled);

/// One recorded fetch call.
class Call {
  Call(this.statuses, this.delayedOnly, this.sortDirection, this.limit, this.offset, this.text);
  final List<String> statuses;
  final bool delayedOnly;
  final String? sortDirection;
  final int limit;
  final int offset;
  final String? text;
}

void main() {
  // R2: each tab lists exactly the old list's statuses, the same lists
  // Home counts, so a Home number and its tab always agree.
  test('AMC tabs use the old lists, the same as Home', () {
    expect(amcStatusesFor(AmcTab.assigned), ['SCHEDULED']); // New AMC Report
    expect(amcStatusesFor(AmcTab.pendingCode), ['PENDING_OTP_APPROVAL']); // draft tab 1
    expect(amcStatusesFor(AmcTab.pending), ['PENDING_APPROVAL']); // draft tab 2
    expect(amcStatusesFor(AmcTab.rejected), ['REJECTED']); // inbox tab 1
    expect(amcStatusesFor(AmcTab.approved), ['APPROVED']); // inbox tab 2
    expect(amcStatusesFor(AmcTab.assigned), AmcHomeStatuses.assigned);
    expect(amcStatusesFor(AmcTab.pendingCode), AmcHomeStatuses.pendingCode);
    expect(amcStatusesFor(AmcTab.pending), AmcHomeStatuses.pendingApproval);
    expect(amcStatusesFor(AmcTab.rejected), AmcHomeStatuses.rejected);
    expect(amcStatusesFor(AmcTab.approved), AmcHomeStatuses.approved);
  });

  test('New AMC Report cards: In progress with a saved form, else Delayed or New', () {
    final now = DateTime(2026, 12, 18, 10);
    final overdue = visit('a', scheduled: DateTime(2026, 12, 10));
    final due = visit('b', scheduled: DateTime(2026, 12, 25));
    expect(amcCardStatusOf(due, AmcTab.assigned, started: false, now: now), AmcCardStatus.fresh);
    expect(amcCardStatusOf(overdue, AmcTab.assigned, started: false, now: now), AmcCardStatus.delayed);
    expect(amcCardStatusOf(overdue, AmcTab.assigned, started: true, now: now), AmcCardStatus.inProgress);
    // Other tabs follow the tab.
    expect(amcCardStatusOf(visit('c', status: 'REJECTED'), AmcTab.rejected, started: true), AmcCardStatus.rejected);
    // A visit sent from this phone that the server still has as
    // SCHEDULED stays in Pending code (old draft page).
    expect(amcCardStatusOf(visit('d'), AmcTab.pendingCode, started: false), AmcCardStatus.pendingCode);
  });

  group('AmcTabData', () {
    late List<Call> calls;
    late Map<int, Completer<PaginatedScheduledVisits>> replies;

    AmcTabData data(AmcTab tab, {List<ScheduledVisit> bookmarks = const [], DateTime? now}) => AmcTabData(
          tab: tab,
          now: now == null ? null : () => now,
          bookmarked: (q) async => bookmarks,
          local: AmcLocalChecks(
            formSaved: (id) async => id == 'saved',
            sendFailed: (id) async => id == 'failed',
          ),
          fetch: ({required statuses, facilityName, sortDirection, delayedOnly = false, limit = 10, offset = 0}) {
            calls.add(Call(statuses, delayedOnly, sortDirection, limit, offset, facilityName));
            final c = Completer<PaginatedScheduledVisits>();
            replies[calls.length] = c;
            return c.future;
          },
        );

    PaginatedScheduledVisits page(List<String> ids, int total, {bool cache = false}) =>
        PaginatedScheduledVisits(items: [for (final id in ids) visit(id)], totalCount: total, fromCache: cache);

    setUp(() {
      calls = [];
      replies = {};
    });

    test('a late reply to an older request changes nothing (R3)', () async {
      final d = data(AmcTab.pending);
      final first = d.reload(const AmcQuery(text: 'ra'));
      final second = d.reload(const AmcQuery(text: 'ram'));
      replies[2]!.complete(page(['new'], 1));
      await second;
      replies[1]!.complete(page(['old1', 'old2'], 9, cache: true));
      await first;
      expect(d.items.map((f) => f.id), ['new']);
      expect(d.total, 1);
      expect(d.fromCache, isFalse);
      expect(d.loading, isFalse);
    });

    test('pages load in order; more is refused before the first page', () async {
      final d = data(AmcTab.approved);
      await d.loadMore(const AmcQuery());
      expect(calls, isEmpty);
      final r = d.reload(const AmcQuery());
      await d.loadMore(const AmcQuery()); // still loading: refused
      expect(calls, hasLength(1));
      replies[1]!.complete(page(['1', '2'], 3));
      await r;
      expect(d.hasMore, isTrue);
      final m = d.loadMore(const AmcQuery());
      expect(calls.last.offset, 2);
      replies[2]!.complete(page(['3'], 3));
      await m;
      expect(d.items.map((f) => f.id), ['1', '2', '3']);
      expect(d.hasMore, isFalse);
    });

    test('a closed tab only counts, with one record', () async {
      final d = data(AmcTab.rejected);
      final c = d.count(const AmcQuery());
      expect(calls.single.limit, 1);
      replies[1]!.complete(page(['x'], 7));
      await c;
      expect(d.total, 7);
      expect(d.loaded, isFalse);
      expect(d.items, isEmpty);
    });

    test('Delayed asks the old delayed list, on New AMC Report only', () async {
      unawaited(data(AmcTab.assigned).reload(const AmcQuery(sort: AmcSort.delayed)));
      expect(calls.last.delayedOnly, isTrue);
      expect(calls.last.statuses, ['SCHEDULED']);
      unawaited(data(AmcTab.approved).reload(const AmcQuery(sort: AmcSort.delayed)));
      expect(calls.last.delayedOnly, isFalse);
      expect(calls.last.sortDirection, isNull);
      unawaited(data(AmcTab.approved).reload(const AmcQuery(sort: AmcSort.oldest, text: ' ram ')));
      expect(calls.last.sortDirection, 'ASC');
      expect(calls.last.text, 'ram');
    });

    test('New AMC Report reads saved forms and failed sends from the phone', () async {
      final d = data(AmcTab.assigned);
      final r = d.reload(const AmcQuery());
      replies[1]!.complete(page(['saved', 'failed', 'plain'], 3));
      await r;
      expect(d.started, {'saved'});
      expect(d.failedSend, {'failed'});
    });

    test('Bookmarked shows the saved copies that belong in the tab', () async {
      final now = DateTime(2026, 12, 18);
      final d = data(
        AmcTab.assigned,
        now: now,
        bookmarks: [
          visit('soon', scheduled: DateTime(2026, 12, 30)),
          visit('later', scheduled: DateTime(2027, 3, 1)), // outside the 30 days
          visit('other', status: 'APPROVED'),
        ],
      );
      await d.reload(const AmcQuery(sort: AmcSort.bookmarked));
      expect(calls, isEmpty); // no server call
      expect(d.items.map((f) => f.id), ['soon']);
      expect(d.total, 1);
      expect(d.hasMore, isFalse);
    });
  });
}
