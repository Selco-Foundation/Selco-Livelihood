import 'package:field_ui/field_ui.dart';

import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/facility_report.dart';
import '../../repositories/pending_submission_repository.dart';
import '../../utils/boundary_code.dart';
import '../../utils/submission_payload.dart';
import '../i18n/installations_text.dart';
import '../i18n/ui_text.dart';

/// Tabs of the Installations list: the old New Report, Pending Approval,
/// Resubmission Needed and Approved pages, in Home's order.
enum InstallationTab { assigned, pending, rejected, approved }

/// The old page each tab replaces (same statuses and loader, R2).
FacilityReportMode modeOf(InstallationTab tab) => switch (tab) {
      InstallationTab.assigned => FacilityReportMode.newReport,
      InstallationTab.pending => FacilityReportMode.pendingApproval,
      InstallationTab.rejected => FacilityReportMode.resubmissionNeeded,
      InstallationTab.approved => FacilityReportMode.approved,
    };

UiText tabLabel(InstallationTab t) => switch (t) {
      InstallationTab.assigned => InstallationsText.tabAssigned,
      InstallationTab.pending => InstallationsText.tabPending,
      InstallationTab.rejected => InstallationsText.tabRejected,
      InstallationTab.approved => InstallationsText.tabApproved,
    };

/// What an asset panel shows as its chip and which actions it offers.
enum AssetStatus { fresh, inProgress, pendingCode, waitingSync, pending, rejected, approved }

(UiText, FieldChipTone) chipOf(AssetStatus s) => switch (s) {
      AssetStatus.fresh => (InstallationsText.statusNew, FieldChipTone.success),
      AssetStatus.inProgress => (InstallationsText.statusProgress, FieldChipTone.warning),
      AssetStatus.pendingCode => (InstallationsText.statusCode, FieldChipTone.warning),
      AssetStatus.waitingSync => (InstallationsText.statusSync, FieldChipTone.warning),
      AssetStatus.pending => (InstallationsText.statusPending, FieldChipTone.neutral),
      AssetStatus.rejected => (InstallationsText.statusRejected, FieldChipTone.failed),
      AssetStatus.approved => (InstallationsText.statusApproved, FieldChipTone.success),
    };

/// One asset (activity facility) in a tab: the server record, or a report
/// saved on this phone (old Pending Approval page's local records).
class AssetItem {
  AssetItem.server(this.wf, {this.progress = 0}) : local = null;
  AssetItem.local(PendingSubmissionRecord this.local)
      : wf = local.workflow,
        progress = 0;

  final ActivityFacilityWorkflow wf;
  final PendingSubmissionRecord? local;

  /// 0..1 of the report filled on this phone (old card's bar).
  final double progress;

  String get id => wf.activityFacility.id ?? '';

  /// Groups assets into centres; an asset without a facility is its own.
  String get centreId => wf.activityFacility.facilityId ?? 'asset-$id';

  BoundaryLocality get locality => wf.facilityLocality;
  String get centreName {
    final n = wf.facilityTitle;
    return n.isEmpty ? '—' : n;
  }

  bool get isMachine => wf.resolvedAssetCategory == FacilityAssetCategory.machine;

  /// Machine name from the BOM (old card title's second half).
  String get machineName => resolveMachineAssetName(wf);

  /// Grey line under the asset name. DUMMY-BACKEND: C1 asks the server for
  /// `specLine`; until then the machine's make (and capacity, if the BOM has
  /// one) from its BOM,
  /// and the solar system type.
  String get spec {
    if (isMachine) {
      final bom = wf.activityFacility.billOfMaterial?.data ?? wf.activityFacility.additionalDetails?.bom ?? const {};
      String v(String k) => '${bom[k] ?? ''}'.trim();
      return [v('machine_1_make'), v('machine_1_capacity')].where((e) => e.isNotEmpty).join(', ');
    }
    final type = wf.activityFacility.facility?.facilityDetails?.systemType ?? wf.activityFacility.facility?.systemType;
    return (type ?? '').trim();
  }

  /// Start Date: when the work was scheduled, else when it was activated
  /// (E4H's rule; the old card used `scheduledAt`).
  DateTime? get start {
    final ms = wf.activityFacility.scheduledAt ?? wf.activityFacility.activatedAt;
    return ms == null || ms <= 0 ? null : DateTime.fromMillisecondsSinceEpoch(ms);
  }

  /// Submission Date (old card, every tab but New Report): the workflow's
  /// last change.
  DateTime? get submitted {
    final ms = wf.workflow?.auditDetails?.lastModifiedTime;
    return ms == null || ms <= 0 ? null : DateTime.fromMillisecondsSinceEpoch(ms);
  }
}

/// Status of an asset in [tab].
AssetStatus statusOf(AssetItem a, InstallationTab tab) {
  final local = a.local;
  if (local != null) {
    if (local.state == PendingSubmissionState.pendingOtpApproval) return AssetStatus.pendingCode;
    return local.canSync ? AssetStatus.waitingSync : AssetStatus.pending;
  }
  return switch (tab) {
    InstallationTab.assigned => a.progress > 0 ? AssetStatus.inProgress : AssetStatus.fresh,
    InstallationTab.pending => AssetStatus.pending,
    InstallationTab.rejected => AssetStatus.rejected,
    InstallationTab.approved => AssetStatus.approved,
  };
}

/// A centre card: the tab's assets of one end user site (R2: a centre in
/// two tabs shows only the assets of each tab).
class Centre {
  Centre(this.id, this.assets);

  final String id;
  final List<AssetItem> assets;

  AssetItem get first => assets.first;
  String get name => first.centreName;
  String get district => first.locality.district;
  String get block => first.locality.block;
  String get state => first.locality.state;
  String get place => [district, block].where((e) => e.isNotEmpty).join(', ');
}

/// Groups assets by centre, in the order the centres first appear.
/// DUMMY-BACKEND: N1 returns the list grouped by centre; until then the
/// phone groups each loaded page.
List<Centre> groupByCentre(Iterable<AssetItem> assets) {
  final byId = <String, List<AssetItem>>{};
  for (final a in assets) {
    byId.putIfAbsent(a.centreId, () => []).add(a);
  }
  return [for (final e in byId.entries) Centre(e.key, e.value)];
}
