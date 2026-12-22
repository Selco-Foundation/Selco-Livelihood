import 'dart:async';
import 'dart:io';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/activity_facility_counts/activity_facility_counts.dart';
import '../../blocs/asset_submission/asset_submission.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/facility_report.dart';
import '../../model/installation_progress.dart';
import '../../model/mdms/common_masters.dart';
import '../../model/solar_installation_draft.dart';
import '../../repositories/asset_mdms_repository.dart';
import '../../repositories/asset_repository.dart';
import '../../repositories/installation_cache_repo.dart';
import '../../repositories/pending_submission_repository.dart';
import '../../router/app_router.dart';
import '../../utils/document_metadata.dart';
import '../../utils/submission_payload.dart';
import '../../utils/workflow_status.dart';
import '../i18n/machine_text.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/solar_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_header.dart';
import '../shell/bottom_nav.dart';
import 'file_viewer_page.dart';
import 'report_code_card.dart';
import 'report_photo.dart';
import 'report_reasons.dart';
import 'send_result.dart';
import 'solar_unit_page.dart' show pickUnitVideo;

/// Loads the machine form schema from MDMS; tests set their own.
Future<MachineFormSchema?> Function() loadMachineFormSchema = () async {
  await assetMdmsRepository.load();
  return assetMdmsRepository.machineFormSchema;
};

/// Finds the machine's asset (rejected reports, to bring back what was sent);
/// tests set their own.
Future<List<Map<String, dynamic>>> Function(String key) searchMachineAsset =
    (key) async => (await assetRepository.search(key)).map((a) => Map<String, dynamic>.from(a)).toList();

/// What was typed on this phone earlier (old `machine-draft` cache); tests
/// set their own.
Future<dynamic> Function(String key) readMachineDraft =
    (key) => installationCacheRepository.getJson('machine-draft', key);

/// I7: the machine report on one page (old `MachineFormPage`): the MDMS
/// machine form's fields (text, number, yes/no, photos, videos), the end
/// user code and Submit / Save Draft. Everything typed is kept on this phone
/// (the old `machine-draft` cache, same shape) as it changes.
@RoutePage(name: 'FieldMachineReportRoute')
class FieldMachineReportPage extends StatefulWidget {
  const FieldMachineReportPage({super.key, required this.workflow, this.readOnly = false});

  final ActivityFacilityWorkflow workflow;

  /// Sent report (Pending approval / Approved, I9): shown, not editable, no
  /// code or send (old read-only form).
  final bool readOnly;

  @override
  State<FieldMachineReportPage> createState() => _FieldMachineReportPageState();
}

class _FieldMachineReportPageState extends State<FieldMachineReportPage> {
  final Map<String, TextEditingController> _text = {};
  final Map<String, bool> _flags = {};
  final Map<String, List<SolarFileRef>> _media = {};

  /// Ids freed by a removal, reused by the next pick of the same field so a
  /// replaced photo goes out as an update (old form's `_freedDocumentIds`).
  final Map<String, List<String>> _freedIds = {};
  String? _assetId;
  MachineFormSchema? _schema;
  bool _loading = true;
  bool _verified = false;
  bool _checked = false;
  bool _starting = false;
  String? _busy;
  Future<void> _pendingSave = Future.value();

  ActivityFacilityWorkflow get _wf => widget.workflow;
  bool get _ro => widget.readOnly;
  String get _cacheKey => _wf.activityFacilityCacheKey;
  List<MachineFormField> get _fields => _schema?.fields ?? const [];

