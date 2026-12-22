import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/selected_amc_origin/selected_amc_origin.dart';
import '../../blocs/selected_scheduled_visit/selected_scheduled_visit.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/amc/scheduled_visit.dart';
import '../../router/app_router.dart';
import '../../utils/amc/amc_rejection_reasons.dart';
import '../../utils/amc/amc_utils.dart';
import '../i18n/amc_text.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_header.dart';
import '../shell/bottom_nav.dart';
import 'amc_item.dart';
import 'amc_report_data.dart';

/// A2: the AMC visit report as steps, in the old screens' order: System
/// status, the AMC form, the verification photograph, then Submit for
/// Approval, which sends the report (old media page's send) and opens the
/// end user code screen. The form keeps the old pages until it moves to the
/// form renderer; it comes back here after its last page.
///
/// [origin] is the old screens' mode: `overallSummary` (new report),
/// `submitForApproval` (rejected: reasons shown, sent again), `submitted`
/// (read-only).
@RoutePage(name: 'FieldAmcReportRoute')
class FieldAmcReportPage extends StatefulWidget {
  const FieldAmcReportPage({super.key, required this.visit, required this.origin});

  final ScheduledVisit visit;
  final FormOrigin origin;

  @override
  State<FieldAmcReportPage> createState() => _FieldAmcReportPageState();
}

class _FieldAmcReportPageState extends State<FieldAmcReportPage> {
  AmcReportProgress _progress = const AmcReportProgress();
  bool _loading = true;
  int _request = 0;

  /// True from Submit until the background send answers (guards a second
  /// tap).
  bool _sending = false;

  /// A step page is opening: a quick second tap must not open it twice.
  bool _opening = false;

