import 'package:field_ui/field_ui.dart';
import 'package:livelihood/features/i18n/report_text.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:livelihood/blocs/asset_submission/asset_submission.dart';
import 'package:livelihood/blocs/installation_images/installation_images.dart';
import 'package:livelihood/model/mdms/common_masters.dart';
import 'package:livelihood/repositories/installation_images_repository.dart';
import 'package:livelihood/features/i18n/amc_text.dart';
import 'package:livelihood/features/i18n/solar_text.dart';
import 'package:livelihood/features/report/solar_report_data.dart';
import 'package:livelihood/features/report/solar_report_hub_page.dart';
import 'package:livelihood/features/report/solar_form_page.dart';
import 'package:livelihood/features/report/send_result.dart';
import 'package:livelihood/features/report/solar_photos_page.dart';
import 'package:livelihood/features/report/solar_send_page.dart';
import 'package:livelihood/features/report/report_code_card.dart';
import 'package:livelihood/features/report/solar_unit_page.dart';
import 'package:livelihood/model/activity_facility/activity_facility.dart';
import 'package:livelihood/model/activity_facility_workflow/activity_facility_workflow.dart';
import 'package:livelihood/model/solar_installation_draft.dart';
import 'package:livelihood/repositories/otp_repository.dart';
import 'package:livelihood/repositories/pending_submission_repository.dart';
import 'package:livelihood/router/app_router.dart';
import 'package:livelihood/utils/operation_progress.dart';

SolarInstallationDraft newDraft() => SolarInstallationDraft(
      workflow: const ActivityFacilityWorkflow(
        activityFacility: ActivityFacility(
          id: 'af-1',
          facilityId: 'c1',
          facility: Facility(facilityName: 'Banavasi Centre', boundaryCode: 'INDIA_KARNATAKA_UTTARAKANNADA_SIRSI'),
        ),
      ),
      mode: SolarWorkflowMode.newReport,
    );

const _remote = SolarFileRef(name: 'p.jpg', path: 'p.jpg', kind: SolarFileKind.image, remoteId: 'fs-1');

/// Every battery field the old pages asked for, as the server's files.
void fillBatteries(SolarInstallationDraft d) {
  const type = SolarAssetType.battery;
  d.warrantyOptions[type] = ['P5Y'];
  d.setCount(type, 1);
  d.reconcileEntries(type);
  final a = d.assets[type]!
    ..warrantyDuration = 'P5Y'
    ..selectedBrandCode = 'Exide'
    ..totalCapacity = '150 Ah';
  a.typeOptions.add('Tubular');
  a.images.add(_remote);
  a.assets.first
    ..itemCode = 'BAT'
    ..serialNumber = 'S1'
    ..capacity = '150 Ah'
    ..batteryType = 'Tubular'
    ..supportingPhoto = _remote;
}

/// A System Parameters form as MDMS sends it: a dropdown, a quantity, a
/// hidden field, the recording time and a unit field.
Map<String, dynamic> systemForm() => {
      'data': {
        'name': 'AssetForm.DC_BOM_system',
        'pages': [
          {
            'page': 'System_Parameters',
            'label': 'System Parameters',
            'order': 1,
            'properties': [
              {
                'fieldName': 'inverter_mode',
                'label': 'Inverter mode',
                'type': 'string',
                'format': 'dropdown',
                'order': 1,
                'enums': [
                  {'code': 'ECO', 'name': 'Eco'},
                  {'code': 'UPS', 'name': 'UPS'},
                ],
              },
              {'fieldName': 'lights_qty', 'label': 'Quantity (Nos)', 'type': 'integer', 'format': 'text', 'order': 2},
              {'fieldName': 'secret', 'label': 'Hidden', 'type': 'string', 'format': 'text', 'hidden': true, 'order': 3},
              {'fieldName': 'system_time_of_recording', 'label': 'Time of recording', 'type': 'string', 'format': 'text', 'order': 4},
            ],
          },
        ],
      },
    };

