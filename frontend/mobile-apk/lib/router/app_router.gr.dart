// GENERATED CODE - DO NOT MODIFY BY HAND

// **************************************************************************
// AutoRouterGenerator
// **************************************************************************

// ignore_for_file: type=lint
// coverage:ignore-file

part of 'app_router.dart';

abstract class _$AppRouter extends RootStackRouter {
  // ignore: unused_element
  _$AppRouter({super.navigatorKey});

  @override
  final Map<String, PageFactory> pagesMap = {
    AddNewAssetRoute.name: (routeData) {
      final args = routeData.argsAs<AddNewAssetRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AddNewAssetPage(
          key: args.key,
          draft: args.draft,
          assetType: args.assetType,
          pickMedia: args.pickMedia,
          scanSerial: args.scanSerial,
        ),
      );
    },
    AmcDraftRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcDraftPage(),
      );
    },
    AmcDynamicFormRoute.name: (routeData) {
      final args = routeData.argsAs<AmcDynamicFormRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AmcDynamicFormPage(
          key: args.key,
          pageName: args.pageName,
          schemaName: args.schemaName,
          uniqueIdentifier: args.uniqueIdentifier,
          scheduledVisit: args.scheduledVisit,
          origin: args.origin,
          returnToHub: args.returnToHub,
        ),
      );
    },
    AmcHomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcHomePage(),
      );
    },
    AmcInboxRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcInboxPage(),
      );
    },
    AmcMediaUploadRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcMediaUploadPage(),
      );
    },
    AmcOtpRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcOtpPage(),
      );
    },
    AmcReportHomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcReportHomePage(),
      );
    },
    AmcSelectFacilityRoute.name: (routeData) {
      final args = routeData.argsAs<AmcSelectFacilityRouteArgs>(
          orElse: () => const AmcSelectFacilityRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AmcSelectFacilityPage(
          key: args.key,
          bookmarksOnly: args.bookmarksOnly,
        ),
      );
    },
    AmcSystemStatusRoute.name: (routeData) {
      final args = routeData.argsAs<AmcSystemStatusRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AmcSystemStatusPage(
          key: args.key,
          scheduledVisit: args.scheduledVisit,
          origin: args.origin,
        ),
      );
    },
    AmcViewScheduleRoute.name: (routeData) {
      final args = routeData.argsAs<AmcViewScheduleRouteArgs>(
          orElse: () => const AmcViewScheduleRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AmcViewSchedulePage(
          key: args.key,
          repository: args.repository,
        ),
      );
    },
    AndroidCameraCaptureRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AndroidCameraCapturePage(),
      );
    },
    ApprovedReportsRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const ApprovedReportsPage(),
      );
    },
    AssetCountRoute.name: (routeData) {
      final args = routeData.argsAs<AssetCountRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AssetCountPage(
          key: args.key,
          draft: args.draft,
          pickMedia: args.pickMedia,
          scanSerial: args.scanSerial,
        ),
      );
    },
    AssetSummaryRoute.name: (routeData) {
      final args = routeData.argsAs<AssetSummaryRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AssetSummaryPage(
          key: args.key,
          draft: args.draft,
          assetType: args.assetType,
          pickMedia: args.pickMedia,
          readOnly: args.readOnly,
        ),
      );
    },
    AssetTypeDetailRoute.name: (routeData) {
      final args = routeData.argsAs<AssetTypeDetailRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AssetTypeDetailPage(
          key: args.key,
          draft: args.draft,
          assetType: args.assetType,
          pickMedia: args.pickMedia,
          scanSerial: args.scanSerial,
        ),
      );
    },
    AuthenticatedRouteWrapper.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AuthenticatedScreenWrapper(),
      );
    },
    DataSaveSuccessRoute.name: (routeData) {
      final args = routeData.argsAs<DataSaveSuccessRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: DataSaveSuccessPage(
          key: args.key,
          draft: args.draft,
          pickMedia: args.pickMedia,
        ),
      );
    },
    DigitScannerRoute.name: (routeData) {
      final args = routeData.argsAs<DigitScannerRouteArgs>(
          orElse: () => const DigitScannerRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: DigitScannerPage(
          key: args.key,
          quantity: args.quantity,
          isGS1code: args.isGS1code,
          singleValue: args.singleValue,
          galleryPicker: args.galleryPicker,
        ),
      );
    },
    DynamicBomFormRoute.name: (routeData) {
      final args = routeData.argsAs<DynamicBomFormRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: DynamicBomFormPage(
          key: args.key,
          draft: args.draft,
          schemaName: args.schemaName,
          pageName: args.pageName,
          readOnly: args.readOnly,
        ),
      );
    },
    FieldAmcCodeRoute.name: (routeData) {
      final args = routeData.argsAs<FieldAmcCodeRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldAmcCodePage(
          key: args.key,
          visit: args.visit,
        ),
      );
    },
    FieldAmcFormRoute.name: (routeData) {
      final args = routeData.argsAs<FieldAmcFormRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldAmcFormPage(
          key: args.key,
          visit: args.visit,
          origin: args.origin,
        ),
      );
    },
    FieldAmcRoute.name: (routeData) {
      final queryParams = routeData.queryParams;
      final args = routeData.argsAs<FieldAmcRouteArgs>(
          orElse: () => FieldAmcRouteArgs(
                initialTab: queryParams.optString('tab'),
                delayed: queryParams.getBool(
                  'delayed',
                  false,
                ),
              ));
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldAmcPage(
          key: args.key,
          initialTab: args.initialTab,
          delayed: args.delayed,
        ),
      );
    },
    FieldAmcPhotosRoute.name: (routeData) {
      final args = routeData.argsAs<FieldAmcPhotosRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldAmcPhotosPage(
          key: args.key,
          visit: args.visit,
          origin: args.origin,
        ),
      );
    },
    FieldAmcReportRoute.name: (routeData) {
      final args = routeData.argsAs<FieldAmcReportRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldAmcReportPage(
          key: args.key,
          visit: args.visit,
          origin: args.origin,
        ),
      );
    },
    FieldAmcScheduleRoute.name: (routeData) {
      final args = routeData.argsAs<FieldAmcScheduleRouteArgs>(
          orElse: () => const FieldAmcScheduleRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldAmcSchedulePage(
          key: args.key,
          repository: args.repository,
        ),
      );
    },
    FieldAmcStatusRoute.name: (routeData) {
      final args = routeData.argsAs<FieldAmcStatusRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldAmcStatusPage(
          key: args.key,
          visit: args.visit,
          origin: args.origin,
          repository: args.repository,
        ),
      );
    },
    FieldHelpRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const FieldHelpPage(),
      );
    },
    FieldHomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const FieldHomePage(),
      );
    },
    FieldInstallationsRoute.name: (routeData) {
      final queryParams = routeData.queryParams;
      final args = routeData.argsAs<FieldInstallationsRouteArgs>(
          orElse: () => FieldInstallationsRouteArgs(
              initialTab: queryParams.optString('tab')));
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldInstallationsPage(
          key: args.key,
          initialTab: args.initialTab,
        ),
      );
    },
    FieldLegalRoute.name: (routeData) {
      final args = routeData.argsAs<FieldLegalRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldLegalPage(
          key: args.key,
          kind: args.kind,
        ),
      );
    },
    FieldLoginRoute.name: (routeData) {
      final args = routeData.argsAs<FieldLoginRouteArgs>(
          orElse: () => const FieldLoginRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldLoginPage(
          key: args.key,
          secureStore: args.secureStore,
        ),
      );
    },
    FieldMachineReportRoute.name: (routeData) {
      final args = routeData.argsAs<FieldMachineReportRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldMachineReportPage(
          key: args.key,
          workflow: args.workflow,
          readOnly: args.readOnly,
        ),
      );
    },
    FieldReportSentRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const FieldReportSentPage(),
      );
    },
    FieldSolarFormRoute.name: (routeData) {
      final args = routeData.argsAs<FieldSolarFormRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldSolarFormPage(
          key: args.key,
          draft: args.draft,
          schemaName: args.schemaName,
          readOnly: args.readOnly,
        ),
      );
    },
    FieldSolarPhotosRoute.name: (routeData) {
      final args = routeData.argsAs<FieldSolarPhotosRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldSolarPhotosPage(
          key: args.key,
          draft: args.draft,
          readOnly: args.readOnly,
        ),
      );
    },
    FieldSolarReportRoute.name: (routeData) {
      final args = routeData.argsAs<FieldSolarReportRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldSolarReportPage(
          key: args.key,
          draft: args.draft,
          pickMedia: args.pickMedia,
        ),
      );
    },
    FieldSolarSendRoute.name: (routeData) {
      final args = routeData.argsAs<FieldSolarSendRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldSolarSendPage(
          key: args.key,
          draft: args.draft,
        ),
      );
    },
    FieldSolarUnitRoute.name: (routeData) {
      final args = routeData.argsAs<FieldSolarUnitRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldSolarUnitPage(
          key: args.key,
          draft: args.draft,
          type: args.type,
        ),
      );
    },
    FieldSplashRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const FieldSplashPage(),
      );
    },
    FieldSyncRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const FieldSyncPage(),
      );
    },
    FieldFileViewerRoute.name: (routeData) {
      final args = routeData.argsAs<FieldFileViewerRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FileViewerPage(
          key: args.key,
          path: args.path,
          name: args.name,
          kind: args.kind,
        ),
      );
    },
    HomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const HomePage(),
      );
    },
    ImageViewerRoute.name: (routeData) {
      final args = routeData.argsAs<ImageViewerRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: ImageViewerPage(
          key: args.key,
          media: args.media,
        ),
      );
    },
    InstallationImagesRoute.name: (routeData) {
      final args = routeData.argsAs<InstallationImagesRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: InstallationImagesPage(
          key: args.key,
          draft: args.draft,
          readOnly: args.readOnly,
          pickMedia: args.pickMedia,
          hydrateDraft: args.hydrateDraft,
        ),
      );
    },
    InstallationReportHomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const InstallationReportHomePage(),
      );
    },
    LoginRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const LoginPage(),
      );
    },
    MachineFormRoute.name: (routeData) {
      final args = routeData.argsAs<MachineFormRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: MachineFormPage(
          key: args.key,
          workflow: args.workflow,
          pickMedia: args.pickMedia,
          readOnly: args.readOnly,
        ),
      );
    },
    MachineReportSuccessRoute.name: (routeData) {
      final args = routeData.argsAs<MachineReportSuccessRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: MachineReportSuccessPage(
          key: args.key,
          mode: args.mode,
        ),
      );
    },
    MediaUploadRoute.name: (routeData) {
      final args = routeData.argsAs<MediaUploadRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: MediaUploadPage(
          key: args.key,
          draft: args.draft,
          assetType: args.assetType,
          pickMedia: args.pickMedia,
        ),
      );
    },
    NewReportFacilitiesRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const NewReportFacilitiesPage(),
      );
    },
    OverallAssetSummaryRoute.name: (routeData) {
      final args = routeData.argsAs<OverallAssetSummaryRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: OverallAssetSummaryPage(
          key: args.key,
          draft: args.draft,
          pickMedia: args.pickMedia,
          pickFiles: args.pickFiles,
          hydrateDraft: args.hydrateDraft,
        ),
      );
    },
    PdfViewerRoute.name: (routeData) {
      final args = routeData.argsAs<PdfViewerRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: PdfViewerPage(
          key: args.key,
          media: args.media,
        ),
      );
    },
    PendingApprovalRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const PendingApprovalPage(),
      );
    },
    ResubmissionNeededRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const ResubmissionNeededPage(),
      );
    },
    RoleSelectionRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const RoleSelectionPage(),
      );
    },
    SelectAssetTypeRoute.name: (routeData) {
      final args = routeData.argsAs<SelectAssetTypeRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: SelectAssetTypePage(
          key: args.key,
          draft: args.draft,
          pickMedia: args.pickMedia,
          scanSerial: args.scanSerial,
        ),
      );
    },
    SubmittedSaveSuccessRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const SubmittedSaveSuccessPage(),
      );
    },
    SyncLoadingRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const SyncLoadingPage(),
      );
    },
    UnauthenticatedRouteWrapper.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const UnauthenticatedScreenWrapper(),
      );
    },
    VideoViewerRoute.name: (routeData) {
      final args = routeData.argsAs<VideoViewerRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: VideoViewerPage(
          key: args.key,
          media: args.media,
        ),
      );
    },
    WelcomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const WelcomePage(),
      );
    },
  };
}

