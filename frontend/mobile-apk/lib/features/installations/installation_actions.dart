import 'package:flutter/widgets.dart';

import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/facility_report.dart';
import '../../model/solar_installation_draft.dart';
import '../../repositories/installation_draft_repository.dart';
import '../../repositories/pending_submission_repository.dart';
import '../../router/app_router.dart';
import 'installation_item.dart';

/// Opens an asset's report exactly as the old list pages did: the machine
/// form, or the solar report hub. Swappable in tests.
Future<void> Function(BuildContext context, AssetItem asset, InstallationTab tab) openAssetReport = _open;

/// Old Pending Approval page "Sync": sends every report waiting on this
/// phone (new sync page, I6). Swappable in tests.
Future<void> Function(BuildContext context) syncWaitingReports =
    (context) => context.router.push<void>(const FieldSyncRoute());

Future<void> _open(BuildContext context, AssetItem asset, InstallationTab tab) async {
  final local = asset.local;
  if (local != null) return _openLocal(context, local);
  final wf = asset.wf;
  final mode = modeOf(tab);
  if (asset.isMachine) {
    await context.router.push(_machineRoute(wf, mode));
    return;
  }
  final solarMode = switch (mode) {
    FacilityReportMode.pendingApproval => SolarWorkflowMode.pending,
    FacilityReportMode.resubmissionNeeded => SolarWorkflowMode.resubmission,
    FacilityReportMode.approved => SolarWorkflowMode.approved,
    FacilityReportMode.newReport => SolarWorkflowMode.newReport,
  };
  await context.router.push(_solarRoute(installationDraftRepository.createSolar(wf, solarMode)));
}

/// Every solar report opens the new hub (I1 new, I8 rejected, I9 sent and
/// read-only).
PageRouteInfo _solarRoute(SolarInstallationDraft draft) => FieldSolarReportRoute(draft: draft);

/// Every machine report opens the new page (I7 new, I8 rejected, I9 sent
/// and read-only).
PageRouteInfo _machineRoute(ActivityFacilityWorkflow wf, FacilityReportMode mode) => FieldMachineReportRoute(
      workflow: wf,
      readOnly: mode == FacilityReportMode.pendingApproval || mode == FacilityReportMode.approved,
    );

/// Old Pending Approval page `_openLocal`.
Future<void> _openLocal(BuildContext context, PendingSubmissionRecord record) async {
  final readOnly = record.submissionCompleted;
  if (record.componentType == 'MACHINE') {
    // Waiting for its code: editable; already sent: read-only.
    await context.router.push(FieldMachineReportRoute(workflow: record.workflow, readOnly: readOnly));
    return;
  }
  final mode = SolarWorkflowMode.values.firstWhere(
    (value) => value.name == record.workflowMode,
    orElse: () => SolarWorkflowMode.newReport,
  );
  final draft = await installationDraftRepository.loadSolar(record.workflow, readOnly ? SolarWorkflowMode.pending : mode);
  if (!context.mounted) return;
  await context.router.push(_solarRoute(draft));
}