const _photoRules = [
  InstallationImageRequirement(code: 'FRONT', description: 'Front of the centre', requiredCount: 1),
  InstallationImageRequirement(code: 'PANELS', description: 'Panels on the roof', requiredCount: 2),
];

class FakeImagesRepo extends InstallationImagesRepository {
  @override
  Future<List<InstallationImageRequirement>> fetch({
    required String systemCode,
    String? solutionCode,
    bool forceRefresh = false,
  }) async =>
      _photoRules;
}

class FakeOtp extends OtpRepository {
  final calls = <String>[];
  bool valid = true;

  @override
  Future<OtpResult> generate(String activityFacilityId) async {
    calls.add('generate');
    return const OtpResult(success: true);
  }

  @override
  Future<OtpResult> resend(String activityFacilityId) async {
    calls.add('resend');
    return const OtpResult(success: true);
  }

  @override
  Future<OtpResult> validate(String activityFacilityId, String otp) async {
    calls.add('validate:$otp');
    return OtpResult(success: valid, message: valid ? null : 'Incorrect OTP, please try again');
  }
}

abstract final class _TestRouterHolder {
  static _TestRouter? router;
}

class _TestRouter extends RootStackRouter {
  _TestRouter(this.draft) {
    _TestRouterHolder.router = this;
  }

  final SolarInstallationDraft draft;

  @override
  Map<String, PageFactory> get pagesMap => {
        FieldSolarReportRoute.name: (data) =>
            AutoRoutePage(routeData: data, child: FieldSolarReportPage(draft: draft)),
        FieldSolarSendRoute.name: (data) => AutoRoutePage(routeData: data, child: FieldSolarSendPage(draft: draft)),
        FieldSolarUnitRoute.name: (data) {
          final args = data.argsAs<FieldSolarUnitRouteArgs>();
          return AutoRoutePage(routeData: data, child: FieldSolarUnitPage(draft: args.draft, type: args.type));
        },
        FieldSolarFormRoute.name: (data) {
          final args = data.argsAs<FieldSolarFormRouteArgs>();
          return AutoRoutePage(
              routeData: data, child: FieldSolarFormPage(draft: args.draft, schemaName: args.schemaName));
        },
        FieldReportSentRoute.name: (data) => AutoRoutePage(routeData: data, child: const FieldReportSentPage()),
        FieldHomeRoute.name: (data) => AutoRoutePage(routeData: data, child: const Scaffold(body: Text('Home'))),
        FieldInstallationsRoute.name: (data) => AutoRoutePage(
            routeData: data,
            child: Scaffold(body: Text('Installations ${data.queryParams.optString('tab')}'))),
        FieldSolarPhotosRoute.name: (data) =>
            AutoRoutePage(routeData: data, child: FieldSolarPhotosPage(draft: data.argsAs<FieldSolarPhotosRouteArgs>().draft)),
      };

  @override
  List<AutoRoute> get routes => [
        AutoRoute(page: FieldSolarReportRoute.page, path: '/'),
        AutoRoute(page: FieldSolarSendRoute.page, path: '/send'),
        AutoRoute(page: FieldSolarUnitRoute.page, path: '/unit'),
        AutoRoute(page: FieldSolarPhotosRoute.page, path: '/photos'),
        AutoRoute(page: FieldReportSentRoute.page, path: '/sent'),
        AutoRoute(page: FieldHomeRoute.page, path: '/home'),
        AutoRoute(page: FieldInstallationsRoute.page, path: '/installations'),
        AutoRoute(page: FieldSolarFormRoute.page, path: '/form'),
      ];
}

