import 'package:dio/dio.dart';
import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:livelihood/blocs/amc_otp/amc_otp.dart';
import 'package:livelihood/features/amc/amc_code_page.dart';
import 'package:livelihood/features/amc/amc_form_page.dart';
import 'package:livelihood/model/amc/amc_site_details.dart';
import 'package:livelihood/features/report/form_schema.dart';
import 'package:livelihood/utils/dynamic_form_schema.dart';
import '../fixtures/amc_report_form_schema.dart';
import 'package:livelihood/features/amc/amc_photos_page.dart';
import 'package:livelihood/features/amc/amc_report_data.dart';
import 'package:livelihood/features/i18n/amc_text.dart';
import 'package:livelihood/features/i18n/report_text.dart';
import 'package:livelihood/features/i18n/shell_text.dart';
import 'package:livelihood/features/report/report_photo.dart';
import 'package:livelihood/model/amc/scheduled_visit.dart';
import 'package:livelihood/repositories/amc/amc_remote_data_source.dart';
import 'package:livelihood/repositories/amc/scheduled_visit_repo.dart';
import 'package:livelihood/repositories/amc/amc_system_status_repo.dart';
import 'package:livelihood/router/app_router.dart';
import 'package:livelihood/utils/amc/amc_utils.dart';

/// The new AMC report pages, with stand-ins for Home and the AMC list (which
/// shows the tab it was opened on).
class _AmcReportTestRouter extends RootStackRouter {
  @override
  Map<String, PageFactory> get pagesMap {
    final app = AppRouter().pagesMap;
    return {
      FieldAmcReportRoute.name: app[FieldAmcReportRoute.name]!,
      FieldAmcStatusRoute.name: app[FieldAmcStatusRoute.name]!,
      FieldAmcPhotosRoute.name: app[FieldAmcPhotosRoute.name]!,
      FieldAmcCodeRoute.name: app[FieldAmcCodeRoute.name]!,
      FieldAmcFormRoute.name: app[FieldAmcFormRoute.name]!,
      // In a Scaffold, like the real pages, so the done toast shows on them.
      FieldHomeRoute.name: (data) => AutoRoutePage(routeData: data, child: const Scaffold(body: Text('home'))),
      FieldAmcRoute.name: (data) =>
          AutoRoutePage(routeData: data, child: Scaffold(body: Text('AMC list ${data.queryParams.optString('tab')}'))),
    };
  }

  @override
  List<AutoRoute> get routes => [
        AutoRoute(page: FieldAmcReportRoute.page, path: '/'),
        AutoRoute(page: FieldAmcStatusRoute.page, path: '/status'),
        AutoRoute(page: FieldAmcPhotosRoute.page, path: '/photos'),
        AutoRoute(page: FieldAmcCodeRoute.page, path: '/code'),
        AutoRoute(page: FieldAmcFormRoute.page, path: '/form'),
        AutoRoute(page: FieldHomeRoute.page, path: '/home'),
        AutoRoute(page: FieldAmcRoute.page, path: '/amc'),
      ];
}

class _MemoryStatusStore implements AmcSystemStatusLocalStore {
  final Map<String, Map<String, dynamic>> values = {};
  @override
  Future<Map<String, dynamic>?> read(String visitId) async => values[visitId];
  @override
  Future<void> write(String visitId, Map<String, dynamic> value) async =>
      values[visitId] = {...?values[visitId], ...value};
}

class _MemoryQueue implements AmcSystemStatusQueueStore {
  List<Map<String, dynamic>> items = [];
  @override
  Future<List<Map<String, dynamic>>> read() async => [...items];
  @override
  Future<void> write(List<Map<String, dynamic>> value) async => items = [...value];
}

const _visit = ScheduledVisit(id: 'v1', status: 'SCHEDULED', facilityName: 'Banavasi Centre');

/// The AMC server as the code screen sees it.
class _FakeVisitRemote extends ScheduledVisitRemoteRepository {
  _FakeVisitRemote() : super(dataSource: _NoDataSource());

  final codes = <String>[];
  int resends = 0;
  Object? submitError;
  String? replyStatus = 'PENDING_APPROVAL';

  @override
  Future<ScheduledVisit?> updateVisitWorkflow({
    required String visitId,
    String? otp,
    String? status,
    Map<String, dynamic>? responses,
    List<AmcDocument>? visitDocuments,
    Map<String, dynamic>? reportAdditionalDetails,
  }) async {
    codes.add('$visitId:$status:$otp');
    final error = submitError;
    if (error != null) throw error;
    return ScheduledVisit(id: visitId, status: replyStatus);
  }

