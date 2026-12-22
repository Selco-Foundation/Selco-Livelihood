import 'dart:async';
import 'dart:io';

import 'package:field_ui/field_ui.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/asset_submission/asset_submission.dart';
import '../../model/solar_installation_draft.dart';
import '../../repositories/installation_cache_repo.dart';
import '../../repositories/installation_draft_repository.dart';
import '../../repositories/pending_submission_repository.dart';
import '../../router/app_router.dart';
import '../../utils/document_metadata.dart';
import '../i18n/shell_text.dart';
import '../i18n/solar_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_header.dart';
import '../shell/bottom_nav.dart';
import 'file_viewer_page.dart';
import 'report_code_card.dart';
import 'send_result.dart';
import 'solar_report_data.dart';

/// Picks the completion report files (old summary's uploader: PDF or
/// image, several). Swappable in tests.
Future<List<PlatformFile>> Function() pickCompletionFiles = () async =>
    (await FilePicker.platform.pickFiles(
      allowMultiple: true,
      type: FileType.custom,
      allowedExtensions: const ['pdf', 'jpg', 'jpeg', 'png'],
    ))
        ?.files ??
    const <PlatformFile>[];

/// I5 Invoice and Send: the bottom card of the old summary on its own page.
/// Installation Completion Report files (optional, as before), the
/// manufacturer invoice number, the end user code (request, enter, verify,
/// resend) and Submit / Save Draft. Verifying the code sends the report at
/// once, as the old summary did; sending shows [FieldSendingView] over the
/// page, then [FieldReportSentPage].
///
/// The code is a free-length number field like the old one: the design's
/// 4 boxes wait until the code's length is confirmed.
@RoutePage(name: 'FieldSolarSendRoute')
class FieldSolarSendPage extends StatefulWidget {
  const FieldSolarSendPage({super.key, required this.draft});

  final SolarInstallationDraft draft;

  @override
  State<FieldSolarSendPage> createState() => _FieldSolarSendPageState();
}

class _FieldSolarSendPageState extends State<FieldSolarSendPage> {
  final _invoice = TextEditingController();
  bool _verified = false;
  bool _picking = false;

  /// Submit or Save Draft is running: a second tap does nothing.
  bool _starting = false;
  SolarInstallationDraft get _draft => widget.draft;

  @override
  void initState() {
    super.initState();
    _invoice.text = _draft.invoiceNumber ?? '';
  }

  @override
  void dispose() {
    _invoice.dispose();
    super.dispose();
  }

  void _toast(String text, {FieldTone tone = FieldTone.info}) => showFieldToast(context, title: text, tone: tone);

  Future<void> _pickFiles() async {
    if (_picking) return;
    setState(() => _picking = true);
    try {
      final picked = await pickCompletionFiles();
      if (!mounted || picked.isEmpty) return;
      final files = [
        ..._draft.completionReportFiles,
        for (final f in picked)
          if (f.path != null)
            SolarFileRef(
              name: f.name,
              path: f.path!,
              kind: f.extension?.toLowerCase() == 'pdf' ? SolarFileKind.pdf : SolarFileKind.image,
            ),
      ];
      await _saveFiles(files);
    } catch (_) {
      if (mounted) _toast(context.ui(SolarText.pickerError), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _picking = false);
    }
  }

  /// Old summary's `onFilesSelected`: every file gets its document type,
  /// id and location, and is copied into the app's folder.
  Future<void> _saveFiles(List<SolarFileRef> files) async {
    final persisted = <SolarFileRef>[];
    for (var i = 0; i < files.length; i++) {
      persisted.add(await installationCacheRepository.persistMediaRef(
        commitDocumentMetadata(
          context,
          files[i],
          documentType: 'INSTALLATION_COMPLETION_REPORT',
          uidPrefix: 'INSTALLATION-REPORT-${files[i].kind.name.toUpperCase()}',
        ),
        '${_draft.cacheKey}-completion-$i',
      ));
    }
    if (!mounted) return;
    setState(() => _draft.completionReportFiles
      ..clear()
      ..addAll(persisted));
    installationDraftRepository.saveSolarSoon(_draft);
  }

  void _removeFile(int index) {
    final files = List.of(_draft.completionReportFiles)..removeAt(index);
    unawaited(_saveFiles(files));
  }

  Future<void> _send({bool persistOtpApproval = false, bool preserveExistingPayload = true}) async {
    if (_starting) return;
    if (!_verified) {
      _toast(context.ui(SolarText.verifyFirst), tone: FieldTone.warning);
      return;
    }
    _starting = true;
    try {
      await startSolarSubmission(
        context,
        _draft,
        persistOtpApproval: persistOtpApproval,
        preserveExistingPayload: preserveExistingPayload,
      );
    } finally {
      _starting = false;
    }
  }

