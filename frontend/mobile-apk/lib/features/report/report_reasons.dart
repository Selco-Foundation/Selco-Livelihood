import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/solar_installation_draft.dart';
import '../../widgets/workflow_report_documents.dart' show workflowReportMedia;
import '../amc/amc_report_data.dart' show amcReasonSection, amcReasonText;
import '../i18n/amc_text.dart';
import '../i18n/report_text.dart';
import '../i18n/ui_text.dart';
import 'file_viewer_page.dart';

/// When the report was sent back: the workflow's last change (the date the
/// Rejected card shows).
DateTime? rejectedAt(ActivityFacilityWorkflow wf) {
  final ms = wf.workflow?.auditDetails?.lastModifiedTime;
  return ms == null || ms <= 0 ? null : DateTime.fromMillisecondsSinceEpoch(ms);
}

/// The reviewer's reasons as the old rejection panel listed them (section,
/// reason, reviewer's note), in a card.
class ReportReasons extends StatelessWidget {
  const ReportReasons({super.key, required this.reasons, this.title});

  final List<WorkflowComment> reasons;

  /// Heading; null for the plain "Rejection reasons".
  final String? title;

  @override
  Widget build(BuildContext context) {
    return FieldCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        FieldSectionHeading(title ?? context.ui(AmcText.reasonsTitle)),
        const SizedBox(height: FieldSpace.s2),
        for (var i = 0; i < reasons.length; i++) ...[
          if (i > 0) const SizedBox(height: FieldSpace.s4),
          if (amcReasonSection(reasons[i]) case final section?)
            Text(section, style: FieldText.caption.copyWith(color: FieldColors.textSecondary)),
          Text(amcReasonText(context, reasons[i], i), style: FieldText.body8),
          if (reasons[i].details.isNotEmpty) ...[
            const SizedBox(height: FieldSpace.s1),
            FieldReviewerNote(reasons[i].details, label: context.ui(ReportText.reviewer)),
          ],
        ],
      ]),
    );
  }
}

/// Top of a rejected report: "Rejected on <date>" and, when the reviewer
/// left any, the reasons not tied to one step ([reasons]).
class ReportRejectedBanner extends StatelessWidget {
  const ReportRejectedBanner({super.key, required this.workflow, required this.reasons});

  final ActivityFacilityWorkflow workflow;
  final List<WorkflowComment> reasons;

  @override
  Widget build(BuildContext context) {
    final date = rejectedAt(workflow);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      FieldStatusNote(
        title: date == null
            ? context.ui(AmcText.rejectedTitle)
            : context.uiArgs(ReportText.rejectedOn, {'date': fieldDateText(date.toLocal())}),
        body: context.ui(AmcText.rejectedBody),
      ),
      if (reasons.isNotEmpty) ...[
        const SizedBox(height: FieldSpace.s2),
        ReportReasons(key: const ValueKey('report-rejection-reasons'), reasons: reasons),
      ],
    ]);
  }
}

/// The report files the reviewer sees (old `WorkflowReportDocuments`:
/// Installation Report BOM and Completion Report), view only.
class ReportDocuments extends StatelessWidget {
  const ReportDocuments({super.key, required this.documents, required this.title});

  final List<Map<String, dynamic>> documents;
  final String title;

  @override
  Widget build(BuildContext context) {
    final files = workflowReportMedia(documents);
    if (files.isEmpty) return const SizedBox.shrink();
    return FieldCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        FieldSectionHeading(title),
        const SizedBox(height: FieldSpace.s2),
        FieldFileList(
          files: [
            for (final f in files)
              FieldPhotoItem.file(name: f.name, icon: f.kind == SolarFileKind.pdf ? FieldIcons.fileText : FieldIcons.file),
          ],
          onOpen: (i) => openReportPhoto(context, path: files[i].path, name: files[i].name, kind: files[i].kind.name),
        ),
      ]),
    );
  }
}
