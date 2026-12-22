import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:livelihood/blocs/asset_submission/asset_submission.dart';
import 'package:livelihood/features/i18n/machine_text.dart';
import 'package:livelihood/features/i18n/solar_text.dart';
import 'package:livelihood/features/report/machine_report_page.dart';
import 'package:livelihood/features/report/report_code_card.dart';
import 'package:livelihood/features/report/report_photo.dart';
import 'package:livelihood/features/report/send_result.dart';
import 'package:livelihood/model/activity_facility/activity_facility.dart';
import 'package:livelihood/model/activity_facility_workflow/activity_facility_workflow.dart';
import 'package:livelihood/model/mdms/common_masters.dart';
import 'package:livelihood/repositories/otp_repository.dart';
import 'package:livelihood/repositories/pending_submission_repository.dart';
import 'package:livelihood/router/app_router.dart';

const _wf = ActivityFacilityWorkflow(
  activityFacility: ActivityFacility(
    id: 'af-m',
    facilityId: 'c1',
    facility: Facility(facilityName: 'Banavasi Centre', boundaryCode: 'INDIA_KARNATAKA_UTTARAKANNADA_SIRSI'),
  ),
);

/// The machine form as MDMS sends it: a text, a number, yes/no and a photo.
MachineFormSchema schema() => MachineFormSchema.fromJson({
      'title': 'Machine report',
      'fields': [
        {'title': 'Serial number', 'fieldName': 'serialNumber', 'type': 'text', 'order': 1, 'required': true, 'active': true},
        {'title': 'Warranty (years)', 'fieldName': 'warrantyDuration', 'type': 'number', 'order': 2, 'required': true, 'active': true},
        {'title': 'End user trained', 'fieldName': 'trainedEndUser', 'type': 'boolean', 'order': 3, 'active': true, 'defaultValue': true},
        {
          'title': 'Photo with end user',
          'fieldName': 'MACHINE_END_USER_PHOTO',
          'type': 'image',
          'order': 4,
          'required': true,
          'requiredCount': 1,
          'active': true,
        },
      ],
    });

class FakeOtp extends OtpRepository {
  final calls = <String>[];

  @override
  Future<OtpResult> generate(String activityFacilityId) async {
    calls.add('generate');
    return const OtpResult(success: true);
  }

  @override
  Future<OtpResult> resend(String activityFacilityId) async => const OtpResult(success: true);

  @override
  Future<OtpResult> validate(String activityFacilityId, String otp) async {
    calls.add('validate:$otp');
    return const OtpResult(success: true);
  }
}

class _TestRouter extends RootStackRouter {
  @override
  Map<String, PageFactory> get pagesMap => {
        FieldMachineReportRoute.name: (data) {
          final args = data.argsAs<FieldMachineReportRouteArgs>();
          return AutoRoutePage(routeData: data, child: FieldMachineReportPage(workflow: args.workflow, readOnly: args.readOnly));
        },
        FieldInstallationsRoute.name: (data) =>
            AutoRoutePage(routeData: data, child: const Scaffold(body: Text('Installations'))),
        FieldSyncRoute.name: (data) => AutoRoutePage(routeData: data, child: const FieldSyncPage()),
      };

  @override
  List<AutoRoute> get routes => [
        AutoRoute(page: FieldInstallationsRoute.page, path: '/'),
        AutoRoute(page: FieldMachineReportRoute.page, path: '/machine'),
        AutoRoute(page: FieldSyncRoute.page, path: '/sync'),
      ];
}

