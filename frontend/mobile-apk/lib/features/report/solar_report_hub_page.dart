import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/facility_report.dart';
import '../../model/solar_installation_draft.dart';
import '../../repositories/associated_machine_bom_repository.dart';
import '../../repositories/installation_draft_repository.dart';
import '../../router/app_router.dart';
import '../../widgets/solar_workflow_widgets.dart';
import '../../widgets/workflow_report_documents.dart' show workflowReportMedia;
import '../i18n/installations_text.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/solar_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_header.dart';
import '../shell/bottom_nav.dart';
import '../amc/amc_report_data.dart' show amcReasonText;
import 'report_reasons.dart';
import 'solar_report_data.dart';

/// I1: a new solar report as steps, in the old summary's order: one step per
/// unit type (count, then the old unit pages), each BOM form, Installation
/// Images, then Invoice and Send (I5). The unit, form and image steps still
/// open the old pages until I2–I4; their exits come back here
/// ([backToSolarHub]).
///
/// A new report (or one waiting for its code), a rejected one (I8) and a
/// sent one (Pending approval / Approved, I9: every step is View, no send,
/// the report documents on top) open here. A rejected report
/// shows the old summary's reasons: per unit type on its step, the photo
/// reasons on the Photos step, the rest at the top; every step stays
/// editable and the report is sent again with Resubmit.
@RoutePage(name: 'FieldSolarReportRoute')
class FieldSolarReportPage extends StatefulWidget {
  const FieldSolarReportPage({super.key, required this.draft, this.pickMedia});

  final SolarInstallationDraft draft;
  final SolarPickMedia? pickMedia;

  @override
  State<FieldSolarReportPage> createState() => _FieldSolarReportPageState();
}

class _FieldSolarReportPageState extends State<FieldSolarReportPage> {
  bool _loading = true;

  /// A step page is opening: a quick second tap must not open it twice.
  bool _opening = false;
  Future<void>? _hydration;

  SolarInstallationDraft get _draft => widget.draft;

  @override
  void initState() {
    super.initState();
    _hydration = _load();
  }