  String get _mode {
    final status = (_wf.workflow?.state ?? _wf.status ?? _wf.activityFacility.status ?? '').trim().toUpperCase();
    return status == FacilityInstallationStatus.rejectedByQcSpoc ? 'resubmission' : 'newReport';
  }

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    for (final c in _text.values) {
      c.dispose();
    }
    super.dispose();
  }

  TextEditingController _controller(String name) => _text.putIfAbsent(name, TextEditingController.new);

  Future<void> _load() async {
    setState(() => _loading = true);
    MachineFormSchema? schema;
    try {
      schema = await loadMachineFormSchema();
    } catch (_) {
      schema = null;
    }
    if (!mounted) return;
    _schema = schema;
    for (final f in _fields) {
      if (f.type == 'boolean') _flags[f.fieldName] = f.defaultValue == true;
    }
    // Old `_seed` from the BOM: capacity is never taken from the BOM.
    _seed(_wf.activityFacility.billOfMaterial?.data ?? _wf.activityFacility.additionalDetails?.bom ?? const {},
        includeCapacity: false);
    await _loadSaved();
    if (mounted) setState(() => _loading = false);
  }

  void _seed(Map<String, dynamic> values, {bool includeCapacity = true}) {
    // The old form's other names for its fixed fields.
    const aliases = {
      'poNumber': ['poNumber', 'po_number', 'purchase_order_number'],
      'serialNumber': ['serialNumber', 'serial_number'],
      'invoiceNumber': ['invoiceNumber', 'manufacturerInvoiceNumber'],
      'warrantyDuration': ['warrantyDuration', 'warrantyYears', 'warranty'],
    };
    for (final f in _fields) {
      if (f.isMedia) continue;
      if (f.type == 'boolean') {
        if (values[f.fieldName] is bool) _flags[f.fieldName] = values[f.fieldName] as bool;
        continue;
      }
      if (f.fieldName == 'capacity' && !includeCapacity) continue;
      final value = (aliases[f.fieldName] ?? [f.fieldName]).map((k) => values[k]).firstWhere(
            (v) => v != null && v.toString().trim().isNotEmpty,
            orElse: () => null,
          );
      if (value != null) _controller(f.fieldName).text = value.toString();
    }
  }

  /// Old `_loadDraft`: a rejected report first brings back the sent asset,
  /// then what was typed on this phone wins.
  Future<void> _loadSaved() async {
    if ((_ro || _mode == 'resubmission') && _cacheKey.isNotEmpty) {
      final assets = await searchMachineAsset(_cacheKey);
      if (assets.isNotEmpty) {
        final asset = assets.first;
        _assetId = (asset['assetId'] ?? asset['assetID'])?.toString();
        final details = <String, dynamic>{
          if (asset['additionalDetails'] is Map) ...Map<String, dynamic>.from(asset['additionalDetails'] as Map),
          if (asset['assetDetails'] is Map) ...Map<String, dynamic>.from(asset['assetDetails'] as Map),
          for (final f in _fields)
            if (asset[f.fieldName] != null) f.fieldName: asset[f.fieldName],
        };
        details['serialNumber'] ??= asset['serialNumber'];
        details['warrantyDuration'] ??= asset['warrantyDurationYears'];
        _seed(details);
        _loadDocuments(asset['documents']);
      }
    }
    // Old form: a sent report shows what the server has, not the phone's copy.
    if (_ro) return;
    final cached = await readMachineDraft(_cacheKey);
    if (cached is! Map) return;
    final values = Map<String, dynamic>.from(cached);
    _seed(values);
    _assetId ??= values['assetId']?.toString();
    final media = values['media'] is Map ? Map<String, dynamic>.from(values['media'] as Map) : const <String, dynamic>{};
    for (final f in _fields) {
      if (!f.isMedia || media[f.fieldName] is! List) continue;
      // An older cache entry may lack the server's document id: take it
      // from the asset's own copy of the same file.
      final fromServer = _media[f.fieldName] ?? const <SolarFileRef>[];
      _media[f.fieldName] = (media[f.fieldName] as List).whereType<Map>().map((raw) {
        var file = SolarFileRef.fromJson(Map<String, dynamic>.from(raw)).copyWith(displayTitle: f.title);
        if (file.id?.trim().isNotEmpty != true) {
          final match = fromServer
              .where((s) => s.remoteId?.isNotEmpty == true && s.remoteId == file.remoteId)
              .firstOrNull;
          if (match?.id?.trim().isNotEmpty == true) file = file.copyWith(id: match!.id);
        }
        return file;
      }).toList();
    }
  }

  void _loadDocuments(dynamic value) {
    for (final raw in (value as List<dynamic>? ?? const []).whereType<Map>()) {
      final d = Map<String, dynamic>.from(raw);
      final type = (d['documentType'] ?? d['type'] ?? '').toString();
      final field = _fields.where((f) => f.isMedia && f.fieldName == type).firstOrNull;
      final id = (d['fileStoreId'] ?? d['fileStore'] ?? '').toString();
      if (field == null || id.isEmpty) continue;
      final bucket = _media.putIfAbsent(field.fieldName, () => []);
      if (bucket.any((m) => m.path == id || (d['id'] != null && m.id == d['id'].toString()))) continue;
      bucket.add(SolarFileRef(
        name: (d['fileName'] ?? d['name'] ?? type).toString(),
        path: id,
        remoteId: id,
        displayTitle: field.title,
        documentType: type,
        kind: field.type == 'video' ? SolarFileKind.video : SolarFileKind.image,
        id: d['id']?.toString(),
        documentUid: d['documentUid']?.toString(),
        status: d['status']?.toString() ?? 'ACTIVE',
        additionalDetails: d['additionalDetails'] is Map ? Map<String, dynamic>.from(d['additionalDetails'] as Map) : null,
        geoLocation: d['geoLocation'] is Map ? Map<String, dynamic>.from(d['geoLocation'] as Map) : null,
      ));
    }
  }

  Map<String, dynamic> get _values => {
        for (final f in _fields)
          if (!f.isMedia) f.fieldName: f.type == 'boolean' ? (_flags[f.fieldName] ?? false) : _controller(f.fieldName).text.trim(),
      };

  Map<String, List<SolarFileRef>> get _files => {
        for (final f in _fields)
          if (f.isMedia && (_media[f.fieldName]?.isNotEmpty ?? false)) f.fieldName: List.of(_media[f.fieldName]!),
      };

  bool get _complete => machineInstallationProgress(schema: _schema, values: _values, media: _files).canSubmit;

  /// Old `_save`: the same `machine-draft` snapshot, written one after
  /// another so a later edit never lands under an earlier one.
  Future<void> _save() {
    if (_cacheKey.isEmpty) return Future.value();
    final snapshot = <String, dynamic>{
      ..._values,
      if (_assetId?.trim().isNotEmpty == true) 'assetId': _assetId,
      'media': {for (final e in _files.entries) e.key: e.value.map((m) => m.toJson()).toList()},
    };
    _pendingSave = _pendingSave.then((_) => installationCacheRepository.putJson('machine-draft', _cacheKey, snapshot));
    return _pendingSave;
  }

  void _changed() {
    if (_ro) return;
    setState(() {});
    unawaited(_save());
  }

  // ── Media ───────────────────────────────────────────────────────────

  Future<void> _add(MachineFormField f) async {
    if (_busy != null) return;
    final current = _media[f.fieldName] ?? const <SolarFileRef>[];
    if (current.length >= f.requiredCount) return;
    setState(() => _busy = f.fieldName);
    try {
      final video = f.type == 'video';
      final List<String> paths;
      if (video) {
        final one = await pickUnitVideo(context);
        paths = one == null ? const [] : [one];
      } else {
        paths = await pickReportPhotos(context, title: f.title, multiple: f.allowMultiples);
      }
      if (!mounted || paths.isEmpty) return;
      final pool = _freedIds.putIfAbsent(f.fieldName, () => []);
      final committed = [
        for (final p in paths.take(f.requiredCount - current.length))
          commitDocumentMetadata(
            context,
            SolarFileRef(
              name: p.split('/').last,
              path: p,
              kind: video ? SolarFileKind.video : SolarFileKind.image,
              displayTitle: f.title,
              id: pool.isNotEmpty ? pool.removeAt(0) : null,
            ),
            documentType: f.fieldName,
            uidPrefix: 'DOC-MACHINE-${f.fieldName}',
          ),
      ];
      final added = <SolarFileRef>[];
      for (final file in committed) {
        added.add(await installationCacheRepository.persistMediaRef(file, '$_cacheKey-${f.fieldName}-${file.documentUid}'));
      }
      if (!mounted) return;
      _media[f.fieldName] = [...current, ...added];
      _changed();
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(SolarText.videoFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  void _remove(MachineFormField f, int index) {
    final files = List.of(_media[f.fieldName] ?? const <SolarFileRef>[]);
    final removed = files.removeAt(index);
    if (removed.id?.trim().isNotEmpty == true) _freedIds.putIfAbsent(f.fieldName, () => []).add(removed.id!);
    _media[f.fieldName] = files;
    _changed();
  }

  void _refreshLocations() {
    for (final e in _media.entries.toList()) {
      _media[e.key] = e.value.map((m) => m.isRemote ? m : refreshDocumentLocation(context, m)).toList();
    }
  }

  // ── Checks and sending ──────────────────────────────────────────────

  bool _missing(MachineFormField f) {
    if (f.isMedia) {
      final files = _media[f.fieldName] ?? const <SolarFileRef>[];
      return !f.mediaCountComplete(files.length) || !documentsReady(files);
    }
    if (!f.requiredField || f.type == 'boolean') return false;
    return _controller(f.fieldName).text.trim().isEmpty;
  }

  /// Validates on tap (R7): marks what is missing and says so. True when
  /// the report can go.
  bool _check() {
    FocusManager.instance.primaryFocus?.unfocus();
    _refreshLocations();
    if (_complete) return true;
    final open = [for (final f in _fields) if (_missing(f)) f.title];
    setState(() => _checked = true);
    showFieldToast(
      context,
      title: context.ui(SolarText.fixFields),
      body: open.isEmpty ? null : context.uiArgs(SolarText.stillOpen, {'steps': open.join(', ')}),
      tone: FieldTone.warning,
    );
    return false;
  }

  void _refreshCounts() {
    try {
      context.read<ActivityFacilityCountsBloc>().add(const ActivityFacilityCountsEvent.fetch(forceRefresh: true));
    } catch (_) {}
  }

  /// Old `_startSubmission`.
  Future<void> _send({bool persistOtpApproval = false, bool preserveExistingPayload = true}) async {
    if (_starting) return;
    if (!_check()) return;
    if (!_verified) {
      showFieldToast(context, title: context.ui(SolarText.verifyFirst), tone: FieldTone.warning);
      return;
    }
    final id = _wf.activityFacility.id;
    final facilityId = _wf.activityFacility.facilityId;
    if (id == null || facilityId == null) return;
    _starting = true;
    final bloc = context.read<AssetSubmissionBloc>();
    try {
      if (persistOtpApproval) await pendingSubmissionRepository.markOtpVerified(_wf, workflowMode: _mode);
      await _save();
      await installationCacheRepository.ensureSubmissionPayload(
        id,
        () => buildMachineSubmissionPayload(workflow: _wf, values: _values, media: _files, assetId: _assetId),
        preserveExisting: preserveExistingPayload,
      );
      bloc.add(SubmitAll(activityFacilityId: id, facilityId: facilityId));
    } catch (error) {
      bloc.add(SubmissionPreparationFailed(activityFacilityId: id, error: error));
    } finally {
      _starting = false;
    }
  }

  /// Old Save Draft: the report waits on this phone under Pending approval
  /// (code not given yet), then back to the list with a "Saved" message.
  Future<void> _saveDraft() async {
    if (_starting || !_check()) return;
    _starting = true;
    try {
      await _save();
      await pendingSubmissionRepository.saveDraft(_wf, workflowMode: _mode);
      if (!mounted) return;
      _refreshCounts();
      showFieldToast(context,
          title: context.ui(SolarText.draftSaved), body: context.ui(SolarText.draftSavedBody), tone: FieldTone.success);
      await context.router.maybePop();
    } finally {
      _starting = false;
    }
  }

  // ── View ────────────────────────────────────────────────────────────

  FieldPhotoItem _item(SolarFileRef f) {
    final local = f.localPath ?? f.path;
    if (f.kind == SolarFileKind.video) return FieldPhotoItem.file(name: f.name);
    return !f.isRemote && File(local).existsSync()
        ? FieldPhotoItem(image: FileImage(File(local)), name: f.name)
        : FieldPhotoItem.file(name: f.name, icon: FieldIcons.file);
  }

  String? _err(MachineFormField f) => _checked && _missing(f) ? context.ui(SolarText.required) : null;

  Widget _field(MachineFormField f) {
    if (f.type == 'boolean') {
      final value = _flags[f.fieldName] ?? false;
      return Column(
        key: ValueKey('machine-${f.fieldName}'),
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(f.title, style: FieldText.body7),
          Row(children: [
            Expanded(
              child: FieldRadio<bool>(
                key: ValueKey('machine-${f.fieldName}-yes'),
                value: true,
                groupValue: value,
                label: context.ui(MachineText.yes),
                onChanged: _ro
                    ? null
                    : (v) {
                        _flags[f.fieldName] = v;
                        _changed();
                      },
              ),
            ),
            Expanded(
              child: FieldRadio<bool>(
                key: ValueKey('machine-${f.fieldName}-no'),
                value: false,
                groupValue: value,
                label: context.ui(MachineText.no),
                onChanged: _ro
                    ? null
                    : (v) {
                        _flags[f.fieldName] = v;
                        _changed();
                      },
              ),
            ),
          ]),
        ],
      );
    }
    if (f.isMedia) {
      final files = _media[f.fieldName] ?? const <SolarFileRef>[];
      final video = f.type == 'video';
      final add = context.ui(video ? SolarText.uploadVideos : ReportText.addPhoto);
      return FieldPhotoField(
        key: ValueKey('machine-${f.fieldName}'),
        label: f.title,
        required: f.requiredField,
        max: f.requiredCount,
        photos: [for (final m in files) _item(m)],
        busy: _busy == f.fieldName,
        onAdd: _ro || files.length >= f.requiredCount ? null : () => _add(f),
        onRemove: _ro ? null : (i) => _remove(f, i),
        onOpen: (i) => openReportPhoto(context, path: files[i].localPath ?? files[i].path, name: files[i].name, kind: files[i].kind.name),
        // Old form showed how many it needs ("Required: 2").
        addText: f.requiredCount > 1 ? context.uiArgs(MachineText.requiredN, {'n': f.requiredCount}) : add,
        addLabel: add,
        removeLabel: context.ui(ReportText.removePhoto),
        error: _err(f),
      );
    }
    final number = f.type == 'number';
    return FieldInput(
      key: ValueKey('machine-${f.fieldName}'),
      label: f.title,
      required: f.requiredField,
      controller: _controller(f.fieldName),
      keyboardType: number ? TextInputType.number : TextInputType.text,
      inputFormatters: number ? [FilteringTextInputFormatter.digitsOnly] : null,
      error: _err(f),
      enabled: !_ro,
      onChanged: (_) => _changed(),
    );
  }

  Widget _body() {
    final head = [
      FieldPageTitle(
        _schema?.title ?? context.ui(MachineText.title),
        onBack: () => context.router.maybePop(),
        backLabel: context.ui(ShellText.back),
      ),
      const SizedBox(height: FieldSpace.s1),
      Text(_wf.facilityTitle, style: FieldText.body9.copyWith(color: FieldColors.textSecondary)),
      const SizedBox(height: FieldSpace.s4),
    ];
    if (_loading) {
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        ...head,
        const Center(child: FieldSpinner()),
      ]);
    }
    if (_schema == null) {
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        ...head,
        FieldNotice(context.ui(MachineText.unavailable), tone: FieldTone.warning),
        const SizedBox(height: FieldSpace.s4),
        FieldButton.secondary(
          key: const ValueKey('machine-retry'),
          label: context.ui(SolarText.retry),
          onPressed: _load,
        ),
      ]);
    }
    final plain = _fields.where((f) => !f.isMedia).toList();
    final media = _fields.where((f) => f.isMedia).toList();
    Widget card(String key, String icon, UiText title, List<MachineFormField> fields) => FieldSectionCard(
          key: ValueKey(key),
          icon: icon,
          title: context.ui(title),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            for (final f in fields) ...[_field(f), const SizedBox(height: FieldSpace.s4)],
          ]),
        );
    final rework = _mode == 'resubmission';
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      ...head,
      // Rejected report (I8): the old form's rejection panel and report
      // documents; every field stays editable and Resubmit sends it again.
      if (rework) ...[
        ReportRejectedBanner(workflow: _wf, reasons: _wf.latestTransactionComments),
        const SizedBox(height: FieldSpace.s4),
      ],
      if (rework || _ro) ...[
        ReportDocuments(documents: _wf.workflow?.documents ?? const [], title: context.ui(ReportText.documents)),
        const SizedBox(height: FieldSpace.s4),
      ],
      if (plain.isNotEmpty) ...[
        card('machine-details', FieldIcons.fileText, MachineText.details, plain),
        const SizedBox(height: FieldSpace.s4),
      ],
      if (media.isNotEmpty) ...[
        card('machine-media', FieldIcons.camera, MachineText.media, media),
        const SizedBox(height: FieldSpace.s4),
      ],
      if (_ro)
        FieldButton.secondary(
          key: const ValueKey('machine-back'),
          label: context.ui(ShellText.back),
          fullWidth: true,
          onPressed: () => context.router.maybePop(),
        )
      else ...[
      ReportCodeCard(
        workflow: _wf,
        workflowMode: _mode,
        keyPrefix: 'machine',
        // Old form: the code could only be asked for once everything was filled.
        canStart: _check,
        onRequested: _refreshCounts,
        onVerifiedChanged: (v) => setState(() => _verified = v),
        onVerified: () async {
          _refreshCounts();
          await _send(persistOtpApproval: true, preserveExistingPayload: false);
        },
      ),
      const SizedBox(height: FieldSpace.s6),
      FieldButton(
        key: const ValueKey('machine-submit'),
        label: context.ui(rework ? SolarText.resubmit : SolarText.submit),
        fullWidth: true,
        onPressed: () => _send(),
      ),
      const SizedBox(height: FieldSpace.s3),
      FieldButton.secondary(
        key: const ValueKey('machine-save-draft'),
        label: context.ui(SolarText.saveDraft),
        fullWidth: true,
        onPressed: _saveDraft,
      ),
      ],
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