void main() {
  late FakeOtp otp;
  Map<String, dynamic>? saved;

  setUp(() {
    otp = FakeOtp();
    reportOtpOverride = otp;
    saved = null;
    loadMachineFormSchema = () async => schema();
    readMachineDraft = (_) async => saved;
    pendingSubmissionRepository.clearForTests();
  });

  tearDown(() => reportOtpOverride = null);

  Future<void> pump(WidgetTester tester, {bool sync = false}) async {
    tester.view.physicalSize = const Size(1080, 3200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(BlocProvider(
      create: (_) => AssetSubmissionBloc(),
      child: MaterialApp.router(
        routerConfig: _TestRouter().config(
          deepLinkBuilder: (_) => DeepLink([
            FieldInstallationsRoute(),
            if (sync) const FieldSyncRoute() else FieldMachineReportRoute(workflow: _wf),
          ]),
        ),
      ),
    ));
    await tester.pumpAndSettle();
  }

  testWidgets('shows the MDMS fields; the code cannot be asked for until they are filled', (tester) async {
    await pump(tester);
    expect(find.text('Machine report'), findsOneWidget);
    expect(find.text('Banavasi Centre'), findsOneWidget);
    for (final k in ['serialNumber', 'warrantyDuration', 'trainedEndUser', 'MACHINE_END_USER_PHOTO']) {
      expect(find.byKey(ValueKey('machine-$k')), findsOneWidget, reason: k);
    }

    await tester.tap(find.byKey(const ValueKey('machine-code-request')));
    await tester.pumpAndSettle();
    expect(otp.calls, isEmpty);
    expect(find.text(SolarText.fixFields.en), findsOneWidget);
    expect(find.text(SolarText.required.en), findsNWidgets(3), reason: 'serial, warranty and the photo are marked');
  });

  testWidgets('a report saved on this phone comes back; the code request and check then send it', (tester) async {
    saved = {
      'serialNumber': 'RM-200-11427',
      'warrantyDuration': '2',
      'trainedEndUser': false,
      'media': {
        'MACHINE_END_USER_PHOTO': [
          {'name': 'p.jpg', 'path': 'fs-1', 'remoteId': 'fs-1', 'kind': 'image'},
        ],
      },
    };
    await pump(tester);
    expect(find.text('RM-200-11427'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('machine-code-request')));
    await tester.pumpAndSettle();
    expect(otp.calls, ['generate']);
    expect((await pendingSubmissionRepository.read('af-m'))?.state, PendingSubmissionState.pendingOtpApproval);

    await tester.enterText(find.byKey(const ValueKey('machine-code-field')), '4821');
    await tester.tap(find.byKey(const ValueKey('machine-code-verify')));
    await tester.pumpAndSettle();
    expect(otp.calls.last, 'validate:4821');
    expect((await pendingSubmissionRepository.read('af-m'))?.otpVerified, isTrue,
        reason: 'the checked code is kept before sending, as in the old form');
    await tester.pump(const Duration(seconds: 10));
  });

  testWidgets('Submit before the code is checked says so', (tester) async {
    saved = {
      'serialNumber': 'S1',
      'warrantyDuration': '1',
      'media': {
        'MACHINE_END_USER_PHOTO': [
          {'name': 'p.jpg', 'path': 'fs-1', 'remoteId': 'fs-1', 'kind': 'image'},
        ],
      },
    };
    await pump(tester);
    await tester.tap(find.byKey(const ValueKey('machine-submit')));
    await tester.pumpAndSettle();
    expect(find.text(SolarText.verifyFirst.en), findsOneWidget);
  });

  testWidgets('adding a photo asks the photo picker once', (tester) async {
    var asked = 0;
    pickReportPhotos = (context, {required title, multiple = false}) async {
      asked++;
      return const [];
    };
    await pump(tester);
    await tester.tap(find.byWidgetPredicate((w) => w is FieldPressable && w.semanticLabel == 'Add photo'));
    await tester.pumpAndSettle();
    expect(asked, 1);
  });

  testWidgets('without the MDMS form it says so and can try again', (tester) async {
    loadMachineFormSchema = () async => null;
    await pump(tester);
    expect(find.text(MachineText.unavailable.en), findsOneWidget);
    loadMachineFormSchema = () async => schema();
    await tester.tap(find.byKey(const ValueKey('machine-retry')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('machine-serialNumber')), findsOneWidget);
  });

  testWidgets('Sync with nothing waiting goes back to the list instead of staying open', (tester) async {
    await pump(tester, sync: true);
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(find.byType(FieldSyncPage), findsNothing);
    expect(find.text('Installations'), findsOneWidget);
  });

  testWidgets('a rejected report shows the reasons, brings back what was sent and is sent again with Resubmit',
      (tester) async {
    const rejected = ActivityFacilityWorkflow(
      activityFacility: ActivityFacility(id: 'af-r', facilityId: 'c1', status: 'REJECTED_BY_QC_SPOC'),
      transactions: [
        WorkflowTransaction(comments: [
          WorkflowComment(commentMessage: '{"reason":"Serial number is wrong","comment":"Check the plate"}'),
        ]),
      ],
    );
    searchMachineAsset = (_) async => [
          {
            'assetId': 'A-1',
            'serialNumber': 'OLD-SERIAL',
            'warrantyDurationYears': 2,
            'documents': [
              {'documentType': 'MACHINE_END_USER_PHOTO', 'fileStoreId': 'fs-9', 'id': 'doc-9'},
            ],
          },
        ];
    tester.view.physicalSize = const Size(1080, 3200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(BlocProvider(
      create: (_) => AssetSubmissionBloc(),
      child: MaterialApp.router(
        routerConfig: _TestRouter().config(
          deepLinkBuilder: (_) => DeepLink([FieldInstallationsRoute(), FieldMachineReportRoute(workflow: rejected)]),
        ),
      ),
    ));
    await tester.pumpAndSettle();
    expect(find.text('Serial number is wrong'), findsOneWidget);
    expect(find.textContaining('Check the plate', findRichText: true), findsOneWidget);
    expect(find.text('OLD-SERIAL'), findsOneWidget);
    expect(find.text(SolarText.resubmit.en), findsOneWidget);
    expect(find.text(SolarText.submit.en), findsNothing);
  });

  testWidgets('a sent report is shown from the server, nothing can be changed and there is no code or send',
      (tester) async {
    saved = {'serialNumber': 'PHONE-COPY'};
    searchMachineAsset = (_) async => [
          {'assetId': 'A-1', 'serialNumber': 'SENT-SERIAL', 'warrantyDurationYears': 3},
        ];
    tester.view.physicalSize = const Size(1080, 3200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(BlocProvider(
      create: (_) => AssetSubmissionBloc(),
      child: MaterialApp.router(
        routerConfig: _TestRouter().config(
          deepLinkBuilder: (_) =>
              DeepLink([FieldInstallationsRoute(), FieldMachineReportRoute(workflow: _wf, readOnly: true)]),
        ),
      ),
    ));
    await tester.pumpAndSettle();
    expect(find.text('SENT-SERIAL'), findsOneWidget);
    expect(find.text('PHONE-COPY'), findsNothing);
    expect(find.byKey(const ValueKey('machine-code-card')), findsNothing);
    expect(find.byKey(const ValueKey('machine-submit')), findsNothing);
    await tester.tap(find.byKey(const ValueKey('machine-back')));
    await tester.pumpAndSettle();
    expect(find.text('Installations'), findsOneWidget);
  });
}