  bool get _readOnly => widget.origin == FormOrigin.inboxSummary || widget.origin == FormOrigin.submitted;
  bool get _rework => widget.origin == FormOrigin.submitForApproval;
  late final List<WorkflowComment> _reasons = _rework ? amcRejectionReasons(widget.visit) : const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final request = ++_request;
    AmcReportProgress progress;
    try {
      progress = await amcReportProgress(widget.visit);
    } catch (_) {
      progress = const AmcReportProgress();
    }
    if (!mounted || request != _request) return;
    setState(() {
      _progress = progress;
      _loading = false;
    });
  }

  /// The old screens read the visit and the mode from these blocs.
  void _selectForOldScreens() {
    context.read<SelectedScheduledVisitBloc?>()?.add(SelectedScheduledVisitEvent.select(widget.visit));
    context.read<SelectedAmcOriginBloc?>()?.add(SelectedAmcOriginEvent.select(widget.origin));
  }

  Future<void> _open(PageRouteInfo route) async {
    if (_opening || _sending) return;
    _opening = true;
    try {
      await context.router.push<Object?>(route);
    } finally {
      _opening = false;
    }
    if (mounted) await _load();
  }

  void _openStatus() => _open(FieldAmcStatusRoute(visit: widget.visit, origin: widget.origin));

  void _openForm() {
    if (!_readOnly && !_progress.status) {
      showFieldToast(context, title: context.ui(AmcText.statusFirst), tone: FieldTone.warning);
      return;
    }
    _selectForOldScreens();
    _open(FieldAmcFormRoute(visit: widget.visit, origin: widget.origin));
  }

  void _openPhotos() => _open(FieldAmcPhotosRoute(visit: widget.visit, origin: widget.origin));

  /// Old media page "Save and Next": hands the report to the background
  /// sender, then opens the code screen once it is sent.
  Future<void> _send() async {
    if (_sending) return;
    if (!_progress.canSend) {
      // Say which steps are still open (R1).
      final open = [
        if (!_progress.status) context.ui(AmcText.statusStep),
        if (!_progress.form) context.ui(AmcText.formStep),
        if (!_progress.photos) context.ui(AmcText.photosStep),
      ];
      showFieldToast(
        context,
        title: context.ui(AmcText.finishFirst),
        body: context.uiArgs(AmcText.stillOpen, {'steps': open.join(', ')}),
        tone: FieldTone.warning,
      );
      return;
    }
    setState(() => _sending = true);
    _selectForOldScreens();
    final error = await sendAmcReport(context, widget.visit);
    if (!mounted) return;
    if (error == null) {
      // Stays "sending" until the code screen closes, so a late second tap
      // cannot send the report again.
      await context.router.push(FieldAmcCodeRoute(visit: widget.visit));
      if (!mounted) return;
      setState(() => _sending = false);
      await _load();
      return;
    }
    setState(() => _sending = false);
    if (isSessionExpiredMessage(error)) {
      handleSessionExpired(context);
      return;
    }
    showFieldToast(context, title: error, tone: FieldTone.error);
    await _load();
  }

  FieldReportStep _step(String title, String subtitle, bool done, VoidCallback onTap, {bool locked = false}) {
    final state = _readOnly
        ? FieldReportStepState.done
        : locked
            ? FieldReportStepState.locked
            : done
                ? FieldReportStepState.done
                : FieldReportStepState.notStarted;
    final label = switch (state) {
      _ when _readOnly => ReportText.view,
      FieldReportStepState.done => ReportText.done,
      FieldReportStepState.locked => ReportText.locked,
      FieldReportStepState.inProgress => ReportText.inProgress,
      _ => ReportText.notStarted,
    };
    return FieldReportStep(title: title, subtitle: subtitle, state: state, stateLabel: context.ui(label), onTap: onTap);
  }

  List<FieldReportStep> _steps() => [
        _step(context.ui(AmcText.statusStep), context.ui(AmcText.statusSub), _progress.status, _openStatus),
        _step(context.ui(AmcText.formStep), context.ui(AmcText.formSub), _progress.form, _openForm,
            locked: !_progress.status),
        _step(context.ui(AmcText.photosStep), context.ui(AmcText.photosSub), _progress.photos, _openPhotos),
        if (!_readOnly)
          FieldReportStep(
            title: context.ui(AmcText.submit),
            subtitle: context.ui(AmcText.sendSub),
            state: _progress.canSend ? FieldReportStepState.notStarted : FieldReportStepState.locked,
            stateLabel: context.ui(_progress.canSend ? ReportText.notStarted : ReportText.locked),
            onTap: _send,
          ),
      ];

  /// Locked rows say what is still open (R1).
  void _onLocked() => _send();

  Widget? _banner() {
    final failed = _progress.failedSend && !_readOnly
        ? FieldNotice(context.ui(AmcText.failedSend), tone: FieldTone.warning)
        : null;
    if (!_rework) return failed;
    final date = widget.visit.displayDate;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (failed != null) ...[failed, const SizedBox(height: FieldSpace.s2)],
        FieldStatusNote(
          title: date == null
              ? context.ui(AmcText.rejectedTitle)
              : context.uiArgs(ReportText.rejectedOn, {'date': fieldDateText(date.toLocal())}),
          body: context.ui(AmcText.rejectedBody),
        ),
        if (_reasons.isNotEmpty) ...[
          const SizedBox(height: FieldSpace.s2),
          FieldCard(
            key: const ValueKey('amc-rejection-reasons'),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                FieldSectionHeading(context.ui(AmcText.reasonsTitle)),
                const SizedBox(height: FieldSpace.s2),
                for (var i = 0; i < _reasons.length; i++) ...[
                  if (i > 0) const SizedBox(height: FieldSpace.s4),
                  if (amcReasonSection(_reasons[i]) case final section?)
                    Text(section, style: FieldText.caption.copyWith(color: FieldColors.textSecondary)),
                  Text(amcReasonText(context, _reasons[i], i), style: FieldText.body8),
                  if (_reasons[i].details.isNotEmpty) ...[
                    const SizedBox(height: FieldSpace.s1),
                    FieldReviewerNote(_reasons[i].details, label: context.ui(ReportText.reviewer)),
                  ],
                ],
              ],
            ),
          ),
        ],
      ],
    );
  }

  Widget? _footer() {
    if (!_sending) return null;
    return Row(mainAxisAlignment: MainAxisAlignment.center, children: [
      const FieldSpinner(),
      const SizedBox(width: FieldSpace.s2),
      Text(context.ui(AmcText.sending), style: FieldText.body9),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final facts = AmcFacts(widget.visit);
    final steps = _loading ? const <FieldReportStep>[] : _steps();
    final done = steps.where((s) => s.state == FieldReportStepState.done).length;
    // Back stays on the hub only while the report is being sent (R1).
    return PopScope(
      canPop: !_sending,
      child: FieldReportHubScreen(
        header: appHeader(context),
        title: context.ui(AmcText.reportTitle),
        onBack: () {
          if (!_sending) context.router.maybePop();
        },
        backLabel: context.ui(ShellText.back),
        name: facts.name,
        subtitle: [facts.amcNumber, facts.place].where((e) => e.trim().isNotEmpty).join(' · '),
        banner: _banner(),
        progressCaption: context.uiArgs(ReportText.stepsDone, {'n': done, 'm': steps.length}),
        steps: steps,
        onLockedTap: _onLocked,
        footer: _footer(),
        loading: _loading,
        onRefresh: _load,
        bottomNav: appBottomNav(context, AppNavTab.amc),
      ),
    );
  }
}