  /// Old summary "Save Draft": the report waits on this phone under Pending
  /// approval (code not given yet); back to the hub with a "Saved" message.
  Future<void> _saveDraft() async {
    if (_starting) return;
    _starting = true;
    try {
      refreshSolarDocumentLocations(context, _draft);
      if (!_draft.allDocumentsMetadataComplete) return;
      await installationDraftRepository.saveSolar(_draft);
      await pendingSubmissionRepository.saveDraft(_draft.workflow, workflowMode: _draft.mode.name);
      if (!mounted) return;
      refreshSolarCounts(context);
      // Old "Saved" page, as a message; its Next went back to the report.
      showFieldToast(context,
          title: context.ui(SolarText.draftSaved), body: context.ui(SolarText.draftSavedBody), tone: FieldTone.success);
      if (!backToSolarHub(context.router)) await context.router.maybePop();
    } finally {
      _starting = false;
    }
  }

  FieldPhotoItem _item(SolarFileRef f) {
    final local = f.localPath ?? f.path;
    final image = f.kind == SolarFileKind.image && !f.isRemote && File(local).existsSync();
    return image
        ? FieldPhotoItem(image: FileImage(File(local)), name: f.name)
        : FieldPhotoItem.file(name: f.name, icon: FieldIcons.fileText);
  }

  Widget _body() {
    final files = _draft.completionReportFiles;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      FieldPageTitle(
        context.ui(SolarText.send),
        onBack: () => context.router.maybePop(),
        backLabel: context.ui(ShellText.back),
      ),
      const SizedBox(height: FieldSpace.s1),
      Text(_draft.facilityName, style: FieldText.body9.copyWith(color: FieldColors.textSecondary)),
      const SizedBox(height: FieldSpace.s4),
      FieldSectionCard(
        key: const ValueKey('solar-completion-card'),
        icon: FieldIcons.fileText,
        title: context.ui(SolarText.completion),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(context.ui(SolarText.completionHelp), style: FieldText.body9.copyWith(color: FieldColors.textSecondary)),
          const SizedBox(height: FieldSpace.s3),
          FieldPhotoField(
            key: const ValueKey('solar-completion-files'),
            label: context.ui(SolarText.upload),
            required: false,
            photos: [for (final f in files) _item(f)],
            busy: _picking,
            onAdd: _verified ? null : _pickFiles,
            onRemove: _verified ? null : _removeFile,
            onOpen: (i) => openReportPhoto(context, path: files[i].localPath ?? files[i].path, name: files[i].name, kind: files[i].kind.name),
            addText: context.ui(SolarText.addFile),
            addLabel: context.ui(SolarText.addFile),
            removeLabel: context.ui(SolarText.removeFile),
          ),
          const SizedBox(height: FieldSpace.s4),
          FieldInput(
            key: const ValueKey('solar-invoice-number'),
            label: context.ui(SolarText.invoiceNumber),
            controller: _invoice,
            onChanged: (v) {
              _draft.invoiceNumber = v;
              installationDraftRepository.saveSolarSoon(_draft);
            },
          ),
        ]),
      ),
      const SizedBox(height: FieldSpace.s4),
      ReportCodeCard(
        workflow: _draft.workflow,
        workflowMode: _draft.mode.name,
        keyPrefix: 'solar',
        onRequested: () => refreshSolarCounts(context),
        onVerifiedChanged: (v) => setState(() => _verified = v),
        onVerified: () async {
          refreshSolarCounts(context);
          await _send(persistOtpApproval: true, preserveExistingPayload: false);
        },
      ),
      const SizedBox(height: FieldSpace.s6),
      FieldButton(
        key: const ValueKey('solar-send-submit'),
        label: context.ui(_draft.mode == SolarWorkflowMode.resubmission ? SolarText.resubmit : SolarText.submit),
        fullWidth: true,
        onPressed: () => _send(),
      ),
      const SizedBox(height: FieldSpace.s3),
      FieldButton.secondary(
        key: const ValueKey('solar-send-save-draft'),
        label: context.ui(SolarText.saveDraft),
        fullWidth: true,
        onPressed: _saveDraft,
      ),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    observeDocumentLocation(context);
    return BlocConsumer<AssetSubmissionBloc, AssetSubmissionState>(
      listener: (context, state) {
        if (state is AssetSubmissionSuccess) {
          context.read<AssetSubmissionBloc>().add(const DismissSubmission());
          context.router.push(const FieldReportSentRoute());
        }
      },
      builder: (context, state) => Stack(children: [
        FieldPageScaffold(
          header: appHeader(context),
          bottomNav: appBottomNav(context, AppNavTab.installations),
          body: _body(),
        ),
        FieldSendingView(
          progress: switch (state) {
            AssetSubmissionInProgress(:final progress) => progress,
            AssetSubmissionFailure(:final progress) => progress,
            _ => null,
          },
          onRetry: () => unawaited(_send()),
          onClose: () => context.read<AssetSubmissionBloc>().add(const DismissSubmission()),
        ),
      ]),
    );
  }
}
