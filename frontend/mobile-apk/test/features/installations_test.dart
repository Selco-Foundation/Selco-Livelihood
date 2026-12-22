import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:livelihood/features/i18n/installations_text.dart';
import 'package:livelihood/features/installations/installation_actions.dart';
import 'package:livelihood/features/installations/installation_item.dart';
import 'package:livelihood/features/installations/installations_data.dart';
import 'package:livelihood/features/installations/installations_page.dart';
import 'package:livelihood/model/activity_facility/activity_facility.dart';
import 'package:livelihood/model/activity_facility_workflow/activity_facility_workflow.dart';
import 'package:livelihood/model/facility_report.dart';
import 'package:livelihood/repositories/activity_facility_repo.dart';
import 'package:livelihood/repositories/pending_submission_repository.dart';
import 'package:livelihood/router/app_router.dart';
import 'package:livelihood/utils/workflow_status.dart';

ActivityFacilityWorkflow wf(
  String id, {
  String centre = 'c1',
  String name = 'Banavasi Centre',
  String code = 'INDIA_KARNATAKA_UTTARAKANNADA_SIRSI',
  bool machine = false,
  String status = FacilityInstallationStatus.assignedToFieldStaff,
}) =>
    ActivityFacilityWorkflow(
      status: status,
      activityFacility: ActivityFacility(
        id: id,
        facilityId: centre,
        status: status,
        componentType: machine ? 'MACHINE' : 'SOLAR',
        scheduledAt: DateTime(2026, 12, 1).millisecondsSinceEpoch,
        facility: Facility(facilityName: name, boundaryCode: code),
        additionalDetails: machine
            ? const ActivityFacilityAdditionalDetails(bom: {'machine_1_product': 'Roti Machine', 'machine_1_make': 'RM-200'})
            : null,
      ),
    );

PendingSubmissionRecord record(String id, PendingSubmissionState state, {bool verified = false, String centre = 'c9'}) =>
    PendingSubmissionRecord(
      activityFacilityId: id,
      facilityId: centre,
      componentType: 'SOLAR',
      state: state,
      workflowMode: 'newReport',
      workflow: wf(id, centre: centre, name: 'Sirsi Centre'),
      otpRequested: true,
      otpVerified: verified,
      submissionCompleted: false,
      createdAt: DateTime(2026),
      updatedAt: DateTime(2026),
    );

/// Server pages per status, with every request recorded.
class FakeServer {
  final pages = <String, List<ActivityFacilityWorkflow>>{};
  final calls = <({List<String> statuses, String? name, int offset, String sort})>[];
  Completer<void>? hold;

  Future<PaginatedActivityFacilities> fetch({
    required ActivityFacilitySearchModel body,
    required List<String> workflowStatuses,
    required int limit,
    required int offset,
    required String sortDirection,
  }) async {
    calls.add((statuses: workflowStatuses, name: body.facilityName, offset: offset, sort: sortDirection));
    final h = hold;
    if (h != null) await h.future;
    final all = [for (final s in workflowStatuses) ...?pages[s]]
        .where((w) => body.facilityName == null || w.facilityTitle.toLowerCase().contains(body.facilityName!.toLowerCase()))
        .toList();
    final page = all.skip(offset).take(limit).toList();
    return PaginatedActivityFacilities(
      items: page,
      totalCount: all.length,
      nextOffset: offset + page.length,
      hasMore: offset + page.length < all.length,
    );
  }
}

class _TestRouter extends RootStackRouter {
  @override
  Map<String, PageFactory> get pagesMap => {
        FieldInstallationsRoute.name: AppRouter().pagesMap[FieldInstallationsRoute.name]!,
      };

  @override
  List<AutoRoute> get routes => [AutoRoute(page: FieldInstallationsRoute.page, path: '/')];
}