  @override
  Future<void> resendVisitOtp({required String visitId}) async => resends++;
}

class _NoDataSource implements AmcRemoteDataSource {
  @override
  dynamic noSuchMethod(Invocation invocation) => throw UnimplementedError();
}

DioException _serverError(String code) => DioException(
      requestOptions: RequestOptions(path: '/workflow'),
      type: DioExceptionType.badResponse,
      response: Response(
        requestOptions: RequestOptions(path: '/workflow'),
        statusCode: 400,
        data: {
          'Errors': [
            {'code': code, 'message': 'from server'}
          ]
        },
      ),
    );

void main() {
  late AmcReportProgress progress;
  late List<String> sent;
  late String? sendError;
  late _FakeVisitRemote remote;

  setUp(() {
    remote = _FakeVisitRemote();
    progress = const AmcReportProgress();
    sent = [];
    sendError = null;
    amcReportProgress = (_) async => progress;
    sendAmcReport = (_, visit) async {
      sent.add(visit.id!);
      return sendError;
    };
  });

  Future<void> pump(WidgetTester tester, PageRouteInfo route, {List<PageRouteInfo>? below}) async {
    final routes = [...?below, route];
    // Made inside the test so its events run under the test's clock.
    final otpBloc = AmcOtpBloc(
      scheduledVisitRepo: remote,
      isOnline: () async => true,
      cacheVisit: (_) async {},
      clearLocalData: (_) async {},
    );
    addTearDown(otpBloc.close);
    tester.view.physicalSize = const Size(1080, 4000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final router = _AmcReportTestRouter();
    await tester.pumpWidget(MaterialApp.router(
      routerConfig: router.config(deepLinkBuilder: (_) => DeepLink(routes)),
      builder: (_, child) => BlocProvider.value(value: otpBloc, child: child!),
    ));
    await tester.pumpAndSettle();
  }

  Finder chipOf(String step) => find.descendant(
        of: find.ancestor(of: find.text(step), matching: find.byType(FieldPressable)).first,
        matching: find.byType(FieldChip),
      );
  String chipText(WidgetTester tester, String step) => tester.widget<FieldChip>(chipOf(step)).label;

  group('hub', () {
    testWidgets('old order of steps; the form waits for System Status; send waits for all', (tester) async {
      await pump(tester, FieldAmcReportRoute(visit: _visit, origin: FormOrigin.overallSummary));

      final titles = [AmcText.statusStep.en, AmcText.formStep.en, AmcText.photosStep.en, AmcText.submit.en];
      final tops = [for (final t in titles) tester.getTopLeft(find.text(t)).dy];
      expect(tops, [...tops]..sort(), reason: 'System status, form, photo, submit');
      expect(chipText(tester, AmcText.statusStep.en), ReportText.notStarted.en);
      expect(chipText(tester, AmcText.formStep.en), ReportText.locked.en);
      expect(chipText(tester, AmcText.submit.en), ReportText.locked.en);

      // A locked row says what is still open (R1).
      await tester.tap(find.text(AmcText.submit.en));
      await tester.pump();
      expect(find.text(AmcText.finishFirst.en), findsOneWidget);
      expect(find.text('Still open: ${AmcText.statusStep.en}, ${AmcText.formStep.en}, ${AmcText.photosStep.en}'),
          findsOneWidget);
      expect(sent, isEmpty);
    });

    testWidgets('a locked Submit names only the steps still open', (tester) async {
      progress = const AmcReportProgress(status: true, photos: true);
      await pump(tester, FieldAmcReportRoute(visit: _visit, origin: FormOrigin.overallSummary));
      await tester.tap(find.text(AmcText.submit.en));
      await tester.pump();
      expect(find.text('Still open: ${AmcText.formStep.en}'), findsOneWidget);
    });

    testWidgets('a quick double tap on a step opens it once', (tester) async {
      loadAmcPhotos = (_) async => const [];
      await pump(tester, FieldAmcReportRoute(visit: _visit, origin: FormOrigin.overallSummary));
      await tester.tap(find.text(AmcText.photosStep.en));
      await tester.tap(find.text(AmcText.photosStep.en), warnIfMissed: false);
      await tester.pumpAndSettle();
      expect(find.byType(FieldAmcPhotosPage, skipOffstage: false), findsOneWidget);
    });

    testWidgets('everything saved: Submit sends once, then opens the code screen', (tester) async {
      progress = const AmcReportProgress(status: true, form: true, photos: true);
      await pump(tester, FieldAmcReportRoute(visit: _visit, origin: FormOrigin.overallSummary));
      expect(chipText(tester, AmcText.formStep.en), ReportText.done.en);
      expect(find.text('3 of 4 steps done'), findsOneWidget);

      await tester.tap(find.text(AmcText.submit.en));
      await tester.tap(find.text(AmcText.submit.en), warnIfMissed: false);
      await tester.pumpAndSettle();
      expect(sent, ['v1']);
      expect(find.byType(FieldAmcCodePage), findsOneWidget);
    });

    testWidgets('a failed send stays on the hub with the reason', (tester) async {
      progress = const AmcReportProgress(status: true, form: true, photos: true);
      sendError = 'No internet connection';
      await pump(tester, FieldAmcReportRoute(visit: _visit, origin: FormOrigin.overallSummary));

      await tester.tap(find.text(AmcText.submit.en));
      await tester.pumpAndSettle();
      expect(find.text('No internet connection'), findsOneWidget);
      expect(find.byType(FieldAmcCodePage), findsNothing);
    });

    testWidgets('a report that failed to send says so', (tester) async {
      progress = const AmcReportProgress(status: true, form: true, photos: true, failedSend: true);
      await pump(tester, FieldAmcReportRoute(visit: _visit, origin: FormOrigin.overallSummary));
      expect(find.text(AmcText.failedSend.en), findsOneWidget);
    });

    testWidgets('a sent report is read-only: steps to view, no Submit', (tester) async {
      await pump(tester, FieldAmcReportRoute(visit: _visit, origin: FormOrigin.submitted));
      expect(chipText(tester, AmcText.statusStep.en), ReportText.view.en);
      expect(chipText(tester, AmcText.formStep.en), ReportText.view.en);
      expect(find.text(AmcText.submit.en), findsNothing);
    });

    testWidgets("a rejected report shows the reviewer's reasons", (tester) async {
      final rejected = ScheduledVisit(
        id: 'v2',
        status: 'REJECTED',
        facilityName: 'Sirsi Centre',
        processInstances: [
          AmcWorkflow(comment: '[{"reason":"Photo is blurred","comment":"Retake in daylight"}]'),
        ],
      );
      await pump(tester, FieldAmcReportRoute(visit: rejected, origin: FormOrigin.submitForApproval));
      expect(find.text(AmcText.rejectedTitle.en), findsOneWidget);
      expect(find.text('Photo is blurred'), findsOneWidget);
      expect(find.textContaining('Retake in daylight', findRichText: true), findsOneWidget);
      expect(find.text(AmcText.submit.en), findsOneWidget);
    });
  });

  group('System status', () {
    late _MemoryStatusStore store;
    late AmcSystemStatusRepository repository;

    setUp(() {
      store = _MemoryStatusStore();
      repository = AmcSystemStatusRepository(
        store: store,
        queue: _MemoryQueue(),
        isOnline: () async => true,
        hasSession: () async => true,
      );
    });

    testWidgets('both answers are required (checked on tap), then saved', (tester) async {
      await pump(tester, FieldAmcStatusRoute(visit: _visit, origin: FormOrigin.overallSummary, repository: repository));

      await tester.tap(find.byKey(const ValueKey('amc-status-save')));
      await tester.pumpAndSettle();
      expect(find.text(AmcText.required.en), findsNWidgets(2));
      expect(store.values, isEmpty);

      await tester.tap(find.byKey(const ValueKey('amc-status-in-use-yes')));
      await tester.tap(find.byKey(const ValueKey('amc-status-functional-yes')));
      await tester.pump();
      await tester.tap(find.byKey(const ValueKey('amc-status-save')));
      await tester.pumpAndSettle();
      expect(store.values['v1']?[AmcSystemStatus.inUseKey], true);
      expect(store.values['v1']?[AmcSystemStatus.functionalKey], true);
    });

    test("from the server: only verification photos (or untyped ones), never other documents", () {
      final visit = ScheduledVisit(
        id: 'v1',
        visitReport: ScheduledVisitReport(documents: [
          AmcDocument(documentType: 'AMC_VERIFICATION_PHOTO', fileStore: 'fs-photo'),
          AmcDocument(fileStore: 'fs-old'),
          AmcDocument(documentType: 'AMC_PHOTO_NE_PCU', fileStore: 'fs-reading'),
          AmcDocument(documentType: 'AMC_REPORT_PDF', fileStore: 'fs-pdf'),
        ]),
      );
      expect(amcServerPhotoIds(visit), ['fs-photo', 'fs-old']);
    });

    testWidgets('read-only for a sent report', (tester) async {
      store.values['v1'] = {AmcSystemStatus.inUseKey: true, AmcSystemStatus.functionalKey: false};
      await pump(tester, FieldAmcStatusRoute(visit: _visit, origin: FormOrigin.submitted, repository: repository));
      expect(find.byKey(const ValueKey('amc-status-save')), findsNothing);
      final yes = tester.widget<FieldRadio<bool>>(find.byKey(const ValueKey('amc-status-in-use-yes')));
      expect(yes.groupValue, true);
      expect(yes.onChanged, isNull);
    });
  });

  group('Verification photograph', () {
    late List<List<String>> saved;

    setUp(() {
      saved = [];
      loadAmcPhotos = (_) async => const [];
      saveAmcPhotos = ({required visitId, required photos, required latitude, required longitude}) async {
        saved.add([for (final p in photos) p.path]);
      };
      pickReportPhotos = (context, {required title, multiple = false}) async => ['/tmp/a.jpg'];
    });

    testWidgets('at least one photo; Save keeps them on the phone', (tester) async {
      await pump(tester, FieldAmcPhotosRoute(visit: _visit, origin: FormOrigin.overallSummary));

      await tester.tap(find.byKey(const ValueKey('amc-photos-save')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('amc-photo-required')), findsOneWidget);
      expect(saved, isEmpty);

      await tester.tap(find.bySemanticsLabel(ReportText.addPhoto.en));
      await tester.pumpAndSettle();
      expect(find.text(AmcText.photoCountOne.en), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('amc-photos-save')));
      await tester.pumpAndSettle();
      expect(saved, [
        ['/tmp/a.jpg']
      ]);
    });

    testWidgets("a rejected report starts from the server's photos", (tester) async {
      loadAmcPhotos = (_) async => const [AmcPhoto('5f8c0b5e-1d2a-4c3b-9a7e-123456789abc')];
      await pump(tester, FieldAmcPhotosRoute(visit: _visit, origin: FormOrigin.submitForApproval));
      expect(find.text(AmcText.photoCountOne.en), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('amc-photos-save')));
      await tester.pumpAndSettle();
      expect(saved.single, ['5f8c0b5e-1d2a-4c3b-9a7e-123456789abc']);
    });

    test("from the server: only verification photos (or untyped ones), never other documents", () {
      final visit = ScheduledVisit(
        id: 'v1',
        visitReport: ScheduledVisitReport(documents: [
          AmcDocument(documentType: 'AMC_VERIFICATION_PHOTO', fileStore: 'fs-photo'),
          AmcDocument(fileStore: 'fs-old'),
          AmcDocument(documentType: 'AMC_PHOTO_NE_PCU', fileStore: 'fs-reading'),
          AmcDocument(documentType: 'AMC_REPORT_PDF', fileStore: 'fs-pdf'),
        ]),
      );
      expect(amcServerPhotoIds(visit), ['fs-photo', 'fs-old']);
    });

    testWidgets('read-only for a sent report', (tester) async {
      await pump(tester, FieldAmcPhotosRoute(visit: _visit, origin: FormOrigin.submitted));
      expect(find.byKey(const ValueKey('amc-photos-save')), findsNothing);
      expect(tester.widget<FieldPhotoTiles>(find.byKey(const ValueKey('amc-photo-tiles'))).readOnly, isTrue);
    });
  });

  group('end user code', () {
    final visit = ScheduledVisit(
      id: 'v1',
      status: 'PENDING_OTP_APPROVAL',
      facilityName: 'Banavasi Centre',
      facility: AmcFacility(facility_poc_name: 'Lakshmi', facility_poc_phone: '9876543210'),
    );

    Future<void> enter(WidgetTester tester, String code) async {
      await tester.enterText(
          find.descendant(of: find.byKey(const ValueKey('amc-code-input')), matching: find.byType(EditableText)).first,
          code);
      await tester.pump();
    }

    Future<void> submit(WidgetTester tester) async {
      await tester.tap(find.byKey(const ValueKey('amc-code-submit')));
      await tester.pumpAndSettle();
    }

    testWidgets('says who has the code: their name and the last 4 digits only', (tester) async {
      await pump(tester, FieldAmcCodeRoute(visit: visit));
      final text = tester
          .widget<RichText>(
              find.descendant(of: find.byKey(const ValueKey('amc-code-receiver')), matching: find.byType(RichText)))
          .text
          .toPlainText();
      expect(text, contains('Lakshmi'));
      expect(text, contains('XXXXXX3210'));
      expect(text, isNot(contains('98765')));
    });

    testWidgets('Submit without 4 digits says the code is required; nothing is sent', (tester) async {
      await pump(tester, FieldAmcCodeRoute(visit: visit));
      await enter(tester, '12');
      await submit(tester);
      expect(find.text(AmcText.codeRequired.en), findsOneWidget);
      expect(remote.codes, isEmpty);
    });

    testWidgets('a right code: SUBMIT_OTP once, then Home → AMC list on Pending approval', (tester) async {
      await pump(tester, FieldAmcCodeRoute(visit: visit), below: [const FieldHomeRoute(), FieldAmcRoute()]);
      await enter(tester, '1234');
      await tester.tap(find.byKey(const ValueKey('amc-code-submit')));
      await tester.tap(find.byKey(const ValueKey('amc-code-submit')), warnIfMissed: false);
      await tester.pumpAndSettle();
      expect(remote.codes, ['v1:SUBMIT_OTP:1234']);
      expect(find.text(AmcText.codeForReview.en), findsOneWidget);
      expect(find.text('AMC list pending'), findsOneWidget);
      expect(find.byType(FieldAmcCodePage), findsNothing);
    });

    testWidgets('approved straight away: the list opens on Approved', (tester) async {
      remote.replyStatus = 'APPROVED';
      await pump(tester, FieldAmcCodeRoute(visit: visit), below: [const FieldHomeRoute(), FieldAmcRoute()]);
      await enter(tester, '1234');
      await submit(tester);
      expect(find.text(AmcText.codeApproved.en), findsOneWidget);
      expect(find.text('AMC list approved'), findsOneWidget);
    });

    testWidgets('a wrong code is shown under the boxes and the page stays', (tester) async {
      remote.submitError = _serverError('AMC_INVALID_SERVICE_CODE');
      await pump(tester, FieldAmcCodeRoute(visit: visit));
      await enter(tester, '1111');
      await submit(tester);
      expect(find.text(AmcText.codeInvalid.en), findsOneWidget);
      expect(find.byType(FieldAmcCodePage), findsOneWidget);

      // Typing again clears it.
      await enter(tester, '1112');
      expect(find.text(AmcText.codeInvalid.en), findsNothing);
    });

    testWidgets('Resend asks the server again and says so', (tester) async {
      await pump(tester, FieldAmcCodeRoute(visit: visit));
      await tester.tap(find.byKey(const ValueKey('amc-code-resend')));
      await tester.pumpAndSettle();
      expect(remote.resends, 1);
      expect(find.text(AmcText.codeResent.en), findsOneWidget);
    });

    testWidgets('opened after a send: Back goes to Home → AMC list on Pending code, not the sent report',
        (tester) async {
      await pump(tester, FieldAmcCodeRoute(visit: visit),
          below: [FieldAmcReportRoute(visit: _visit, origin: FormOrigin.overallSummary)]);
      await tester.tap(find.bySemanticsLabel(ShellText.back.en));
      await tester.pumpAndSettle();
      expect(find.text('AMC list pendingCode'), findsOneWidget);
      expect(find.byType(FieldAmcCodePage), findsNothing);
    });

    testWidgets('opened from the list: Back returns to it', (tester) async {
      await pump(tester, FieldAmcCodeRoute(visit: visit), below: [FieldAmcRoute(initialTab: 'pendingCode')]);
      await tester.tap(find.bySemanticsLabel(ShellText.back.en));
      await tester.pumpAndSettle();
      expect(find.text('AMC list pendingCode'), findsOneWidget);
    });
  });

  group('AMC form', () {
    final transformed = transformBomMdmsRecordToSchema(amcReportFormSchemaDoc('t'));
    late List<Map<String, dynamic>> saves;
    var start = <String, dynamic>{};

    /// An answer for every field, as a filled report would have.
    Map<String, dynamic> filled() {
      final schema = FormSchemaDef.fromTransformed(transformed);
      return {
        for (final f in schema.fields)
          f.key: switch (f.kind) {
            FormFieldKind.dropdown || FormFieldKind.multiSelect => f.options.isEmpty ? 'x' : f.options.first.code,
            FormFieldKind.date => '2026-12-01',
            FormFieldKind.time => '10:00',
            FormFieldKind.photo => 'fs-photo',
            FormFieldKind.phone => '9876543210',
            _ => '1',
          },
        amcBatteryTypeField: 'LEAD_ACID',
        amcSystemTypeField: 'DC',
      };
    }

    /// The readings card starts closed (only the first card is open).
    Future<void> openReadings(WidgetTester tester) async {
      final title = find.textContaining('CAPTURE_READINGS').first;
      await tester.ensureVisible(title);
      await tester.tap(title);
      await tester.pumpAndSettle();
    }

    setUp(() {
      saves = [];
      start = {amcBatteryTypeField: 'LEAD_ACID', amcSystemTypeField: 'DC'};
      loadAmcFormSchema = () async => transformed;
      loadAmcFormValues = (_, __, ___) async => start;
      saveAmcForm = (visit, raw, values) async => saves.add(values);
    });

    testWidgets("the site's battery and system type decide the conditional fields", (tester) async {
      await pump(tester, FieldAmcFormRoute(visit: _visit, origin: FormOrigin.overallSummary));
      await openReadings(tester);
      expect(find.byKey(const ValueKey('form-solarSpdPhoto')), findsOneWidget, reason: 'DC system');
      expect(find.byKey(const ValueKey('form-gridSpdPhoto')), findsNothing);
      expect(find.byKey(const ValueKey('form-batterySpecificGravity')), findsOneWidget, reason: 'lead acid');

      start = {amcBatteryTypeField: 'LITHIUM_ION', amcSystemTypeField: 'AC'};
      await pump(tester, FieldAmcFormRoute(visit: _visit, origin: FormOrigin.overallSummary));
      await openReadings(tester);
      expect(find.byKey(const ValueKey('form-gridSpdPhoto')), findsOneWidget);
      expect(find.byKey(const ValueKey('form-solarSpdPhoto')), findsNothing);
      expect(find.byKey(const ValueKey('form-batterySpecificGravity')), findsNothing);
    });

    testWidgets('readings take decimals; Save names what is missing and stores nothing', (tester) async {
      await pump(tester, FieldAmcFormRoute(visit: _visit, origin: FormOrigin.overallSummary));
      await openReadings(tester);
      final reading = find.descendant(of: find.byKey(const ValueKey('form-neVoltagePcuOutput')), matching: find.byType(EditableText));
      await tester.ensureVisible(reading);
      await tester.enterText(reading, '12.5v');
      await tester.pump();
      expect(find.text('12.5'), findsOneWidget);

      await tester.ensureVisible(find.byKey(const ValueKey('amc-form-save')));
      await tester.tap(find.byKey(const ValueKey('amc-form-save')));
      await tester.pumpAndSettle();
      expect(saves, isEmpty);
      expect(find.byType(FieldToast), findsOneWidget);
    });

    testWidgets('a filled form is saved as before and goes back', (tester) async {
      start = filled();
      await pump(tester, FieldAmcFormRoute(visit: _visit, origin: FormOrigin.overallSummary),
          below: [const FieldHomeRoute()]);
      await tester.ensureVisible(find.byKey(const ValueKey('amc-form-save')));
      await tester.tap(find.byKey(const ValueKey('amc-form-save')));
      await tester.pumpAndSettle();
      expect(saves, hasLength(1));
      expect(saves.single['neVoltagePcuOutput'], '1');
      expect(saves.single['solarSpdPhoto'], 'fs-photo');
      expect(find.text('home'), findsOneWidget);
    });

    testWidgets('a sent report is view only', (tester) async {
      start = filled();
      await pump(tester, FieldAmcFormRoute(visit: _visit, origin: FormOrigin.submitted),
          below: [const FieldHomeRoute()]);
      expect(find.text(ShellText.back.en), findsWidgets);
      expect(find.byWidgetPredicate((w) => w is FieldPressable && w.semanticLabel == ReportText.addPhoto.en && w.onTap != null),
          findsNothing);
      await tester.ensureVisible(find.byKey(const ValueKey('amc-form-save')));
      await tester.tap(find.byKey(const ValueKey('amc-form-save')));
      await tester.pumpAndSettle();
      expect(saves, isEmpty);
    });
  });
}
