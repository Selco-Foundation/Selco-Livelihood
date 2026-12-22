import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/inbox_type/inbox_type.dart';
import '../../blocs/report_type/report_type.dart';
import '../../blocs/selected_amc_origin/selected_amc_origin.dart';
import '../../blocs/selected_scheduled_visit/selected_scheduled_visit.dart';
import '../../model/amc/scheduled_visit.dart';
import '../../router/app_router.dart';
import '../../utils/amc/amc_utils.dart';
import 'amc_item.dart';

/// Opens a visit's report: the new AMC report hub (A2) in the old screens'
/// mode, or the end user code screen (A3). Sets the same blocs each old list set
/// before its push (the old form and code screens still read them).
Future<void> openAmcVisit(BuildContext context, ScheduledVisit visit, AmcCardStatus status) async {
  context.read<SelectedScheduledVisitBloc?>()?.add(SelectedScheduledVisitEvent.select(visit));
  void origin(FormOrigin o) => context.read<SelectedAmcOriginBloc?>()?.add(SelectedAmcOriginEvent.select(o));
  Future<void> systemStatus(FormOrigin o) {
    origin(o);
    return context.router.push(FieldAmcReportRoute(visit: visit, origin: o));
  }

  void inbox(int type) {
    context.read<ReportTypeBloc?>()?.add(const ReportTypeEvent.typeSelected('inbox'));
    context.read<InboxTypeBloc?>()?.add(InboxTypeEvent.typeSelected(type));
  }

  switch (status) {
    // New AMC Report: Start / Resume.
    case AmcCardStatus.fresh:
    case AmcCardStatus.delayed:
    case AmcCardStatus.inProgress:
      await systemStatus(FormOrigin.overallSummary);
    // Pending code: the code screen; a visit sent from this phone that the
    // server still has as SCHEDULED reopens its report (old draft page).
    case AmcCardStatus.pendingCode:
      if (visit.status == WORKFLOW_STATUS_AMC_FIELD_STAFF.SCHEDULED.name) {
        await systemStatus(FormOrigin.overallSummary);
      } else {
        await context.router.push(FieldAmcCodeRoute(visit: visit));
      }
    case AmcCardStatus.pending:
      await systemStatus(FormOrigin.submitted);
    case AmcCardStatus.rejected:
      inbox(1);
      await systemStatus(FormOrigin.submitForApproval);
    case AmcCardStatus.approved:
      inbox(2);
      await systemStatus(FormOrigin.submitted);
  }
}

/// New AMC Report "Submit for Approval" (a form saved on the phone): the
/// end user's code screen (A3).
Future<void> submitAmcVisit(BuildContext context, ScheduledVisit visit) async {
  context.read<SelectedScheduledVisitBloc?>()?.add(SelectedScheduledVisitEvent.select(visit));
  context.read<SelectedAmcOriginBloc?>()?.add(const SelectedAmcOriginEvent.select(FormOrigin.overallSummary));
  await context.router.push(FieldAmcCodeRoute(visit: visit));
}