void main() {
  late FakeServer server;
  late List<PendingSubmissionRecord> locals;
  late Map<String, double> progress;
  late List<String> opened;
  late int syncs;

  setUp(() {
    server = FakeServer();
    locals = [];
    progress = {};
    opened = [];
    syncs = 0;
    instTabDataFactory = (tab) => InstTabData(
          tab: tab,
          fetch: server.fetch,
          tenantId: 'pb',
          localRecords: () async => locals,
          confirmLocal: (_) async {},
          progress: (w) async => progress[w.activityFacility.id] ?? 0,
        );
    openAssetReport = (_, a, tab) async => opened.add('${tab.name}:${a.id}');
    syncWaitingReports = (_) async => syncs++;
  });

  Future<void> pump(WidgetTester tester, {String? tab}) async {
    tester.view.physicalSize = const Size(1080, 4000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp.router(
      routerConfig: _TestRouter().config(deepLinkBuilder: (_) => DeepLink([FieldInstallationsRoute(initialTab: tab)])),
    ));
    await tester.pumpAndSettle();
  }

  Future<void> expand(WidgetTester tester, String key) async {
    await tester.tap(find.descendant(of: find.byKey(ValueKey(key)), matching: find.byWidgetPredicate((w) => w is FieldPressable && w.semanticLabel == InstallationsText.expand.en)));
    await tester.pumpAndSettle();
  }

  testWidgets("tabs are the old pages, in Home's order; only the open tab loads", (tester) async {
    await pump(tester);
    final labels = [for (final t in InstallationTab.values) tabLabel(t).en];
    final tops = [for (final l in labels) tester.getTopLeft(find.textContaining(l).first).dx];
    expect(tops, [...tops]..sort());
    expect(server.calls.map((c) => c.statuses).toList(), [
      [FacilityInstallationStatus.assignedToFieldStaff]
    ]);
  });

  testWidgets("a centre's assets share one card; collapsed it counts them", (tester) async {
    server.pages[FacilityInstallationStatus.assignedToFieldStaff] = [
      wf('a1'),
      wf('a2', machine: true),
      wf('b1', centre: 'c2', name: 'Sirsi Centre', code: 'INDIA_KARNATAKA_SHIVAMOGGA_SAGAR'),
    ];
    await pump(tester);
    expect(find.byType(FieldCentreCard), findsNWidgets(2));
    expect(find.text('2 assets'), findsOneWidget);
    expect(find.text('1 asset'), findsOneWidget);
    expect(find.text('UTTARAKANNADA, SIRSI'), findsOneWidget);

    await expand(tester, 'inst-card-assigned-c1');
    expect(find.text(InstallationsText.solar.en), findsOneWidget);
    expect(find.text('Roti Machine'), findsOneWidget);
    expect(find.text('RM-200'), findsOneWidget, reason: 'spec line from the BOM until C1');
    expect(find.text(InstallationsText.startDate.en), findsNWidgets(2));
  });

  testWidgets('assigned: a started report shows In progress, Filled and Resume; a new one Start', (tester) async {
    server.pages[FacilityInstallationStatus.assignedToFieldStaff] = [wf('a1'), wf('a2', machine: true)];
    progress['a1'] = 0.25;
    await pump(tester);
    await expand(tester, 'inst-card-assigned-c1');

    final started = find.byKey(const ValueKey('inst-asset-assigned-a1'));
    expect(find.descendant(of: started, matching: find.text(InstallationsText.statusProgress.en)), findsOneWidget);
    expect(find.descendant(of: started, matching: find.byType(FieldProgressBar)), findsOneWidget);
    expect(find.descendant(of: started, matching: find.text(InstallationsText.resume.en)), findsOneWidget);
    final fresh = find.byKey(const ValueKey('inst-asset-assigned-a2'));
    expect(find.descendant(of: fresh, matching: find.text(InstallationsText.statusNew.en)), findsOneWidget);

    // The report page stays open until it is closed, like a pushed route.
    final page = Completer<void>();
    openAssetReport = (_, a, tab) {
      opened.add('${tab.name}:${a.id}');
      return page.future;
    };
    await tester.tap(find.byKey(const ValueKey('inst-open-assigned-a2')));
    await tester.tap(find.byKey(const ValueKey('inst-open-assigned-a2')), warnIfMissed: false);
    await tester.pump();
    expect(opened, ['assigned:a2'], reason: 'a double tap opens once');
    page.complete();
    await tester.pumpAndSettle();
  });

  testWidgets("pending: the phone's reports first (code, sync), then the server's; Sync sends", (tester) async {
    server.pages[FacilityInstallationStatus.submittedByFieldStaff] = [
      wf('s1', status: FacilityInstallationStatus.submittedByFieldStaff),
    ];
    locals = [
      record('l1', PendingSubmissionState.pendingOtpApproval),
      record('l2', PendingSubmissionState.pendingApproval, verified: true),
      // Already on the server: shown once, as the server's.
      record('s1', PendingSubmissionState.pendingApproval, verified: true, centre: 'c1'),
    ];
    await pump(tester, tab: 'pending');
    expect(find.text('3 installations'), findsOneWidget);
    await expand(tester, 'inst-card-pending-c9');

    final code = find.byKey(const ValueKey('inst-asset-pending-l1'));
    expect(find.descendant(of: code, matching: find.text(InstallationsText.statusCode.en)), findsOneWidget);
    final sync = find.byKey(const ValueKey('inst-asset-pending-l2'));
    expect(find.descendant(of: sync, matching: find.text(InstallationsText.statusSync.en)), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('inst-sync-pending-l2')));
    await tester.pumpAndSettle();
    expect(syncs, 1);

    await expand(tester, 'inst-card-pending-c1');
    final s1 = find.byKey(const ValueKey('inst-asset-pending-s1'));
    expect(find.descendant(of: s1, matching: find.text(InstallationsText.viewSummary.en)), findsOneWidget);
    expect(find.descendant(of: s1, matching: find.text(InstallationsText.submissionDate.en)), findsNothing,
        reason: 'no workflow date in the test record');
  });

  testWidgets('search goes to the server (and the phone records); sort Oldest sends ASC', (tester) async {
    server.pages[FacilityInstallationStatus.assignedToFieldStaff] = [wf('a1'), wf('b1', centre: 'c2', name: 'Sirsi Centre')];
    await pump(tester);
    await tester.enterText(find.byType(EditableText).first, 'sirsi');
    await tester.pump(const Duration(milliseconds: 500));
    await tester.pumpAndSettle();
    expect(server.calls.last.name, 'sirsi');
    expect(find.byType(FieldCentreCard), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('inst-sort')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(InstallationsText.sortOldest.en));
    await tester.pumpAndSettle();
    await tester.tap(find.text(InstallationsText.sort.en).last);
    await tester.pumpAndSettle();
    expect(server.calls.last.sort, 'ASC');
  });

  testWidgets('a District filter reads every page, then shows only that district', (tester) async {
    server.pages[FacilityInstallationStatus.assignedToFieldStaff] = [
      for (var i = 0; i < 12; i++) wf('a$i', centre: 'c$i', code: 'INDIA_KARNATAKA_UTTARAKANNADA_SIRSI'),
      wf('z1', centre: 'cz', code: 'INDIA_KARNATAKA_SHIVAMOGGA_SAGAR'),
    ];
    await pump(tester);
    // The first request is one page; the list then fills the tall screen.
    expect(server.calls.first.offset, 0);

    // Load the rest so SHIVAMOGGA is a choice.
    final d = InstTabData(tab: InstallationTab.assigned, fetch: server.fetch, tenantId: 'pb', progress: (_) async => 0);
    await d.reload(const InstQuery(districts: {'SHIVAMOGGA'}));
    expect(d.items.map((a) => a.id), ['z1']);
    expect(d.hasMore, isFalse);
    expect(server.calls.where((c) => c.offset > 0), isNotEmpty);
  });

  test('a slower earlier reply never lands on a newer search (R3)', () async {
    server.pages[FacilityInstallationStatus.assignedToFieldStaff] = [wf('a1'), wf('b1', centre: 'c2', name: 'Sirsi Centre')];
    final d = InstTabData(tab: InstallationTab.assigned, fetch: server.fetch, tenantId: 'pb', progress: (_) async => 0);
    final slow = Completer<void>();
    server.hold = slow;
    final first = d.reload(const InstQuery());
    server.hold = null;
    await d.reload(const InstQuery(text: 'sirsi'));
    expect(d.items.map((a) => a.id), ['b1']);
    slow.complete();
    await first;
    expect(d.items.map((a) => a.id), ['b1']);
  });
}
