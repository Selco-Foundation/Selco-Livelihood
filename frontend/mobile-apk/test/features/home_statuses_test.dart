import 'package:flutter_test/flutter_test.dart';
import 'package:livelihood/features/home/home_counts.dart';
import 'package:livelihood/model/facility_report.dart';
import 'package:livelihood/utils/workflow_status.dart';

/// Pins the statuses behind every Home row and list tab to the old app's
/// lists (R2): if one drifts, a Home number and its list stop agreeing.
void main() {
  test('installation tabs (and Home rows) use the old lists', () {
    expect(FacilityReportMode.newReport.workflowStatuses, ['ASSIGNED_TO_FIELD_STAFF']);
    expect(FacilityReportMode.pendingApproval.workflowStatuses, ['SUBMITTED_BY_FIELD_STAFF']);
    expect(FacilityReportMode.resubmissionNeeded.workflowStatuses, ['REJECTED_BY_QC_SPOC']);
    expect(FacilityReportMode.approved.workflowStatuses, ['APPROVED_BY_QC_SPOC']);
  });

  test('AMC Home rows use the old AMC lists', () {
    // New AMC Report (AmcSelectFacilityPage), with and without "delayed".
    expect(AmcHomeStatuses.assigned, ['SCHEDULED']);
    // Data Sync tabs (AmcDraftPage).
    expect(AmcHomeStatuses.pendingCode, ['PENDING_OTP_APPROVAL']);
    expect(AmcHomeStatuses.pendingApproval, ['PENDING_APPROVAL']);
    // Inbox tabs (AmcInboxPage).
    expect(AmcHomeStatuses.rejected, ['REJECTED']);
    expect(AmcHomeStatuses.approved, ['APPROVED']);
  });

  test('Due AMCs is the New AMC Report count', () {
    expect(const AmcCounts(assigned: 4, delayed: 1).due, 4);
    expect(const AmcCounts().due, isNull);
  });
}
