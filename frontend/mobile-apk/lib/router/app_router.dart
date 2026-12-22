import 'package:auto_route/auto_route.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../model/amc/scheduled_visit.dart';
import '../model/solar_installation_draft.dart';
import '../data/secure_storage/secureStore.dart';
import '../features/amc/amc_page.dart';
import '../features/amc/amc_code_page.dart';
import '../features/installations/installations_page.dart';
import '../features/amc/amc_photos_page.dart';
import '../features/report/file_viewer_page.dart';
import '../features/report/solar_report_hub_page.dart';
import '../features/report/solar_send_page.dart';
import '../features/report/solar_unit_page.dart';
import '../features/report/solar_form_page.dart';
import '../features/report/solar_photos_page.dart';
import '../features/report/machine_report_page.dart';
import '../features/amc/amc_form_page.dart';
import '../features/report/send_result.dart';
import '../features/amc/amc_report_hub_page.dart';
import '../features/amc/amc_status_page.dart';
import '../features/amc/amc_schedule_page.dart';
import '../features/home/home_page.dart';
import '../features/shell/help_page.dart';
import '../features/shell/legal_page.dart';
import '../features/shell/login_page.dart';
import '../features/shell/splash_page.dart';
import '../pages/amc/amc_draft.dart';
import '../pages/amc/amc_dynamic_form.dart';
import '../pages/amc/amc_home.dart';
import '../pages/amc/amc_inbox.dart';
import '../pages/amc/amc_media_upload.dart';
import '../pages/amc/amc_otp.dart';
import '../pages/amc/amc_report_home.dart';
import '../pages/amc/amc_select_facility.dart';
import '../pages/amc/amc_system_status.dart';
import '../pages/amc/amc_view_schedule.dart';
import '../repositories/amc/amc_system_status_repo.dart';
import '../repositories/amc/scheduled_visit_repo.dart';
import '../pages/asset_flow_pages.dart';
import '../pages/authenticated.dart';
import '../pages/data_save_success.dart';
import '../pages/digit_scanner_page.dart';
import '../pages/android_camera_capture_page.dart';
import '../pages/home_page.dart';
import '../pages/installation_report_home_page.dart';
import '../pages/installation_report_list_pages.dart';
import '../pages/login_page.dart';
import '../pages/machine_form.dart';
import '../pages/machine_report_success_page.dart';
import '../pages/media_viewer.dart';
import '../pages/dynamic_bom_form.dart';
import '../pages/overall_asset_summary.dart';
import '../pages/role_selection.dart';
import '../pages/submitted_save_success.dart';
import '../pages/sync_loading.dart';
import '../pages/unauthenticated.dart';
import '../pages/welcome_page.dart';
import '../utils/amc/amc_utils.dart';
import '../widgets/machine_media_picker.dart';
import 'routes.dart';

export 'package:auto_route/auto_route.dart';

part 'app_router.gr.dart';

@AutoRouterConfig(modules: [])
class AppRouter extends _$AppRouter {
  @override
  RouteType get defaultRouteType => const RouteType.material();