/// generated route for
/// [AddNewAssetPage]
class AddNewAssetRoute extends PageRouteInfo<AddNewAssetRouteArgs> {
  AddNewAssetRoute({
    Key? key,
    required SolarInstallationDraft draft,
    required SolarAssetType assetType,
    Future<XFile?> Function(
      SolarFileKind,
      ImageSource,
    )? pickMedia,
    Future<String?> Function(BuildContext)? scanSerial,
    List<PageRouteInfo>? children,
  }) : super(
          AddNewAssetRoute.name,
          args: AddNewAssetRouteArgs(
            key: key,
            draft: draft,
            assetType: assetType,
            pickMedia: pickMedia,
            scanSerial: scanSerial,
          ),
          initialChildren: children,
        );

  static const String name = 'AddNewAssetRoute';

  static const PageInfo<AddNewAssetRouteArgs> page =
      PageInfo<AddNewAssetRouteArgs>(name);
}

class AddNewAssetRouteArgs {
  const AddNewAssetRouteArgs({
    this.key,
    required this.draft,
    required this.assetType,
    this.pickMedia,
    this.scanSerial,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final SolarAssetType assetType;

  final Future<XFile?> Function(
    SolarFileKind,
    ImageSource,
  )? pickMedia;

  final Future<String?> Function(BuildContext)? scanSerial;

  @override
  String toString() {
    return 'AddNewAssetRouteArgs{key: $key, draft: $draft, assetType: $assetType, pickMedia: $pickMedia, scanSerial: $scanSerial}';
  }
}

/// generated route for
/// [AmcDraftPage]
class AmcDraftRoute extends PageRouteInfo<void> {
  const AmcDraftRoute({List<PageRouteInfo>? children})
      : super(
          AmcDraftRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcDraftRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcDynamicFormPage]
class AmcDynamicFormRoute extends PageRouteInfo<AmcDynamicFormRouteArgs> {
  AmcDynamicFormRoute({
    Key? key,
    required String pageName,
    String? schemaName,
    String? uniqueIdentifier,
    required ScheduledVisit scheduledVisit,
    required FormOrigin origin,
    bool returnToHub = false,
    List<PageRouteInfo>? children,
  }) : super(
          AmcDynamicFormRoute.name,
          args: AmcDynamicFormRouteArgs(
            key: key,
            pageName: pageName,
            schemaName: schemaName,
            uniqueIdentifier: uniqueIdentifier,
            scheduledVisit: scheduledVisit,
            origin: origin,
            returnToHub: returnToHub,
          ),
          rawPathParams: {'pageName': pageName},
          initialChildren: children,
        );

  static const String name = 'AmcDynamicFormRoute';

  static const PageInfo<AmcDynamicFormRouteArgs> page =
      PageInfo<AmcDynamicFormRouteArgs>(name);
}

class AmcDynamicFormRouteArgs {
  const AmcDynamicFormRouteArgs({
    this.key,
    required this.pageName,
    this.schemaName,
    this.uniqueIdentifier,
    required this.scheduledVisit,
    required this.origin,
    this.returnToHub = false,
  });

  final Key? key;

  final String pageName;

  final String? schemaName;

  final String? uniqueIdentifier;

  final ScheduledVisit scheduledVisit;

  final FormOrigin origin;

  final bool returnToHub;

  @override
  String toString() {
    return 'AmcDynamicFormRouteArgs{key: $key, pageName: $pageName, schemaName: $schemaName, uniqueIdentifier: $uniqueIdentifier, scheduledVisit: $scheduledVisit, origin: $origin, returnToHub: $returnToHub}';
  }
}

/// generated route for
/// [AmcHomePage]
class AmcHomeRoute extends PageRouteInfo<void> {
  const AmcHomeRoute({List<PageRouteInfo>? children})
      : super(
          AmcHomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcHomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcInboxPage]
class AmcInboxRoute extends PageRouteInfo<void> {
  const AmcInboxRoute({List<PageRouteInfo>? children})
      : super(
          AmcInboxRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcInboxRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcMediaUploadPage]
class AmcMediaUploadRoute extends PageRouteInfo<void> {
  const AmcMediaUploadRoute({List<PageRouteInfo>? children})
      : super(
          AmcMediaUploadRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcMediaUploadRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcOtpPage]
class AmcOtpRoute extends PageRouteInfo<void> {
  const AmcOtpRoute({List<PageRouteInfo>? children})
      : super(
          AmcOtpRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcOtpRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcReportHomePage]
class AmcReportHomeRoute extends PageRouteInfo<void> {
  const AmcReportHomeRoute({List<PageRouteInfo>? children})
      : super(
          AmcReportHomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcReportHomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcSelectFacilityPage]
class AmcSelectFacilityRoute extends PageRouteInfo<AmcSelectFacilityRouteArgs> {
  AmcSelectFacilityRoute({
    Key? key,
    bool bookmarksOnly = false,
    List<PageRouteInfo>? children,
  }) : super(
          AmcSelectFacilityRoute.name,
          args: AmcSelectFacilityRouteArgs(
            key: key,
            bookmarksOnly: bookmarksOnly,
          ),
          initialChildren: children,
        );

  static const String name = 'AmcSelectFacilityRoute';

  static const PageInfo<AmcSelectFacilityRouteArgs> page =
      PageInfo<AmcSelectFacilityRouteArgs>(name);
}

class AmcSelectFacilityRouteArgs {
  const AmcSelectFacilityRouteArgs({
    this.key,
    this.bookmarksOnly = false,
  });

  final Key? key;

  final bool bookmarksOnly;

  @override
  String toString() {
    return 'AmcSelectFacilityRouteArgs{key: $key, bookmarksOnly: $bookmarksOnly}';
  }
}

/// generated route for
/// [AmcSystemStatusPage]
class AmcSystemStatusRoute extends PageRouteInfo<AmcSystemStatusRouteArgs> {
  AmcSystemStatusRoute({
    Key? key,
    required ScheduledVisit scheduledVisit,
    required FormOrigin origin,
    List<PageRouteInfo>? children,
  }) : super(
          AmcSystemStatusRoute.name,
          args: AmcSystemStatusRouteArgs(
            key: key,
            scheduledVisit: scheduledVisit,
            origin: origin,
          ),
          initialChildren: children,
        );

  static const String name = 'AmcSystemStatusRoute';

  static const PageInfo<AmcSystemStatusRouteArgs> page =
      PageInfo<AmcSystemStatusRouteArgs>(name);
}

class AmcSystemStatusRouteArgs {
  const AmcSystemStatusRouteArgs({
    this.key,
    required this.scheduledVisit,
    required this.origin,
  });

  final Key? key;

  final ScheduledVisit scheduledVisit;

  final FormOrigin origin;

  @override
  String toString() {
    return 'AmcSystemStatusRouteArgs{key: $key, scheduledVisit: $scheduledVisit, origin: $origin}';
  }
}

/// generated route for
/// [AmcViewSchedulePage]
class AmcViewScheduleRoute extends PageRouteInfo<AmcViewScheduleRouteArgs> {
  AmcViewScheduleRoute({
    Key? key,
    ScheduledVisitRepository? repository,
    List<PageRouteInfo>? children,
  }) : super(
          AmcViewScheduleRoute.name,
          args: AmcViewScheduleRouteArgs(
            key: key,
            repository: repository,
          ),
          initialChildren: children,
        );

  static const String name = 'AmcViewScheduleRoute';

  static const PageInfo<AmcViewScheduleRouteArgs> page =
      PageInfo<AmcViewScheduleRouteArgs>(name);
}

class AmcViewScheduleRouteArgs {
  const AmcViewScheduleRouteArgs({
    this.key,
    this.repository,
  });

  final Key? key;

  final ScheduledVisitRepository? repository;

  @override
  String toString() {
    return 'AmcViewScheduleRouteArgs{key: $key, repository: $repository}';
  }
}

/// generated route for
/// [AndroidCameraCapturePage]
class AndroidCameraCaptureRoute extends PageRouteInfo<void> {
  const AndroidCameraCaptureRoute({List<PageRouteInfo>? children})
      : super(
          AndroidCameraCaptureRoute.name,
          initialChildren: children,
        );

  static const String name = 'AndroidCameraCaptureRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [ApprovedReportsPage]
class ApprovedReportsRoute extends PageRouteInfo<void> {
  const ApprovedReportsRoute({List<PageRouteInfo>? children})
      : super(
          ApprovedReportsRoute.name,
          initialChildren: children,
        );

  static const String name = 'ApprovedReportsRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AssetCountPage]
class AssetCountRoute extends PageRouteInfo<AssetCountRouteArgs> {
  AssetCountRoute({
    Key? key,
    required SolarInstallationDraft draft,
    Future<XFile?> Function(
      SolarFileKind,
      ImageSource,
    )? pickMedia,
    Future<String?> Function(BuildContext)? scanSerial,
    List<PageRouteInfo>? children,
  }) : super(
          AssetCountRoute.name,
          args: AssetCountRouteArgs(
            key: key,
            draft: draft,
            pickMedia: pickMedia,
            scanSerial: scanSerial,
          ),
          initialChildren: children,
        );

  static const String name = 'AssetCountRoute';

  static const PageInfo<AssetCountRouteArgs> page =
      PageInfo<AssetCountRouteArgs>(name);
}

class AssetCountRouteArgs {
  const AssetCountRouteArgs({
    this.key,
    required this.draft,
    this.pickMedia,
    this.scanSerial,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final Future<XFile?> Function(
    SolarFileKind,
    ImageSource,
  )? pickMedia;

  final Future<String?> Function(BuildContext)? scanSerial;

  @override
  String toString() {
    return 'AssetCountRouteArgs{key: $key, draft: $draft, pickMedia: $pickMedia, scanSerial: $scanSerial}';
  }
}

/// generated route for
/// [AssetSummaryPage]
class AssetSummaryRoute extends PageRouteInfo<AssetSummaryRouteArgs> {
  AssetSummaryRoute({
    Key? key,
    required SolarInstallationDraft draft,
    required SolarAssetType assetType,
    Future<XFile?> Function(
      SolarFileKind,
      ImageSource,
    )? pickMedia,
    bool readOnly = false,
    List<PageRouteInfo>? children,
  }) : super(
          AssetSummaryRoute.name,
          args: AssetSummaryRouteArgs(
            key: key,
            draft: draft,
            assetType: assetType,
            pickMedia: pickMedia,
            readOnly: readOnly,
          ),
          initialChildren: children,
        );

  static const String name = 'AssetSummaryRoute';

  static const PageInfo<AssetSummaryRouteArgs> page =
      PageInfo<AssetSummaryRouteArgs>(name);
}

class AssetSummaryRouteArgs {
  const AssetSummaryRouteArgs({
    this.key,
    required this.draft,
    required this.assetType,
    this.pickMedia,
    this.readOnly = false,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final SolarAssetType assetType;

  final Future<XFile?> Function(
    SolarFileKind,
    ImageSource,
  )? pickMedia;

  final bool readOnly;

  @override
  String toString() {
    return 'AssetSummaryRouteArgs{key: $key, draft: $draft, assetType: $assetType, pickMedia: $pickMedia, readOnly: $readOnly}';
  }
}

/// generated route for
/// [AssetTypeDetailPage]
class AssetTypeDetailRoute extends PageRouteInfo<AssetTypeDetailRouteArgs> {
  AssetTypeDetailRoute({
    Key? key,
    required SolarInstallationDraft draft,
    required SolarAssetType assetType,
    Future<XFile?> Function(
      SolarFileKind,
      ImageSource,
    )? pickMedia,
    Future<String?> Function(BuildContext)? scanSerial,
    List<PageRouteInfo>? children,
  }) : super(
          AssetTypeDetailRoute.name,
          args: AssetTypeDetailRouteArgs(
            key: key,
            draft: draft,
            assetType: assetType,
            pickMedia: pickMedia,
            scanSerial: scanSerial,
          ),
          initialChildren: children,
        );

  static const String name = 'AssetTypeDetailRoute';

  static const PageInfo<AssetTypeDetailRouteArgs> page =
      PageInfo<AssetTypeDetailRouteArgs>(name);
}

class AssetTypeDetailRouteArgs {
  const AssetTypeDetailRouteArgs({
    this.key,
    required this.draft,
    required this.assetType,
    this.pickMedia,
    this.scanSerial,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final SolarAssetType assetType;

  final Future<XFile?> Function(
    SolarFileKind,
    ImageSource,
  )? pickMedia;

  final Future<String?> Function(BuildContext)? scanSerial;

  @override
  String toString() {
    return 'AssetTypeDetailRouteArgs{key: $key, draft: $draft, assetType: $assetType, pickMedia: $pickMedia, scanSerial: $scanSerial}';
  }
}

/// generated route for
/// [AuthenticatedScreenWrapper]
class AuthenticatedRouteWrapper extends PageRouteInfo<void> {
  const AuthenticatedRouteWrapper({List<PageRouteInfo>? children})
      : super(
          AuthenticatedRouteWrapper.name,
          initialChildren: children,
        );

  static const String name = 'AuthenticatedRouteWrapper';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [DataSaveSuccessPage]
class DataSaveSuccessRoute extends PageRouteInfo<DataSaveSuccessRouteArgs> {
  DataSaveSuccessRoute({
    Key? key,
    required SolarInstallationDraft draft,
    Future<XFile?> Function(
      SolarFileKind,
      ImageSource,
    )? pickMedia,
    List<PageRouteInfo>? children,
  }) : super(
          DataSaveSuccessRoute.name,
          args: DataSaveSuccessRouteArgs(
            key: key,
            draft: draft,
            pickMedia: pickMedia,
          ),
          initialChildren: children,
        );

  static const String name = 'DataSaveSuccessRoute';

  static const PageInfo<DataSaveSuccessRouteArgs> page =
      PageInfo<DataSaveSuccessRouteArgs>(name);
}

class DataSaveSuccessRouteArgs {
  const DataSaveSuccessRouteArgs({
    this.key,
    required this.draft,
    this.pickMedia,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final Future<XFile?> Function(
    SolarFileKind,
    ImageSource,
  )? pickMedia;

  @override
  String toString() {
    return 'DataSaveSuccessRouteArgs{key: $key, draft: $draft, pickMedia: $pickMedia}';
  }
}

/// generated route for
/// [DigitScannerPage]
class DigitScannerRoute extends PageRouteInfo<DigitScannerRouteArgs> {
  DigitScannerRoute({
    Key? key,
    int quantity = 10,
    bool isGS1code = false,
    bool singleValue = true,
    Future<XFile?> Function()? galleryPicker,
    List<PageRouteInfo>? children,
  }) : super(
          DigitScannerRoute.name,
          args: DigitScannerRouteArgs(
            key: key,
            quantity: quantity,
            isGS1code: isGS1code,
            singleValue: singleValue,
            galleryPicker: galleryPicker,
          ),
          initialChildren: children,
        );

  static const String name = 'DigitScannerRoute';

  static const PageInfo<DigitScannerRouteArgs> page =
      PageInfo<DigitScannerRouteArgs>(name);
}

class DigitScannerRouteArgs {
  const DigitScannerRouteArgs({
    this.key,
    this.quantity = 10,
    this.isGS1code = false,
    this.singleValue = true,
    this.galleryPicker,
  });

  final Key? key;

  final int quantity;

  final bool isGS1code;

  final bool singleValue;

  final Future<XFile?> Function()? galleryPicker;

  @override
  String toString() {
    return 'DigitScannerRouteArgs{key: $key, quantity: $quantity, isGS1code: $isGS1code, singleValue: $singleValue, galleryPicker: $galleryPicker}';
  }
}

/// generated route for
/// [DynamicBomFormPage]
class DynamicBomFormRoute extends PageRouteInfo<DynamicBomFormRouteArgs> {
  DynamicBomFormRoute({
    Key? key,
    required SolarInstallationDraft draft,
    required String schemaName,
    required String pageName,
    required bool readOnly,
    List<PageRouteInfo>? children,
  }) : super(
          DynamicBomFormRoute.name,
          args: DynamicBomFormRouteArgs(
            key: key,
            draft: draft,
            schemaName: schemaName,
            pageName: pageName,
            readOnly: readOnly,
          ),
          initialChildren: children,
        );

  static const String name = 'DynamicBomFormRoute';

  static const PageInfo<DynamicBomFormRouteArgs> page =
      PageInfo<DynamicBomFormRouteArgs>(name);
}

class DynamicBomFormRouteArgs {
  const DynamicBomFormRouteArgs({
    this.key,
    required this.draft,
    required this.schemaName,
    required this.pageName,
    required this.readOnly,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final String schemaName;

  final String pageName;

  final bool readOnly;

  @override
  String toString() {
    return 'DynamicBomFormRouteArgs{key: $key, draft: $draft, schemaName: $schemaName, pageName: $pageName, readOnly: $readOnly}';
  }
}

/// generated route for
/// [FieldAmcCodePage]
class FieldAmcCodeRoute extends PageRouteInfo<FieldAmcCodeRouteArgs> {
  FieldAmcCodeRoute({
    Key? key,
    required ScheduledVisit visit,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcCodeRoute.name,
          args: FieldAmcCodeRouteArgs(
            key: key,
            visit: visit,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldAmcCodeRoute';

  static const PageInfo<FieldAmcCodeRouteArgs> page =
      PageInfo<FieldAmcCodeRouteArgs>(name);
}

class FieldAmcCodeRouteArgs {
  const FieldAmcCodeRouteArgs({
    this.key,
    required this.visit,
  });

  final Key? key;

  final ScheduledVisit visit;

  @override
  String toString() {
    return 'FieldAmcCodeRouteArgs{key: $key, visit: $visit}';
  }
}

/// generated route for
/// [FieldAmcFormPage]
class FieldAmcFormRoute extends PageRouteInfo<FieldAmcFormRouteArgs> {
  FieldAmcFormRoute({
    Key? key,
    required ScheduledVisit visit,
    required FormOrigin origin,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcFormRoute.name,
          args: FieldAmcFormRouteArgs(
            key: key,
            visit: visit,
            origin: origin,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldAmcFormRoute';

  static const PageInfo<FieldAmcFormRouteArgs> page =
      PageInfo<FieldAmcFormRouteArgs>(name);
}

class FieldAmcFormRouteArgs {
  const FieldAmcFormRouteArgs({
    this.key,
    required this.visit,
    required this.origin,
  });

  final Key? key;

  final ScheduledVisit visit;

  final FormOrigin origin;

  @override
  String toString() {
    return 'FieldAmcFormRouteArgs{key: $key, visit: $visit, origin: $origin}';
  }
}

/// generated route for
/// [FieldAmcPage]
class FieldAmcRoute extends PageRouteInfo<FieldAmcRouteArgs> {
  FieldAmcRoute({
    Key? key,
    String? initialTab,
    bool delayed = false,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcRoute.name,
          args: FieldAmcRouteArgs(
            key: key,
            initialTab: initialTab,
            delayed: delayed,
          ),
          rawQueryParams: {
            'tab': initialTab,
            'delayed': delayed,
          },
          initialChildren: children,
        );

  static const String name = 'FieldAmcRoute';

  static const PageInfo<FieldAmcRouteArgs> page =
      PageInfo<FieldAmcRouteArgs>(name);
}

class FieldAmcRouteArgs {
  const FieldAmcRouteArgs({
    this.key,
    this.initialTab,
    this.delayed = false,
  });

  final Key? key;

  final String? initialTab;

  final bool delayed;

  @override
  String toString() {
    return 'FieldAmcRouteArgs{key: $key, initialTab: $initialTab, delayed: $delayed}';
  }
}

/// generated route for
/// [FieldAmcPhotosPage]
class FieldAmcPhotosRoute extends PageRouteInfo<FieldAmcPhotosRouteArgs> {
  FieldAmcPhotosRoute({
    Key? key,
    required ScheduledVisit visit,
    required FormOrigin origin,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcPhotosRoute.name,
          args: FieldAmcPhotosRouteArgs(
            key: key,
            visit: visit,
            origin: origin,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldAmcPhotosRoute';

  static const PageInfo<FieldAmcPhotosRouteArgs> page =
      PageInfo<FieldAmcPhotosRouteArgs>(name);
}

class FieldAmcPhotosRouteArgs {
  const FieldAmcPhotosRouteArgs({
    this.key,
    required this.visit,
    required this.origin,
  });

  final Key? key;

  final ScheduledVisit visit;

  final FormOrigin origin;

  @override
  String toString() {
    return 'FieldAmcPhotosRouteArgs{key: $key, visit: $visit, origin: $origin}';
  }
}

/// generated route for
/// [FieldAmcReportPage]
class FieldAmcReportRoute extends PageRouteInfo<FieldAmcReportRouteArgs> {
  FieldAmcReportRoute({
    Key? key,
    required ScheduledVisit visit,
    required FormOrigin origin,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcReportRoute.name,
          args: FieldAmcReportRouteArgs(
            key: key,
            visit: visit,
            origin: origin,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldAmcReportRoute';

  static const PageInfo<FieldAmcReportRouteArgs> page =
      PageInfo<FieldAmcReportRouteArgs>(name);
}

class FieldAmcReportRouteArgs {
  const FieldAmcReportRouteArgs({
    this.key,
    required this.visit,
    required this.origin,
  });

  final Key? key;

  final ScheduledVisit visit;

  final FormOrigin origin;

  @override
  String toString() {
    return 'FieldAmcReportRouteArgs{key: $key, visit: $visit, origin: $origin}';
  }
}

/// generated route for
/// [FieldAmcSchedulePage]
class FieldAmcScheduleRoute extends PageRouteInfo<FieldAmcScheduleRouteArgs> {
  FieldAmcScheduleRoute({
    Key? key,
    ScheduledVisitRepository? repository,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcScheduleRoute.name,
          args: FieldAmcScheduleRouteArgs(
            key: key,
            repository: repository,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldAmcScheduleRoute';

  static const PageInfo<FieldAmcScheduleRouteArgs> page =
      PageInfo<FieldAmcScheduleRouteArgs>(name);
}

class FieldAmcScheduleRouteArgs {
  const FieldAmcScheduleRouteArgs({
    this.key,
    this.repository,
  });

  final Key? key;

  final ScheduledVisitRepository? repository;

  @override
  String toString() {
    return 'FieldAmcScheduleRouteArgs{key: $key, repository: $repository}';
  }
}

/// generated route for
/// [FieldAmcStatusPage]
class FieldAmcStatusRoute extends PageRouteInfo<FieldAmcStatusRouteArgs> {
  FieldAmcStatusRoute({
    Key? key,
    required ScheduledVisit visit,
    required FormOrigin origin,
    AmcSystemStatusRepository? repository,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcStatusRoute.name,
          args: FieldAmcStatusRouteArgs(
            key: key,
            visit: visit,
            origin: origin,
            repository: repository,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldAmcStatusRoute';

  static const PageInfo<FieldAmcStatusRouteArgs> page =
      PageInfo<FieldAmcStatusRouteArgs>(name);
}

class FieldAmcStatusRouteArgs {
  const FieldAmcStatusRouteArgs({
    this.key,
    required this.visit,
    required this.origin,
    this.repository,
  });

  final Key? key;

  final ScheduledVisit visit;

  final FormOrigin origin;

  final AmcSystemStatusRepository? repository;

  @override
  String toString() {
    return 'FieldAmcStatusRouteArgs{key: $key, visit: $visit, origin: $origin, repository: $repository}';
  }
}

/// generated route for
/// [FieldHelpPage]
class FieldHelpRoute extends PageRouteInfo<void> {
  const FieldHelpRoute({List<PageRouteInfo>? children})
      : super(
          FieldHelpRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldHelpRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [FieldHomePage]
class FieldHomeRoute extends PageRouteInfo<void> {
  const FieldHomeRoute({List<PageRouteInfo>? children})
      : super(
          FieldHomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldHomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [FieldInstallationsPage]
class FieldInstallationsRoute
    extends PageRouteInfo<FieldInstallationsRouteArgs> {
  FieldInstallationsRoute({
    Key? key,
    String? initialTab,
    List<PageRouteInfo>? children,
  }) : super(
          FieldInstallationsRoute.name,
          args: FieldInstallationsRouteArgs(
            key: key,
            initialTab: initialTab,
          ),
          rawQueryParams: {'tab': initialTab},
          initialChildren: children,
        );

  static const String name = 'FieldInstallationsRoute';

  static const PageInfo<FieldInstallationsRouteArgs> page =
      PageInfo<FieldInstallationsRouteArgs>(name);
}

class FieldInstallationsRouteArgs {
  const FieldInstallationsRouteArgs({
    this.key,
    this.initialTab,
  });

  final Key? key;

  final String? initialTab;

  @override
  String toString() {
    return 'FieldInstallationsRouteArgs{key: $key, initialTab: $initialTab}';
  }
}

/// generated route for
/// [FieldLegalPage]
class FieldLegalRoute extends PageRouteInfo<FieldLegalRouteArgs> {
  FieldLegalRoute({
    Key? key,
    required LegalKind kind,
    List<PageRouteInfo>? children,
  }) : super(
          FieldLegalRoute.name,
          args: FieldLegalRouteArgs(
            key: key,
            kind: kind,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldLegalRoute';

  static const PageInfo<FieldLegalRouteArgs> page =
      PageInfo<FieldLegalRouteArgs>(name);
}

class FieldLegalRouteArgs {
  const FieldLegalRouteArgs({
    this.key,
    required this.kind,
  });

  final Key? key;

  final LegalKind kind;

  @override
  String toString() {
    return 'FieldLegalRouteArgs{key: $key, kind: $kind}';
  }
}

/// generated route for
/// [FieldLoginPage]
class FieldLoginRoute extends PageRouteInfo<FieldLoginRouteArgs> {
  FieldLoginRoute({
    Key? key,
    SecureStore? secureStore,
    List<PageRouteInfo>? children,
  }) : super(
          FieldLoginRoute.name,
          args: FieldLoginRouteArgs(
            key: key,
            secureStore: secureStore,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldLoginRoute';

  static const PageInfo<FieldLoginRouteArgs> page =
      PageInfo<FieldLoginRouteArgs>(name);
}

class FieldLoginRouteArgs {
  const FieldLoginRouteArgs({
    this.key,
    this.secureStore,
  });

  final Key? key;

  final SecureStore? secureStore;

  @override
  String toString() {
    return 'FieldLoginRouteArgs{key: $key, secureStore: $secureStore}';
  }
}

/// generated route for
/// [FieldMachineReportPage]
class FieldMachineReportRoute
    extends PageRouteInfo<FieldMachineReportRouteArgs> {
  FieldMachineReportRoute({
    Key? key,
    required ActivityFacilityWorkflow workflow,
    bool readOnly = false,
    List<PageRouteInfo>? children,
  }) : super(
          FieldMachineReportRoute.name,
          args: FieldMachineReportRouteArgs(
            key: key,
            workflow: workflow,
            readOnly: readOnly,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldMachineReportRoute';

  static const PageInfo<FieldMachineReportRouteArgs> page =
      PageInfo<FieldMachineReportRouteArgs>(name);
}

class FieldMachineReportRouteArgs {
  const FieldMachineReportRouteArgs({
    this.key,
    required this.workflow,
    this.readOnly = false,
  });

  final Key? key;

  final ActivityFacilityWorkflow workflow;

  final bool readOnly;

  @override
  String toString() {
    return 'FieldMachineReportRouteArgs{key: $key, workflow: $workflow, readOnly: $readOnly}';
  }
}

/// generated route for
/// [FieldReportSentPage]
class FieldReportSentRoute extends PageRouteInfo<void> {
  const FieldReportSentRoute({List<PageRouteInfo>? children})
      : super(
          FieldReportSentRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldReportSentRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [FieldSolarFormPage]
class FieldSolarFormRoute extends PageRouteInfo<FieldSolarFormRouteArgs> {
  FieldSolarFormRoute({
    Key? key,
    required SolarInstallationDraft draft,
    required String schemaName,
    bool readOnly = false,
    List<PageRouteInfo>? children,
  }) : super(
          FieldSolarFormRoute.name,
          args: FieldSolarFormRouteArgs(
            key: key,
            draft: draft,
            schemaName: schemaName,
            readOnly: readOnly,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldSolarFormRoute';

  static const PageInfo<FieldSolarFormRouteArgs> page =
      PageInfo<FieldSolarFormRouteArgs>(name);
}

class FieldSolarFormRouteArgs {
  const FieldSolarFormRouteArgs({
    this.key,
    required this.draft,
    required this.schemaName,
    this.readOnly = false,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final String schemaName;

  final bool readOnly;

  @override
  String toString() {
    return 'FieldSolarFormRouteArgs{key: $key, draft: $draft, schemaName: $schemaName, readOnly: $readOnly}';
  }
}

/// generated route for
/// [FieldSolarPhotosPage]
class FieldSolarPhotosRoute extends PageRouteInfo<FieldSolarPhotosRouteArgs> {
  FieldSolarPhotosRoute({
    Key? key,
    required SolarInstallationDraft draft,
    bool readOnly = false,
    List<PageRouteInfo>? children,
  }) : super(
          FieldSolarPhotosRoute.name,
          args: FieldSolarPhotosRouteArgs(
            key: key,
            draft: draft,
            readOnly: readOnly,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldSolarPhotosRoute';

  static const PageInfo<FieldSolarPhotosRouteArgs> page =
      PageInfo<FieldSolarPhotosRouteArgs>(name);
}

class FieldSolarPhotosRouteArgs {
  const FieldSolarPhotosRouteArgs({
    this.key,
    required this.draft,
    this.readOnly = false,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final bool readOnly;

  @override
  String toString() {
    return 'FieldSolarPhotosRouteArgs{key: $key, draft: $draft, readOnly: $readOnly}';
  }
}

/// generated route for
/// [FieldSolarReportPage]
class FieldSolarReportRoute extends PageRouteInfo<FieldSolarReportRouteArgs> {
  FieldSolarReportRoute({
    Key? key,
    required SolarInstallationDraft draft,
    Future<XFile?> Function(
      SolarFileKind,
      ImageSource,
    )? pickMedia,
    List<PageRouteInfo>? children,
  }) : super(
          FieldSolarReportRoute.name,
          args: FieldSolarReportRouteArgs(
            key: key,
            draft: draft,
            pickMedia: pickMedia,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldSolarReportRoute';

  static const PageInfo<FieldSolarReportRouteArgs> page =
      PageInfo<FieldSolarReportRouteArgs>(name);
}

class FieldSolarReportRouteArgs {
  const FieldSolarReportRouteArgs({
    this.key,
    required this.draft,
    this.pickMedia,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final Future<XFile?> Function(
    SolarFileKind,
    ImageSource,
  )? pickMedia;

  @override
  String toString() {
    return 'FieldSolarReportRouteArgs{key: $key, draft: $draft, pickMedia: $pickMedia}';
  }
}

/// generated route for
/// [FieldSolarSendPage]
class FieldSolarSendRoute extends PageRouteInfo<FieldSolarSendRouteArgs> {
  FieldSolarSendRoute({
    Key? key,
    required SolarInstallationDraft draft,
    List<PageRouteInfo>? children,
  }) : super(
          FieldSolarSendRoute.name,
          args: FieldSolarSendRouteArgs(
            key: key,
            draft: draft,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldSolarSendRoute';

  static const PageInfo<FieldSolarSendRouteArgs> page =
      PageInfo<FieldSolarSendRouteArgs>(name);
}

class FieldSolarSendRouteArgs {
  const FieldSolarSendRouteArgs({
    this.key,
    required this.draft,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  @override
  String toString() {
    return 'FieldSolarSendRouteArgs{key: $key, draft: $draft}';
  }
}

/// generated route for
/// [FieldSolarUnitPage]
class FieldSolarUnitRoute extends PageRouteInfo<FieldSolarUnitRouteArgs> {
  FieldSolarUnitRoute({
    Key? key,
    required SolarInstallationDraft draft,
    required SolarAssetType type,
    List<PageRouteInfo>? children,
  }) : super(
          FieldSolarUnitRoute.name,
          args: FieldSolarUnitRouteArgs(
            key: key,
            draft: draft,
            type: type,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldSolarUnitRoute';

  static const PageInfo<FieldSolarUnitRouteArgs> page =
      PageInfo<FieldSolarUnitRouteArgs>(name);
}

class FieldSolarUnitRouteArgs {
  const FieldSolarUnitRouteArgs({
    this.key,
    required this.draft,
    required this.type,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final SolarAssetType type;

  @override
  String toString() {
    return 'FieldSolarUnitRouteArgs{key: $key, draft: $draft, type: $type}';
  }
}

/// generated route for
/// [FieldSplashPage]
class FieldSplashRoute extends PageRouteInfo<void> {
  const FieldSplashRoute({List<PageRouteInfo>? children})
      : super(
          FieldSplashRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldSplashRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [FieldSyncPage]
class FieldSyncRoute extends PageRouteInfo<void> {
  const FieldSyncRoute({List<PageRouteInfo>? children})
      : super(
          FieldSyncRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldSyncRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [FileViewerPage]
class FieldFileViewerRoute extends PageRouteInfo<FieldFileViewerRouteArgs> {
  FieldFileViewerRoute({
    Key? key,
    required String path,
    required String name,
    String kind = 'image',
    List<PageRouteInfo>? children,
  }) : super(
          FieldFileViewerRoute.name,
          args: FieldFileViewerRouteArgs(
            key: key,
            path: path,
            name: name,
            kind: kind,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldFileViewerRoute';

  static const PageInfo<FieldFileViewerRouteArgs> page =
      PageInfo<FieldFileViewerRouteArgs>(name);
}

class FieldFileViewerRouteArgs {
  const FieldFileViewerRouteArgs({
    this.key,
    required this.path,
    required this.name,
    this.kind = 'image',
  });

  final Key? key;

  final String path;

  final String name;

  final String kind;

  @override
  String toString() {
    return 'FieldFileViewerRouteArgs{key: $key, path: $path, name: $name, kind: $kind}';
  }
}

/// generated route for
/// [HomePage]
class HomeRoute extends PageRouteInfo<void> {
  const HomeRoute({List<PageRouteInfo>? children})
      : super(
          HomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'HomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [ImageViewerPage]
class ImageViewerRoute extends PageRouteInfo<ImageViewerRouteArgs> {
  ImageViewerRoute({
    Key? key,
    required SolarFileRef media,
    List<PageRouteInfo>? children,
  }) : super(
          ImageViewerRoute.name,
          args: ImageViewerRouteArgs(
            key: key,
            media: media,
          ),
          initialChildren: children,
        );

  static const String name = 'ImageViewerRoute';

  static const PageInfo<ImageViewerRouteArgs> page =
      PageInfo<ImageViewerRouteArgs>(name);
}

class ImageViewerRouteArgs {
  const ImageViewerRouteArgs({
    this.key,
    required this.media,
  });

  final Key? key;

  final SolarFileRef media;

  @override
  String toString() {
    return 'ImageViewerRouteArgs{key: $key, media: $media}';
  }
}

/// generated route for
/// [InstallationImagesPage]
class InstallationImagesRoute
    extends PageRouteInfo<InstallationImagesRouteArgs> {
  InstallationImagesRoute({
    Key? key,
    required SolarInstallationDraft draft,
    required bool readOnly,
    Future<XFile?> Function(
      SolarFileKind,
      ImageSource,
    )? pickMedia,
    Future<void> Function(SolarInstallationDraft)? hydrateDraft,
    List<PageRouteInfo>? children,
  }) : super(
          InstallationImagesRoute.name,
          args: InstallationImagesRouteArgs(
            key: key,
            draft: draft,
            readOnly: readOnly,
            pickMedia: pickMedia,
            hydrateDraft: hydrateDraft,
          ),
          initialChildren: children,
        );

  static const String name = 'InstallationImagesRoute';

  static const PageInfo<InstallationImagesRouteArgs> page =
      PageInfo<InstallationImagesRouteArgs>(name);
}

class InstallationImagesRouteArgs {
  const InstallationImagesRouteArgs({
    this.key,
    required this.draft,
    required this.readOnly,
    this.pickMedia,
    this.hydrateDraft,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final bool readOnly;

  final Future<XFile?> Function(
    SolarFileKind,
    ImageSource,
  )? pickMedia;

  final Future<void> Function(SolarInstallationDraft)? hydrateDraft;

  @override
  String toString() {
    return 'InstallationImagesRouteArgs{key: $key, draft: $draft, readOnly: $readOnly, pickMedia: $pickMedia, hydrateDraft: $hydrateDraft}';
  }
}

/// generated route for
/// [InstallationReportHomePage]
class InstallationReportHomeRoute extends PageRouteInfo<void> {
  const InstallationReportHomeRoute({List<PageRouteInfo>? children})
      : super(
          InstallationReportHomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'InstallationReportHomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [LoginPage]
class LoginRoute extends PageRouteInfo<void> {
  const LoginRoute({List<PageRouteInfo>? children})
      : super(
          LoginRoute.name,
          initialChildren: children,
        );

  static const String name = 'LoginRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [MachineFormPage]
class MachineFormRoute extends PageRouteInfo<MachineFormRouteArgs> {
  MachineFormRoute({
    Key? key,
    required ActivityFacilityWorkflow workflow,
    Future<XFile?> Function(
      MachineMediaKind,
      ImageSource,
    )? pickMedia,
    bool readOnly = false,
    List<PageRouteInfo>? children,
  }) : super(
          MachineFormRoute.name,
          args: MachineFormRouteArgs(
            key: key,
            workflow: workflow,
            pickMedia: pickMedia,
            readOnly: readOnly,
          ),
          initialChildren: children,
        );

  static const String name = 'MachineFormRoute';

  static const PageInfo<MachineFormRouteArgs> page =
      PageInfo<MachineFormRouteArgs>(name);
}

class MachineFormRouteArgs {
  const MachineFormRouteArgs({
    this.key,
    required this.workflow,
    this.pickMedia,
    this.readOnly = false,
  });

  final Key? key;

  final ActivityFacilityWorkflow workflow;

  final Future<XFile?> Function(
    MachineMediaKind,
    ImageSource,
  )? pickMedia;

  final bool readOnly;

  @override
  String toString() {
    return 'MachineFormRouteArgs{key: $key, workflow: $workflow, pickMedia: $pickMedia, readOnly: $readOnly}';
  }
}

/// generated route for
/// [MachineReportSuccessPage]
class MachineReportSuccessRoute
    extends PageRouteInfo<MachineReportSuccessRouteArgs> {
  MachineReportSuccessRoute({
    Key? key,
    required MachineReportSuccessMode mode,
    List<PageRouteInfo>? children,
  }) : super(
          MachineReportSuccessRoute.name,
          args: MachineReportSuccessRouteArgs(
            key: key,
            mode: mode,
          ),
          initialChildren: children,
        );

  static const String name = 'MachineReportSuccessRoute';

  static const PageInfo<MachineReportSuccessRouteArgs> page =
      PageInfo<MachineReportSuccessRouteArgs>(name);
}

class MachineReportSuccessRouteArgs {
  const MachineReportSuccessRouteArgs({
    this.key,
    required this.mode,
  });

  final Key? key;

  final MachineReportSuccessMode mode;

  @override
  String toString() {
    return 'MachineReportSuccessRouteArgs{key: $key, mode: $mode}';
  }
}

/// generated route for
/// [MediaUploadPage]
class MediaUploadRoute extends PageRouteInfo<MediaUploadRouteArgs> {
  MediaUploadRoute({
    Key? key,
    required SolarInstallationDraft draft,
    required SolarAssetType assetType,
    Future<XFile?> Function(
      SolarFileKind,
      ImageSource,
    )? pickMedia,
    List<PageRouteInfo>? children,
  }) : super(
          MediaUploadRoute.name,
          args: MediaUploadRouteArgs(
            key: key,
            draft: draft,
            assetType: assetType,
            pickMedia: pickMedia,
          ),
          initialChildren: children,
        );

  static const String name = 'MediaUploadRoute';

  static const PageInfo<MediaUploadRouteArgs> page =
      PageInfo<MediaUploadRouteArgs>(name);
}

class MediaUploadRouteArgs {
  const MediaUploadRouteArgs({
    this.key,
    required this.draft,
    required this.assetType,
    this.pickMedia,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final SolarAssetType assetType;

  final Future<XFile?> Function(
    SolarFileKind,
    ImageSource,
  )? pickMedia;

  @override
  String toString() {
    return 'MediaUploadRouteArgs{key: $key, draft: $draft, assetType: $assetType, pickMedia: $pickMedia}';
  }
}

/// generated route for
/// [NewReportFacilitiesPage]
class NewReportFacilitiesRoute extends PageRouteInfo<void> {
  const NewReportFacilitiesRoute({List<PageRouteInfo>? children})
      : super(
          NewReportFacilitiesRoute.name,
          initialChildren: children,
        );

  static const String name = 'NewReportFacilitiesRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [OverallAssetSummaryPage]
class OverallAssetSummaryRoute
    extends PageRouteInfo<OverallAssetSummaryRouteArgs> {
  OverallAssetSummaryRoute({
    Key? key,
    required SolarInstallationDraft draft,
    Future<XFile?> Function(
      SolarFileKind,
      ImageSource,
    )? pickMedia,
    Future<List<PlatformFile>> Function()? pickFiles,
    Future<void> Function(SolarInstallationDraft)? hydrateDraft,
    List<PageRouteInfo>? children,
  }) : super(
          OverallAssetSummaryRoute.name,
          args: OverallAssetSummaryRouteArgs(
            key: key,
            draft: draft,
            pickMedia: pickMedia,
            pickFiles: pickFiles,
            hydrateDraft: hydrateDraft,
          ),
          initialChildren: children,
        );

  static const String name = 'OverallAssetSummaryRoute';

  static const PageInfo<OverallAssetSummaryRouteArgs> page =
      PageInfo<OverallAssetSummaryRouteArgs>(name);
}

class OverallAssetSummaryRouteArgs {
  const OverallAssetSummaryRouteArgs({
    this.key,
    required this.draft,
    this.pickMedia,
    this.pickFiles,
    this.hydrateDraft,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final Future<XFile?> Function(
    SolarFileKind,
    ImageSource,
  )? pickMedia;

  final Future<List<PlatformFile>> Function()? pickFiles;

  final Future<void> Function(SolarInstallationDraft)? hydrateDraft;

  @override
  String toString() {
    return 'OverallAssetSummaryRouteArgs{key: $key, draft: $draft, pickMedia: $pickMedia, pickFiles: $pickFiles, hydrateDraft: $hydrateDraft}';
  }
}

/// generated route for
/// [PdfViewerPage]
class PdfViewerRoute extends PageRouteInfo<PdfViewerRouteArgs> {
  PdfViewerRoute({
    Key? key,
    required SolarFileRef media,
    List<PageRouteInfo>? children,
  }) : super(
          PdfViewerRoute.name,
          args: PdfViewerRouteArgs(
            key: key,
            media: media,
          ),
          initialChildren: children,
        );

  static const String name = 'PdfViewerRoute';

  static const PageInfo<PdfViewerRouteArgs> page =
      PageInfo<PdfViewerRouteArgs>(name);
}

class PdfViewerRouteArgs {
  const PdfViewerRouteArgs({
    this.key,
    required this.media,
  });

  final Key? key;

  final SolarFileRef media;

  @override
  String toString() {
    return 'PdfViewerRouteArgs{key: $key, media: $media}';
  }
}

/// generated route for
/// [PendingApprovalPage]
class PendingApprovalRoute extends PageRouteInfo<void> {
  const PendingApprovalRoute({List<PageRouteInfo>? children})
      : super(
          PendingApprovalRoute.name,
          initialChildren: children,
        );

  static const String name = 'PendingApprovalRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [ResubmissionNeededPage]
class ResubmissionNeededRoute extends PageRouteInfo<void> {
  const ResubmissionNeededRoute({List<PageRouteInfo>? children})
      : super(
          ResubmissionNeededRoute.name,
          initialChildren: children,
        );

  static const String name = 'ResubmissionNeededRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [RoleSelectionPage]
class RoleSelectionRoute extends PageRouteInfo<void> {
  const RoleSelectionRoute({List<PageRouteInfo>? children})
      : super(
          RoleSelectionRoute.name,
          initialChildren: children,
        );

  static const String name = 'RoleSelectionRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [SelectAssetTypePage]
class SelectAssetTypeRoute extends PageRouteInfo<SelectAssetTypeRouteArgs> {
  SelectAssetTypeRoute({
    Key? key,
    required SolarInstallationDraft draft,
    Future<XFile?> Function(
      SolarFileKind,
      ImageSource,
    )? pickMedia,
    Future<String?> Function(BuildContext)? scanSerial,
    List<PageRouteInfo>? children,
  }) : super(
          SelectAssetTypeRoute.name,
          args: SelectAssetTypeRouteArgs(
            key: key,
            draft: draft,
            pickMedia: pickMedia,
            scanSerial: scanSerial,
          ),
          initialChildren: children,
        );

  static const String name = 'SelectAssetTypeRoute';

  static const PageInfo<SelectAssetTypeRouteArgs> page =
      PageInfo<SelectAssetTypeRouteArgs>(name);
}

class SelectAssetTypeRouteArgs {
  const SelectAssetTypeRouteArgs({
    this.key,
    required this.draft,
    this.pickMedia,
    this.scanSerial,
  });

  final Key? key;

  final SolarInstallationDraft draft;

  final Future<XFile?> Function(
    SolarFileKind,
    ImageSource,
  )? pickMedia;

  final Future<String?> Function(BuildContext)? scanSerial;

  @override
  String toString() {
    return 'SelectAssetTypeRouteArgs{key: $key, draft: $draft, pickMedia: $pickMedia, scanSerial: $scanSerial}';
  }
}

/// generated route for
/// [SubmittedSaveSuccessPage]
class SubmittedSaveSuccessRoute extends PageRouteInfo<void> {
  const SubmittedSaveSuccessRoute({List<PageRouteInfo>? children})
      : super(
          SubmittedSaveSuccessRoute.name,
          initialChildren: children,
        );

  static const String name = 'SubmittedSaveSuccessRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [SyncLoadingPage]
class SyncLoadingRoute extends PageRouteInfo<void> {
  const SyncLoadingRoute({List<PageRouteInfo>? children})
      : super(
          SyncLoadingRoute.name,
          initialChildren: children,
        );

  static const String name = 'SyncLoadingRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [UnauthenticatedScreenWrapper]
class UnauthenticatedRouteWrapper extends PageRouteInfo<void> {
  const UnauthenticatedRouteWrapper({List<PageRouteInfo>? children})
      : super(
          UnauthenticatedRouteWrapper.name,
          initialChildren: children,
        );

  static const String name = 'UnauthenticatedRouteWrapper';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [VideoViewerPage]
class VideoViewerRoute extends PageRouteInfo<VideoViewerRouteArgs> {
  VideoViewerRoute({
    Key? key,
    required SolarFileRef media,
    List<PageRouteInfo>? children,
  }) : super(
          VideoViewerRoute.name,
          args: VideoViewerRouteArgs(
            key: key,
            media: media,
          ),
          initialChildren: children,
        );

  static const String name = 'VideoViewerRoute';

  static const PageInfo<VideoViewerRouteArgs> page =
      PageInfo<VideoViewerRouteArgs>(name);
}

class VideoViewerRouteArgs {
  const VideoViewerRouteArgs({
    this.key,
    required this.media,
  });

  final Key? key;

  final SolarFileRef media;

  @override
  String toString() {
    return 'VideoViewerRouteArgs{key: $key, media: $media}';
  }
}

/// generated route for
/// [WelcomePage]
class WelcomeRoute extends PageRouteInfo<void> {
  const WelcomeRoute({List<PageRouteInfo>? children})
      : super(
          WelcomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'WelcomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}