  Future<void> _load() async {
    try {
      await hydrateSolarReport(_draft);
    } catch (_) {
      // Keep what the draft already has (old summary did the same).
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _open(PageRouteInfo route) async {
    if (_opening) return;
    _opening = true;
    try {
      await context.router.push<Object?>(route);
    } finally {
      _opening = false;
    }
    if (mounted) setState(() {});
  }

  Future<void> _openUnit(SolarAssetType type) => _open(FieldSolarUnitRoute(draft: _draft, type: type));

  Future<void> _openForm(String name) async {
    if (_opening) return;
    if (isAssociatedMachinesForm(name)) {
      await _hydration;
      if (!mounted) return;
      if (_draft.associatedMachinesLoading != null) await _draft.associatedMachinesLoading;
      if (!mounted) return;
      if (!_draft.associatedMachinesAvailable) {
        showFieldToast(context, title: context.ui(SolarText.machinesUnavailable), tone: FieldTone.warning);
        unawaited(associatedMachineBomRepository.load(_draft).then((_) {
          if (mounted) setState(() {});
        }));
        return;
      }
    }
    await _open(FieldSolarFormRoute(draft: _draft, schemaName: name, readOnly: _ro));
    if (_ro) return;
    // Old summary: BOM answers feed the unit types' make and capacity.
    installationDraftRepository.applyBomDerivedValues(_draft);
    if (mounted) setState(() {});
  }

  void _openPhotos() => _open(FieldSolarPhotosRoute(draft: _draft));

  void _openSend() {
    if (!solarCanSend(_draft)) {
      showFieldToast(
        context,
        title: context.ui(SolarText.finishFirst),
        body: context.uiArgs(SolarText.stillOpen, {'steps': solarOpenSteps(context, _draft).join(', ')}),
        tone: FieldTone.warning,
      );
      return;
    }
    _open(FieldSolarSendRoute(draft: _draft));
  }

  FieldReportStep _step(String title, String subtitle, FieldReportStepState state, VoidCallback onTap) {
    if (_ro) {
      return FieldReportStep(
          title: title,
          subtitle: subtitle,
          state: FieldReportStepState.done,
          stateLabel: context.ui(ReportText.view),
          onTap: onTap);
    }
    final label = switch (state) {
      FieldReportStepState.done => ReportText.done,
      FieldReportStepState.locked => ReportText.locked,
      FieldReportStepState.inProgress => ReportText.inProgress,
      _ => ReportText.notStarted,
    };
    return FieldReportStep(title: title, subtitle: subtitle, state: state, stateLabel: context.ui(label), onTap: onTap);
  }

  bool get _rework => _draft.mode == SolarWorkflowMode.resubmission;
  bool get _ro => _draft.isReadOnly;

  /// The reviewer's reasons for a step, as one line under its name.
  String? _reasonLine(List<WorkflowComment> reasons) => !_rework || reasons.isEmpty
      ? null
      : [for (var i = 0; i < reasons.length; i++) amcReasonText(context, reasons[i], i)].join(' · ');

  List<WorkflowComment> get _photoReasons => _rework
      ? _draft.rejectionComments
          .where((c) => (c.assetType ?? '').trim().toUpperCase().startsWith('INSTALLATION_IMAGE_'))
          .toList()
      : const [];

  String _unitSub(SolarAssetType type) {
    final reason = _reasonLine(_draft.rejectionCommentsFor(type));
    if (reason != null) return reason;
    final n = _draft.countFor(type);
    if (n == 0) return context.ui(SolarText.unitsNone);
    return n == 1 ? context.ui(SolarText.unitsOne) : context.uiArgs(SolarText.unitsN, {'n': n});
  }

  List<FieldReportStep> _steps() {
    final d = _draft;
    return [
      for (final type in d.applicableTypes)
        _step(
          context.ui(solarUnitLabel(type)),
          _unitSub(type),
          d.completeFor(type)
              ? FieldReportStepState.done
              : d.countFor(type) > 0
                  ? FieldReportStepState.inProgress
                  : FieldReportStepState.notStarted,
          () => _openUnit(type),
        ),
      for (final name in d.bomFormNames)
        if (isAssociatedMachinesForm(name))
          FieldReportStep(
            title: context.ui(SolarText.machines),
            subtitle: context.ui(SolarText.machinesSub),
            state: FieldReportStepState.done,
            stateLabel: context.ui(ReportText.view),
            onTap: () => _openForm(name),
          )
        else
          _step(
            context.ui(solarFormLabel(name)),
            context.ui(SolarText.formSub),
            SolarInstallationDraft.trackedFormSection(name) != null && solarFormDone(d, name)
                ? FieldReportStepState.done
                : FieldReportStepState.notStarted,
            () => _openForm(name),
          ),
      _step(
        context.ui(SolarText.photos),
        _reasonLine(_photoReasons) ?? context.ui(SolarText.photosSub),
        solarPhotosDone(d)
            ? FieldReportStepState.done
            : d.installationMedia.values.any((f) => f.isNotEmpty)
                ? FieldReportStepState.inProgress
                : FieldReportStepState.notStarted,
        _openPhotos,
      ),
      if (!_ro)
      _step(
        context.ui(SolarText.send),
        context.ui(SolarText.sendSub),
        solarCanSend(d) ? FieldReportStepState.notStarted : FieldReportStepState.locked,
        _openSend,
      ),
    ];
  }

  Widget? _banner() {
    final notes = [
      if (_draft.bomFormNames.isEmpty && !_ro) context.ui(SolarText.noForms),
      if (!_ro)
      for (final label in solarInvalidDropdowns(_draft))
        '${context.ui(UiText(label, label))}: ${context.ui(SolarText.selectAvailable)}',
    ];
    final others = _rework
        ? _draft.otherRejectionComments
            .where((c) => !(c.assetType ?? '').trim().toUpperCase().startsWith('INSTALLATION_IMAGE_'))
            .toList()
        : const <WorkflowComment>[];
    final docs = _ro ? _draft.workflow.workflow?.documents ?? const <Map<String, dynamic>>[] : const <Map<String, dynamic>>[];
    if (notes.isEmpty && !_rework && workflowReportMedia(docs).isEmpty) return null;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (_ro) ...[
        ReportDocuments(key: const ValueKey('solar-report-documents'), documents: docs, title: context.ui(ReportText.documents)),
        if (notes.isNotEmpty) const SizedBox(height: FieldSpace.s2),
      ],
      if (_rework) ...[
        ReportRejectedBanner(workflow: _draft.workflow, reasons: others),
        if (notes.isNotEmpty) const SizedBox(height: FieldSpace.s2),
      ],
      for (var i = 0; i < notes.length; i++) ...[
        if (i > 0) const SizedBox(height: FieldSpace.s2),
        FieldNotice(notes[i], tone: FieldTone.warning),
      ],
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final steps = _loading ? const <FieldReportStep>[] : _steps();
    final done = steps.where((s) => s.state == FieldReportStepState.done).length;
    final wf = _draft.workflow;
    final locality = wf.facilityLocality;
    final place = [locality.district, locality.block].where((e) => e.isNotEmpty).join(', ');
    return FieldReportHubScreen(
      header: appHeader(context),
      title: context.ui(SolarText.title),
      onBack: () => context.router.maybePop(),
      backLabel: context.ui(ShellText.back),
      name: _draft.facilityName,
      subtitle: [context.ui(InstallationsText.solar), place].where((e) => e.trim().isNotEmpty).join(' · '),
      notice: _ro ? null : context.ui(SolarText.saved),
      banner: _loading ? null : _banner(),
      progressCaption: context.uiArgs(ReportText.stepsDone, {'n': done, 'm': steps.length}),
      steps: steps,
      onLockedTap: _openSend,
      loading: _loading,
      onRefresh: _load,
      bottomNav: appBottomNav(context, AppNavTab.installations),
    );
  }
}
