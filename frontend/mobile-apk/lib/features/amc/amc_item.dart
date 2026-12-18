import 'package:field_ui/field_ui.dart';

import '../../model/amc/scheduled_visit.dart';
import '../../utils/amc/amc_utils.dart';
import '../home/home_counts.dart';
import '../i18n/amc_text.dart';
import '../i18n/home_text.dart';
import '../i18n/ui_text.dart';

/// AMC list tabs, one per old AMC list: New AMC Report (select facility),
/// Pending code and Pending approval (the old draft page's tabs), Rejected
/// and Approved (inbox).
enum AmcTab { assigned, pendingCode, pending, rejected, approved }

/// Workflow statuses each tab lists: the same lists as Home's AMC rows
/// (R2), so a row's number and its tab always agree.
List<String> amcStatusesFor(AmcTab tab) => switch (tab) {
      AmcTab.assigned => AmcHomeStatuses.assigned,
      AmcTab.pendingCode => AmcHomeStatuses.pendingCode,
      AmcTab.pending => AmcHomeStatuses.pendingApproval,
      AmcTab.rejected => AmcHomeStatuses.rejected,
      AmcTab.approved => AmcHomeStatuses.approved,
    };

UiText amcTabLabel(AmcTab tab) => switch (tab) {
      AmcTab.assigned => AmcText.tabAssigned,
      AmcTab.pendingCode => HomeText.amcPendingCode,
      AmcTab.pending => HomeText.amcPendingApproval,
      AmcTab.rejected => HomeText.amcRejected,
      AmcTab.approved => HomeText.amcApproved,
    };

/// List order and view, as in the old lists' sort popup. [delayed] exists
/// on New AMC Report only (elsewhere it lists as [none]).
enum AmcSort { none, newest, oldest, bookmarked, delayed }

/// What a card shows and offers.
enum AmcCardStatus { fresh, delayed, inProgress, pendingCode, pending, rejected, approved }

/// New AMC Report cards: In progress once a form is saved on the phone (the
/// old Resume), Delayed when the Scheduled AMC Date has passed, else New.
/// Other tabs: the tab's status.
AmcCardStatus amcCardStatusOf(ScheduledVisit v, AmcTab tab, {required bool started, DateTime? now}) =>
    switch (tab) {
      AmcTab.assigned => started
          ? AmcCardStatus.inProgress
          : v.isAmcDelayed(now)
              ? AmcCardStatus.delayed
              : AmcCardStatus.fresh,
      AmcTab.pendingCode => AmcCardStatus.pendingCode,
      AmcTab.pending => AmcCardStatus.pending,
      AmcTab.rejected => AmcCardStatus.rejected,
      AmcTab.approved => AmcCardStatus.approved,
    };

(UiText, FieldChipTone) amcChipOf(AmcCardStatus s) => switch (s) {
      AmcCardStatus.fresh => (AmcText.statusNew, FieldChipTone.success),
      AmcCardStatus.delayed => (HomeText.amcDelayed, FieldChipTone.failed),
      AmcCardStatus.inProgress => (AmcText.statusInProgress, FieldChipTone.warning),
      AmcCardStatus.pendingCode => (HomeText.amcPendingCode, FieldChipTone.warning),
      AmcCardStatus.pending => (HomeText.amcPendingApproval, FieldChipTone.warning),
      AmcCardStatus.rejected => (HomeText.amcRejected, FieldChipTone.failed),
      AmcCardStatus.approved => (HomeText.amcApproved, FieldChipTone.success),
    };

/// The old cards' date label per list.
UiText amcDateLabel(AmcTab tab) => switch (tab) {
      AmcTab.assigned => AmcText.amcDate,
      AmcTab.pendingCode || AmcTab.pending => AmcText.submissionDate,
      AmcTab.rejected => AmcText.rejectedDate,
      AmcTab.approved => AmcText.approvedDate,
    };

/// Card facts of one visit, read as the old cards read them.
class AmcFacts {
  AmcFacts(this.visit) : _place = amcVisitLocality(visit);

  final ScheduledVisit visit;
  final BoundaryCodeLocality _place;

  String get id => (visit.id ?? '').trim();
  String get name => visit.displayFacilityName.trim().isEmpty ? '—' : visit.displayFacilityName;
  String get state => _place.state.trim();
  String get place => [_place.district, _place.block].map((e) => e.trim()).where((e) => e.isNotEmpty).join(', ');

  /// "2 / 4": this visit out of the visits in the AMC.
  String get amcNumber => formatAmcNumber(
        visit.visitNumber,
        visit.amcConfiguration?.durationMonths,
        visit.amcConfiguration?.visitFrequencyMonths,
        totalVisits: visit.totalVisits,
      );

  /// The date the old cards showed (latest workflow event).
  DateTime? get date => visit.displayDate;
}