void main() {
  late SolarInstallationDraft draft;
  late FakeOtp otp;

  setUp(() {
    draft = newDraft();
    otp = FakeOtp();
    reportOtpOverride = otp;
    hydrateSolarReport = (_) async {};
    loadBomFormSchema = (_) async => systemForm();
    submitSolarSection = (d, section) async => d.submittedSections.add(section);
    installationImagesBlocFactory = (initial) => InstallationImagesBloc(repository: FakeImagesRepo(), initialItems: initial);
    pendingSubmissionRepository.clearForTests();
  });

  tearDown(() => reportOtpOverride = null);

  Future<void> pump(WidgetTester tester, {bool send = false}) async {
    tester.view.physicalSize = const Size(1080, 3000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(BlocProvider(
      create: (_) => AssetSubmissionBloc(),
      child: MaterialApp.router(
        routerConfig: _TestRouter(draft).config(
          deepLinkBuilder: (_) => DeepLink([
            FieldSolarReportRoute(draft: draft),
            if (send) FieldSolarSendRoute(draft: draft),
          ]),
        ),
      ),
    ));
    await tester.pumpAndSettle();
  }

  group('report hub', () {
    testWidgets('steps in the old summary order; Invoice and Send stays locked and says what is open',
        (tester) async {
      await pump(tester);
      final titles = [
        SolarText.batteries.en,
        SolarText.inverters.en,
        SolarText.panels.en,
        SolarText.photos.en,
        SolarText.send.en,
      ];
      final tops = [for (final t in titles) tester.getTopLeft(find.text(t)).dy];
      expect(tops, [...tops]..sort());
      expect(find.text('Banavasi Centre'), findsOneWidget);

      await tester.tap(find.text(SolarText.send.en));
      await tester.pumpAndSettle();
      expect(find.text(SolarText.finishFirst.en), findsOneWidget);
      expect(find.textContaining(SolarText.batteries.en), findsWidgets);
      expect(find.byType(FieldSolarSendPage), findsNothing);
    });

    testWidgets('a unit step opens its page; Save without the details marks them and stays', (tester) async {
      await pump(tester);
      await tester.tap(find.text(SolarText.batteries.en));
      await tester.pumpAndSettle();
      expect(find.byType(FieldSolarUnitPage), findsOneWidget);
      expect(draft.countFor(SolarAssetType.battery), 1, reason: 'one unit to start with');
      expect(find.byKey(const ValueKey('solar-unit-0')), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('solar-unit-save')));
      await tester.pumpAndSettle();
      expect(find.text(SolarText.fixFields.en), findsOneWidget);
      expect(find.text(SolarText.required.en), findsWidgets);
      expect(find.byType(FieldSolarUnitPage), findsOneWidget);
    });

    testWidgets('more units add unit cards; a scanned serial fills the unit', (tester) async {
      scanUnitSerial = (_) async => 'BAT-0042';
      await pump(tester);
      await tester.tap(find.text(SolarText.batteries.en));
      await tester.pumpAndSettle();
      await tester.tap(find.bySemanticsLabel('More').first);
      await tester.pumpAndSettle();
      expect(draft.countFor(SolarAssetType.battery), 2);
      expect(find.byKey(const ValueKey('solar-unit-1')), findsOneWidget);

      await tester.tap(find.descendant(
          of: find.byKey(const ValueKey('solar-unit-1')), matching: find.bySemanticsLabel(SolarText.scan.en)));
      await tester.pumpAndSettle();
      expect(draft.assets[SolarAssetType.battery]!.assets[1].serialNumber, 'BAT-0042');
      expect(find.text('BAT-0042'), findsOneWidget);
    });

    testWidgets('a complete unit type saves and goes back to the hub as Done', (tester) async {
      fillBatteries(draft);
      await pump(tester);
      await tester.tap(find.text(SolarText.batteries.en));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('solar-unit-save')));
      await tester.pumpAndSettle();
      expect(find.byType(FieldSolarReportPage), findsOneWidget);
      expect(find.byType(FieldSolarUnitPage), findsNothing);
      expect(draft.completeFor(SolarAssetType.battery), isTrue);
    });

    testWidgets('a double tap opens a step once', (tester) async {
      await pump(tester);
      await tester.tap(find.text(SolarText.photos.en));
      await tester.tap(find.text(SolarText.photos.en), warnIfMissed: false);
      await tester.pumpAndSettle();
      expect(find.byType(FieldSolarPhotosPage, skipOffstage: false), findsOneWidget);
    });

    test('backToSolarHub is false without the hub (old summary still used)', () {
      final router = _TestRouter(newDraft());
      expect(backToSolarHub(router), isFalse);
    });
  });

  group('BOM form', () {
    Future<void> openForm(WidgetTester tester) async {
      draft.bomFormNames.add('AssetForm.DC_BOM_system');
      await pump(tester);
      await tester.tap(find.text(SolarText.systemParameters.en).first);
      await tester.pumpAndSettle();
    }

    testWidgets('shows the form from the BOM answers; hidden fields are kept, not drawn', (tester) async {
      draft.mergedBom['lights_qty'] = 4;
      draft.mergedBom['secret'] = 'kept';
      await openForm(tester);
      expect(find.byType(FieldSolarFormPage), findsOneWidget);
      expect(find.text('Inverter mode'), findsOneWidget);
      expect(find.text('Hidden'), findsNothing);
      expect(find.text('4'), findsOneWidget);
    });

    testWidgets('a stale dropdown answer blocks Save until changed; Save stores answers and marks the section',
        (tester) async {
      draft.mergedBom['inverter_mode'] = 'OLD';
      draft.mergedBom['secret'] = 'kept';
      await openForm(tester);
      expect(find.text(SolarText.selectAvailable.en), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('solar-form-save')));
      await tester.pumpAndSettle();
      expect(find.text(SolarText.fixFields.en), findsOneWidget);
      expect(draft.isSectionSubmitted('assetform.dc_bom_system'), isFalse);

      await tester.tap(find.byKey(const ValueKey('form-inverter_mode')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('UPS').last);
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const ValueKey('form-lights_qty')), '6');
      await tester.tap(find.byKey(const ValueKey('solar-form-save')));
      await tester.pumpAndSettle();

      expect(find.byType(FieldSolarReportPage), findsOneWidget);
      final answers = draft.dynamicFormAnswers['AssetForm.DC_BOM_system']!;
      expect(answers['inverter_mode'], 'UPS');
      expect(answers['lights_qty'], 6, reason: 'integer fields stay numbers, as before');
      expect(answers['secret'], 'kept');
      expect(draft.mergedBom['lights_qty'], 6);
      expect(draft.isSectionSubmitted('assetform.dc_bom_system'), isTrue);
    });

    testWidgets('Back keeps what was typed', (tester) async {
      await openForm(tester);
      await tester.enterText(find.byKey(const ValueKey('form-lights_qty')), '3');
      await tester.tap(find.bySemanticsLabel('Back').first);
      await tester.pumpAndSettle();
      expect(find.byType(FieldSolarReportPage), findsOneWidget);
      expect(draft.dynamicFormAnswers['AssetForm.DC_BOM_system']?['lights_qty'], 3);
      expect(draft.isSectionSubmitted('assetform.dc_bom_system'), isFalse);
    });
  });

  group('installation images', () {
    testWidgets("lists MDMS's photos; Save says what is missing, then marks the section", (tester) async {
      await pump(tester);
      await tester.tap(find.text(SolarText.photos.en));
      await tester.pumpAndSettle();
      expect(find.text('1. Front of the centre'), findsOneWidget);
      expect(find.text('2. Panels on the roof'), findsOneWidget);
      expect(draft.installationRequirements.length, 2, reason: 'kept on the draft for the hub');

      await tester.tap(find.byKey(const ValueKey('solar-photos-save')));
      await tester.pumpAndSettle();
      expect(find.text(SolarText.fixFields.en), findsOneWidget);
      expect(find.textContaining('Front of the centre, Panels on the roof'), findsOneWidget);

      final photo = _remote.copyWith(documentUid: 'u');
      draft.installationMedia['FRONT'] = [photo];
      draft.installationMedia['PANELS'] = [photo, photo];
      await tester.tap(find.byKey(const ValueKey('solar-photos-save')));
      await tester.pumpAndSettle();
      expect(find.byType(FieldSolarReportPage), findsOneWidget);
      expect(draft.isSectionSubmitted(SolarInstallationDraft.installationImagesSection), isTrue);
    });
  });

  group('invoice and send', () {
    testWidgets('code: request, then verify on tap; empty and wrong codes say so', (tester) async {
      await pump(tester, send: true);
      expect(find.byKey(const ValueKey('solar-code-field')), findsNothing);

      await tester.tap(find.byKey(const ValueKey('solar-code-request')));
      await tester.pumpAndSettle();
      expect(otp.calls, ['generate']);
      final record = await pendingSubmissionRepository.read('af-1');
      expect(record?.state, PendingSubmissionState.pendingOtpApproval, reason: 'waits under Pending approval');

      await tester.tap(find.byKey(const ValueKey('solar-code-verify')));
      await tester.pumpAndSettle();
      expect(find.text(SolarText.codeRequired.en), findsOneWidget);
      expect(otp.calls, ['generate']);

      otp.valid = false;
      await tester.enterText(find.byKey(const ValueKey('solar-code-field')), '1234');
      await tester.tap(find.byKey(const ValueKey('solar-code-verify')));
      await tester.pumpAndSettle();
      expect(find.text('Incorrect OTP, please try again'), findsOneWidget);

      otp.valid = true;
      await tester.tap(find.byKey(const ValueKey('solar-code-verify')));
      await tester.pumpAndSettle();
      expect(otp.calls.last, 'validate:1234');
      expect(find.byKey(const ValueKey('solar-code-field')), findsNothing);
      expect(find.text(SolarText.codeVerified.en), findsWidgets);
    });

    testWidgets('Submit before the code is verified says so', (tester) async {
      await pump(tester, send: true);
      await tester.tap(find.byKey(const ValueKey('solar-send-submit')));
      await tester.pumpAndSettle();
      expect(find.text(SolarText.verifyFirst.en), findsOneWidget);
    });

    testWidgets('a code asked for earlier on this phone is remembered', (tester) async {
      await pendingSubmissionRepository.markOtpRequested(draft.workflow);
      await pump(tester, send: true);
      expect(find.byKey(const ValueKey('solar-code-field')), findsOneWidget);
      expect(find.byKey(const ValueKey('solar-code-request')), findsNothing);
    });
  });

  group('sending and result', () {
    OperationProgressModel job(String status, String stage, {String? error}) => OperationProgressModel(
          activityFacilityId: 'af-1',
          operationType: OperationTypes.submit,
          status: status,
          stageKey: stage,
          stageLabel: stage,
          completedSteps: 3,
          totalSteps: 9,
          progressPercent: 33,
          retryCount: 0,
          errorMessage: error,
        );

    Future<void> showView(WidgetTester tester, OperationProgressModel p, {VoidCallback? retry}) =>
        tester.pumpWidget(MaterialApp(
          home: Scaffold(
            body: Stack(children: [
              const Text('the report'),
              FieldSendingView(progress: p, onRetry: retry ?? () {}, onClose: () {}),
            ]),
          ),
        ));

    testWidgets('sending shows the percentage and the stage', (tester) async {
      await showView(tester, job(OperationStatuses.running, 'submitting_bom'));
      expect(find.text('33%'), findsOneWidget);
      expect(find.text(SolarText.sending.en), findsOneWidget);
      expect(find.text('Submitting bill of materials'), findsOneWidget);
    });

    testWidgets('a failure says which part failed and why; Retry sends again', (tester) async {
      var retried = 0;
      await showView(tester, job(OperationStatuses.failed, 'uploading_media', error: 'File too large'),
          retry: () => retried++);
      expect(find.text(SolarText.sendFailed.en), findsOneWidget);
      expect(find.text('Unable to upload the required files.'), findsOneWidget);
      expect(find.textContaining('File too large'), findsOneWidget);
      await tester.ensureVisible(find.byKey(const ValueKey('send-failed-retry')));
      await tester.tap(find.byKey(const ValueKey('send-failed-retry')));
      await tester.pump();
      expect(retried, 1);
    });

    testWidgets('after sending, Back to New Reports opens the new list (never the old pages)', (tester) async {
      await pump(tester);
      _TestRouterHolder.router!.push(const FieldReportSentRoute());
      await tester.pumpAndSettle();
      expect(find.text(SolarText.sentTitle.en), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('report-sent-reports')));
      await tester.pumpAndSettle();
      expect(find.text('Installations assigned'), findsOneWidget);
      expect(find.byType(FieldSolarReportPage, skipOffstage: false), findsNothing);
    });

    testWidgets('Save Draft keeps the report under Pending approval and goes back to the hub', (tester) async {
      await pump(tester, send: true);
      await tester.tap(find.byKey(const ValueKey('solar-send-save-draft')));
      await tester.pumpAndSettle();
      expect(find.byType(FieldSolarReportPage), findsOneWidget);
      expect(find.text(SolarText.draftSaved.en), findsOneWidget);
      final record = await pendingSubmissionRepository.read('af-1');
      expect(record?.state, PendingSubmissionState.pendingOtpApproval);
    });
  });

  group('rejected report', () {
    WorkflowComment reason(String text, String? assetType) =>
        WorkflowComment(commentMessage: '{"reason":"$text"}', assetType: assetType);

    testWidgets('reasons go to their step, the rest to the top', (tester) async {
      draft = SolarInstallationDraft(workflow: newDraft().workflow, mode: SolarWorkflowMode.resubmission);
      draft.rejectionComments.addAll([
        reason('Battery serial unreadable', 'BATTERY'),
        reason('Front photo is blurred', 'INSTALLATION_IMAGE_FRONT'),
        reason('Invoice number missing', null),
      ]);
      await pump(tester);
      expect(find.text(AmcText.rejectedTitle.en), findsOneWidget);
      expect(find.text('Invoice number missing'), findsOneWidget, reason: 'not tied to a step: at the top');
      expect(find.text('Battery serial unreadable'), findsOneWidget, reason: 'on the Batteries step');
      expect(find.text('Front photo is blurred'), findsOneWidget, reason: 'on the Photos step, not at the top');

      await tester.tap(find.text(SolarText.batteries.en));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('solar-unit-reasons')), findsOneWidget);
    });

    testWidgets('Invoice and Send of a rejected report says Resubmit', (tester) async {
      draft = SolarInstallationDraft(workflow: newDraft().workflow, mode: SolarWorkflowMode.resubmission);
      await pump(tester, send: true);
      expect(find.text(SolarText.resubmit.en), findsOneWidget);
    });
  });

  group('sent report (view only)', () {
    testWidgets('every step is View, there is no send step, and a unit page only goes Back', (tester) async {
      draft = SolarInstallationDraft(workflow: newDraft().workflow, mode: SolarWorkflowMode.approved);
      fillBatteries(draft);
      await pump(tester);
      expect(find.text(SolarText.send.en), findsNothing);
      expect(find.text(SolarText.saved.en), findsNothing);
      expect(find.text(ReportText.view.en), findsWidgets);

      await tester.tap(find.text(SolarText.batteries.en));
      await tester.pumpAndSettle();
      expect(find.text('S1'), findsOneWidget, reason: 'the sent serial is shown');
      expect(find.byWidgetPredicate((w) => w is FieldPressable && w.semanticLabel == SolarText.scan.en), findsNothing);
      expect(find.text(SolarText.save.en), findsNothing);
      await tester.tap(find.byKey(const ValueKey('solar-unit-save')));
      await tester.pumpAndSettle();
      expect(find.byType(FieldSolarUnitPage), findsNothing);
      expect(draft.countFor(SolarAssetType.battery), 1, reason: 'nothing changed');
    });
  });
}
