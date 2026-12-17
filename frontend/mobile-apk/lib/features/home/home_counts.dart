import '../../repositories/amc/amc_form_schema_repo.dart';
import '../../repositories/amc/scheduled_visit_repo.dart';
import '../../utils/amc/amc_utils.dart';

/// AMC numbers on Home. Null = could not be read (shows "–").
class AmcCounts {
  const AmcCounts({
    this.assigned,
    this.delayed,
    this.pendingApproval,
    this.pendingCode,
    this.rejected,
    this.approved,
  });

  final int? assigned;
  final int? delayed;
  final int? pendingApproval;

  /// Visits waiting for the end user's code (PENDING_OTP_APPROVAL).
  final int? pendingCode;
  final int? rejected;
  final int? approved;

  /// "Due AMCs": what the New AMC Report list shows (due within 30 days,
  /// or delayed).
  int? get due => assigned;
}

/// The statuses behind each AMC row: the old AMC lists' own (New AMC
/// Report, Data Sync tabs, Inbox tabs). Home counts through the same
/// repository call those lists use, so a row and its list always agree
/// (R2), including the on-phone 30-day window and the "delayed" rule.
abstract final class AmcHomeStatuses {
  static final assigned = [WORKFLOW_STATUS_AMC_FIELD_STAFF.SCHEDULED.name];
  static final pendingCode = [WORKFLOW_STATUS_AMC_FIELD_STAFF.PENDING_OTP_APPROVAL.name];
  static final pendingApproval = [WORKFLOW_STATUS_AMC_FIELD_STAFF.PENDING_APPROVAL.name];
  static final rejected = [WORKFLOW_STATUS_AMC_FIELD_STAFF.REJECTED.name];
  static final approved = [WORKFLOW_STATUS_AMC_FIELD_STAFF.APPROVED.name];
}

Future<AmcCounts> fetchAmcCounts({ScheduledVisitRepository? repository}) async {
  final repo = repository ?? ScheduledVisitRepository();
  Future<int?> count(List<String> statuses, {bool delayedOnly = false}) async {
    try {
      final page = await repo.fetchByWorkflowStatus(statuses: statuses, delayedOnly: delayedOnly, limit: 1);
      return page.totalCount;
    } catch (_) {
      // Offline with nothing cached, or a server error: show "–".
      return null;
    }
  }

  // Assigned and Delayed each fetch the not-started visits (the
  // repository filters them on the phone). A summary API would make this
  // one call; until then the six run side by side.
  final r = await Future.wait([
    count(AmcHomeStatuses.assigned),
    count(AmcHomeStatuses.assigned, delayedOnly: true),
    count(AmcHomeStatuses.pendingApproval),
    count(AmcHomeStatuses.pendingCode),
    count(AmcHomeStatuses.rejected),
    count(AmcHomeStatuses.approved),
  ]);
  return AmcCounts(
    assigned: r[0],
    delayed: r[1],
    pendingApproval: r[2],
    pendingCode: r[3],
    rejected: r[4],
    approved: r[5],
  );
}

/// Swappable in tests, like `amcRemoteDataSource`.
Future<AmcCounts> Function() amcHomeCounts = fetchAmcCounts;

/// Loads the AMC form schema (once per session, before any AMC screen).
/// Swappable in tests.
Future<void> Function() prepareAmcModule = () => AmcFormSchemaRepository().prefetchAmcSchemas();