  @override
  List<AutoRoute> get routes => [
        AutoRoute(
          page: UnauthenticatedRouteWrapper.page,
          path: '/',
          initial: true,
          children: [
            // New UI: splash and login. The old Welcome and Login stay
            // registered until the switch-over removes them.
            AutoRoute(
              page: FieldSplashRoute.page,
              path: Routes.fieldSplash,
              initial: true,
            ),
            AutoRoute(page: FieldLoginRoute.page, path: Routes.fieldLogin),
            // From login (guest frame).
            AutoRoute(page: FieldHelpRoute.page, path: Routes.fieldHelp),
            AutoRoute(page: FieldLegalRoute.page, path: Routes.fieldLegal),
            AutoRoute(page: WelcomeRoute.page, path: Routes.welcome),
            AutoRoute(page: LoginRoute.page, path: Routes.login),
          ],
        ),
        AutoRoute(
          page: AuthenticatedRouteWrapper.page,
          path: '/app',
          children: [
            // New UI Home; the old Home stays until the switch-over.
            AutoRoute(
              page: FieldHomeRoute.page,
              path: Routes.fieldHome,
              initial: true,
            ),
            AutoRoute(page: FieldHelpRoute.page, path: Routes.fieldHelp),
            AutoRoute(page: FieldLegalRoute.page, path: Routes.fieldLegal),
            AutoRoute(page: FieldAmcRoute.page, path: Routes.fieldAmc),
            AutoRoute(page: FieldAmcScheduleRoute.page, path: Routes.fieldAmcSchedule),
            AutoRoute(page: FieldAmcReportRoute.page, path: Routes.fieldAmcReport),
            AutoRoute(page: FieldAmcStatusRoute.page, path: Routes.fieldAmcStatus),
            AutoRoute(page: FieldAmcPhotosRoute.page, path: Routes.fieldAmcPhotos),
            AutoRoute(page: FieldAmcCodeRoute.page, path: Routes.fieldAmcCode),
            AutoRoute(page: FieldInstallationsRoute.page, path: Routes.fieldInstallations),
            AutoRoute(page: FieldSolarReportRoute.page, path: Routes.fieldSolarReport),
            AutoRoute(page: FieldSolarSendRoute.page, path: Routes.fieldSolarSend),
            AutoRoute(page: FieldSolarUnitRoute.page, path: Routes.fieldSolarUnit),
            AutoRoute(page: FieldSolarFormRoute.page, path: Routes.fieldSolarForm),
            AutoRoute(page: FieldSolarPhotosRoute.page, path: Routes.fieldSolarPhotos),
            AutoRoute(page: FieldMachineReportRoute.page, path: Routes.fieldMachineReport),
            AutoRoute(page: FieldSyncRoute.page, path: Routes.fieldSync),
            AutoRoute(page: FieldAmcFormRoute.page, path: Routes.fieldAmcForm),
            AutoRoute(page: FieldReportSentRoute.page, path: Routes.fieldReportSent),
            AutoRoute(page: FieldFileViewerRoute.page, path: Routes.fieldFileViewer, fullscreenDialog: true),
            AutoRoute(page: HomeRoute.page, path: Routes.home),
            AutoRoute(
              page: InstallationReportHomeRoute.page,
              path: Routes.installationReport,
            ),
            AutoRoute(
                page: NewReportFacilitiesRoute.page, path: Routes.newReports),
            AutoRoute(
                page: PendingApprovalRoute.page, path: Routes.pendingApproval),
            AutoRoute(
                page: ResubmissionNeededRoute.page,
                path: Routes.resubmissionNeeded),
            AutoRoute(
                page: ApprovedReportsRoute.page, path: Routes.approvedReports),
            AutoRoute(page: MachineFormRoute.page, path: Routes.machineForm),
            AutoRoute(
                page: MachineReportSuccessRoute.page,
                path: Routes.machineReportSuccess),
            AutoRoute(page: AssetCountRoute.page, path: Routes.assetCount),
            AutoRoute(
                page: SelectAssetTypeRoute.page, path: Routes.selectAssetType),
            AutoRoute(
                page: AssetTypeDetailRoute.page, path: Routes.assetTypeDetail),
            AutoRoute(page: AddNewAssetRoute.page, path: Routes.addNewAsset),
            AutoRoute(page: MediaUploadRoute.page, path: Routes.mediaUpload),
            AutoRoute(page: AssetSummaryRoute.page, path: Routes.assetSummary),
            AutoRoute(
                page: DataSaveSuccessRoute.page, path: Routes.dataSaveSuccess),
            AutoRoute(
                page: OverallAssetSummaryRoute.page,
                path: Routes.overallAssetSummary),
            AutoRoute(
                page: InstallationImagesRoute.page,
                path: Routes.installationImages),
            AutoRoute(
                page: SubmittedSaveSuccessRoute.page,
                path: Routes.submittedSaveSuccess),
            AutoRoute(page: DigitScannerRoute.page, path: Routes.scanner),
            AutoRoute(
                page: AndroidCameraCaptureRoute.page,
                path: 'camera-capture',
                fullscreenDialog: true),
            AutoRoute(
                page: DynamicBomFormRoute.page, path: Routes.dynamicBomForm),
            AutoRoute(page: ImageViewerRoute.page, path: Routes.imageViewer),
            AutoRoute(page: VideoViewerRoute.page, path: Routes.videoViewer),
            AutoRoute(page: PdfViewerRoute.page, path: Routes.pdfViewer),
            AutoRoute(page: SyncLoadingRoute.page, path: Routes.syncLoading),
            AutoRoute(
                page: RoleSelectionRoute.page, path: Routes.roleSelection),
            // AMC
            AutoRoute(page: AmcHomeRoute.page, path: Routes.amcHome),
            AutoRoute(
                page: AmcReportHomeRoute.page, path: Routes.amcReportHome),
            AutoRoute(
                page: AmcSelectFacilityRoute.page,
                path: Routes.amcSelectFacility),
            AutoRoute(
                page: AmcSystemStatusRoute.page, path: Routes.amcSystemStatus),
            AutoRoute(
                page: AmcDynamicFormRoute.page, path: Routes.amcDynamicForm),
            AutoRoute(page: AmcOtpRoute.page, path: Routes.amcOtp),
            AutoRoute(page: AmcDraftRoute.page, path: Routes.amcDraft),
            AutoRoute(page: AmcInboxRoute.page, path: Routes.amcInbox),
            AutoRoute(
                page: AmcViewScheduleRoute.page,
                path: Routes.amcViewSchedule),
            AutoRoute(
                page: AmcMediaUploadRoute.page, path: Routes.amcMediaUpload),
          ],
        ),
      ];
}
