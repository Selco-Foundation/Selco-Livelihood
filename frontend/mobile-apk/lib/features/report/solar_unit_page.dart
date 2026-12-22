import 'dart:async';
import 'dart:io';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../model/solar_installation_draft.dart';
import '../../pages/digit_scanner_page.dart';
import '../../router/app_router.dart';
import '../../repositories/asset_progress_repo.dart';
import '../../repositories/installation_cache_repo.dart';
import '../../repositories/installation_draft_repository.dart';
import '../../utils/app_permission_gateway.dart';
import '../../utils/document_metadata.dart';
import '../../utils/warranty.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/solar_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_header.dart';
import '../shell/bottom_nav.dart';
import 'file_viewer_page.dart';
import 'report_photo.dart';
import 'report_reasons.dart';
import 'solar_report_data.dart';

/// Reads a unit's serial number (old scanner page, with its manual entry and
/// gallery scan). Swappable in tests.
Future<String?> Function(BuildContext context) scanUnitSerial = (context) => openDigitScanner(context);

/// Takes or picks one video (old video uploader). Swappable in tests.
Future<String?> Function(BuildContext context) pickUnitVideo = _pickVideo;

Future<String?> _pickVideo(BuildContext context) async {
  final source = await showFieldPhotoSourceSheet(
    context,
    title: context.ui(SolarText.uploadVideos),
    cameraText: context.ui(ReportText.takePhoto),
    cameraHint: context.ui(ReportText.takePhotoSub),
    galleryText: context.ui(ReportText.uploadPhoto),
    galleryHint: context.ui(ReportText.uploadPhotoSub),
  );
  if (source == null || !context.mounted) return null;
  try {
    if (source == FieldPhotoSource.camera) {
      final granted = await ensureCameraPermission(context);
      if (!granted) return null;
    }
    final video = await ImagePicker()
        .pickVideo(source: source == FieldPhotoSource.camera ? ImageSource.camera : ImageSource.gallery);
    return video?.path;
  } catch (_) {
    if (context.mounted) showFieldToast(context, title: context.ui(SolarText.videoFailed), tone: FieldTone.error);
    return null;
  }
}

/// I2: one unit type of a solar report on one page, replacing the old chain
/// (count → details → units → media → summary → "Saved"): how many, warranty
/// (start date today, duration from MDMS), make and capacity from the BOM,
/// battery type (batteries), then each unit's serial (scanned) and supporting
/// photo, then the group photos (required) and videos (optional). Same draft
/// fields, file metadata and caching as the old pages. Save checks
/// everything on tap (R7) and goes back to the hub.
@RoutePage(name: 'FieldSolarUnitRoute')
class FieldSolarUnitPage extends StatefulWidget {
  const FieldSolarUnitPage({super.key, required this.draft, required this.type});

  final SolarInstallationDraft draft;
  final SolarAssetType type;

  @override
  State<FieldSolarUnitPage> createState() => _FieldSolarUnitPageState();
}

class _FieldSolarUnitPageState extends State<FieldSolarUnitPage> {
  /// Set once Save was tapped: from then on, missing fields are marked.
  bool _checked = false;
  bool _saving = false;

  /// What is being added right now ('photo-2', 'images', 'videos').
  String? _busy;

  /// Old unit page: ids freed by removing a supporting photo, kept so the
  /// next photo for that unit updates the server's document instead of
  /// adding one.
  final Map<int, String> _freedPhotoIds = {};

  SolarInstallationDraft get _draft => widget.draft;
  SolarAssetType get _type => widget.type;
  SolarAssetDraft get _asset => _draft.assets[_type]!;
  String get _label => context.ui(solarUnitLabel(_type));

  /// Sent report (Pending approval / Approved, I9): everything shown, nothing
  /// editable (old read-only asset summary).
  bool get _ro => _draft.isReadOnly;

  @override
  void initState() {
    super.initState();
    if (_ro) return;
    if (_draft.countFor(_type) == 0) _draft.setCount(_type, 1);
    _reconcile();
  }

  /// Old unit page setup: one entry per unit; every unit takes the type's
  /// capacity from the BOM.
  void _reconcile() {
    _draft.reconcileEntries(_type);
    final capacity = _asset.totalCapacity;
    if (capacity.isEmpty) return;
    for (final entry in _asset.assets) {
      if (entry.capacity.isEmpty) entry.capacity = capacity;
    }
  }

  void _saveSoon() => installationDraftRepository.saveSolarSoon(_draft);

  void _setCount(int n) {
    setState(() {
      _draft.setCount(_type, n);
      _reconcile();
    });
    _saveSoon();
    final id = _draft.workflow.activityFacility.id;
    if (id != null) {
      unawaited(assetProgressRepository.recordStep(activityFacilityId: id, assetType: _type.name, step: 1));
    }
  }

  Future<void> _scan(int index) async {
    if (_busy != null) return;
    final value = await scanUnitSerial(context);
    if (!mounted || value == null || value.trim().isEmpty) return;
    setState(() => _asset.assets[index].serialNumber = value.trim());
    _saveSoon();
  }

  Future<void> _addPhoto(int index) async {
    if (_busy != null) return;
    setState(() => _busy = 'photo-$index');
    try {
      final paths = await pickReportPhotos(context, title: context.ui(SolarText.supportingPhoto));
      if (!mounted || paths.isEmpty) return;
      final entry = _asset.assets[index];
      final path = paths.last;
      final existing = entry.supportingPhoto?.id;
      final previousId = existing?.trim().isNotEmpty == true ? existing : _freedPhotoIds.remove(index);
      var file = SolarFileRef(name: path.split('/').last, path: path, kind: SolarFileKind.image);
      if (previousId?.trim().isNotEmpty == true) file = file.copyWith(id: previousId);
      final persisted = await installationCacheRepository.persistMediaRef(
        commitDocumentMetadata(context, file,
            documentType: 'ASSET', uidPrefix: 'DOC-${_type.name.toUpperCase()}-IMAGE'),
        '${_draft.cacheKey}-${_type.name}-$index-support',
      );
      if (!mounted) return;
      setState(() => entry.supportingPhoto = persisted);
      await installationDraftRepository.saveSolar(_draft);
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Future<void> _removePhoto(int index) async {
    final entry = _asset.assets[index];
    final id = entry.supportingPhoto?.id;
    if (id?.trim().isNotEmpty == true) _freedPhotoIds[index] = id!;
    setState(() => entry.supportingPhoto = null);
    await installationDraftRepository.saveSolar(_draft);
  }

  /// Old media page: the whole list is stored again after each change, with
  /// the old document types and ids.
  Future<void> _storeGroup(List<SolarFileRef> files, {required bool video}) async {
    final kind = video ? 'video' : 'image';
    final persisted = <SolarFileRef>[];
    for (var i = 0; i < files.length; i++) {
      persisted.add(await installationCacheRepository.persistMediaRef(
        commitDocumentMetadata(
          context,
          files[i],
          documentType: '${_type.name}-$kind',
          uidPrefix: 'DOC-${_type.name.toUpperCase()}-${kind.toUpperCase()}',
        ),
        '${_draft.cacheKey}-${_type.name}-$kind-$i',
      ));
    }
    if (!mounted) return;
    final target = video ? _asset.videos : _asset.images;
    setState(() => target
      ..clear()
      ..addAll(persisted));
    _saveSoon();
  }

  Future<void> _addImages() async {
    if (_busy != null) return;
    setState(() => _busy = 'images');
    try {
      final paths = await pickReportPhotos(context, title: _label, multiple: true);
      if (!mounted || paths.isEmpty) return;
      await _storeGroup([
        ..._asset.images,
        for (final p in paths) SolarFileRef(name: p.split('/').last, path: p, kind: SolarFileKind.image),
      ], video: false);
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Future<void> _addVideo() async {
    if (_busy != null) return;
    setState(() => _busy = 'videos');
    try {
      final path = await pickUnitVideo(context);
      if (!mounted || path == null) return;
      await _storeGroup([
        ..._asset.videos,
        SolarFileRef(name: path.split('/').last, path: path, kind: SolarFileKind.video),
      ], video: true);
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  void _removeGroup(int index, {required bool video}) {
    final files = List.of(video ? _asset.videos : _asset.images)..removeAt(index);
    unawaited(_storeGroup(files, video: video));
  }

  /// What still blocks this unit type (old Next buttons' checks).
  List<String> _missing() {
    final warranties = _draft.warrantiesFor(_type);
    return [
      if (!warranties.contains(_asset.warrantyDuration)) context.ui(SolarText.warrantyDuration),
      if (_asset.selectedBrandCode?.trim().isNotEmpty != true) context.ui(SolarText.make),
      if (_asset.totalCapacity.trim().isEmpty) context.ui(SolarText.capacity),
      for (var i = 0; i < _asset.assets.length; i++)
        if (!_asset.entryComplete(_asset.assets[i])) _unitName(i),
      if (_asset.images.isEmpty) context.ui(SolarText.images),
    ];
  }

  String _unitName(int i) => context.uiArgs(SolarText.unitN, {'unit': _draft.labelFor(_type), 'n': i + 1});

  Future<void> _save() async {
    if (_saving) return;
    refreshSolarDocumentLocations(context, _draft);
    final missing = _missing();
    if (missing.isNotEmpty || !_draft.completeFor(_type)) {
      setState(() => _checked = true);
      showFieldToast(
        context,
        title: context.ui(SolarText.fixFields),
        body: context.uiArgs(SolarText.stillOpen, {'steps': missing.join(', ')}),
        tone: FieldTone.warning,
      );
      return;
    }
    setState(() => _saving = true);
    try {
      await installationDraftRepository.saveSolar(_draft);
      final id = _draft.workflow.activityFacility.id;
      if (id != null) {
        unawaited(assetProgressRepository.recordStep(activityFacilityId: id, assetType: _type.name, step: 4));
      }
    } catch (_) {
      if (mounted) {
        setState(() => _saving = false);
        showFieldToast(context, title: context.ui(SolarText.saveFailed), tone: FieldTone.error);
      }
      return;
    }
    if (!mounted) return;
    showFieldToast(context, title: context.uiArgs(SolarText.unitSaved, {'page': _label}), tone: FieldTone.success);
    await context.router.maybePop();
  }

  String? _err(bool missing) => _checked && missing ? context.ui(SolarText.required) : null;

  FieldPhotoItem _item(SolarFileRef f) {
    final local = f.localPath ?? f.path;
    if (f.kind == SolarFileKind.video) return FieldPhotoItem.file(name: f.name);
    final exists = !f.isRemote && File(local).existsSync();
    return exists ? FieldPhotoItem(image: FileImage(File(local)), name: f.name) : FieldPhotoItem.file(name: f.name, icon: FieldIcons.file);
  }

  void _open(SolarFileRef f) => openReportPhoto(context, path: f.localPath ?? f.path, name: f.name, kind: f.kind.name);

  Widget _detailsCard() {
    final warranties = _draft.warrantiesFor(_type);
    final batteryType = _asset.assets.isEmpty ? '' : _asset.assets.first.batteryType;
    final staleWarranty = _asset.warrantyDuration.isNotEmpty && !warranties.contains(_asset.warrantyDuration);
    return FieldSectionCard(
      key: const ValueKey('solar-unit-details'),
      icon: _type == SolarAssetType.battery ? FieldIcons.battery : FieldIcons.zap,
      title: '$_label ${context.ui(SolarText.details)}',
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        FieldCountStepper(
          key: const ValueKey('solar-unit-count'),
          label: context.ui(_howMany()),
          value: _draft.countFor(_type),
          onChanged: _ro ? null : _setCount,
        ),
        const SizedBox(height: FieldSpace.s4),
        FieldKeyValues([
          (context.ui(SolarText.warrantyStart), warrantyStartDateDisplay()),
          (context.ui(SolarText.make), _asset.selectedBrandCode ?? ''),
          (context.ui(SolarText.capacity), _asset.totalCapacity),
        ]),
        const SizedBox(height: FieldSpace.s4),
        FieldDropdown<String>(
          key: const ValueKey('solar-unit-warranty'),
          label: context.ui(SolarText.warrantyDuration),
          required: true,
          placeholder: context.ui(SolarText.warrantyDuration),
          value: warranties.contains(_asset.warrantyDuration) ? _asset.warrantyDuration : null,
          options: [for (final w in warranties) FieldOption(w, parseWarrantyYears(w).toString())],
          error: staleWarranty
              ? context.ui(SolarText.selectAvailable)
              : _err(!warranties.contains(_asset.warrantyDuration)),
          onChanged: _ro
              ? null
              : (v) {
                  setState(() => _asset.warrantyDuration = v);
                  _saveSoon();
                },
        ),
        if (_type == SolarAssetType.battery) ...[
          const SizedBox(height: FieldSpace.s4),
          FieldDropdown<String>(
            key: const ValueKey('solar-unit-battery-type'),
            label: '$_label ${context.ui(SolarText.type)}',
            required: true,
            placeholder: context.ui(SolarText.type),
            value: _asset.typeOptions.contains(batteryType) ? batteryType : null,
            options: [for (final t in _asset.typeOptions) FieldOption(t, t)],
            error: batteryType.isNotEmpty && !_asset.typeOptions.contains(batteryType)
                ? context.ui(SolarText.selectAvailable)
                : _err(!_asset.typeOptions.contains(batteryType)),
            onChanged: _ro
                ? null
                : (v) {
                    setState(() {
                      for (final e in _asset.assets) {
                        e.batteryType = v;
                      }
                    });
                    _saveSoon();
                  },
          ),
        ],
      ]),
    );
  }

  UiText _howMany() => switch (_type) {
        SolarAssetType.battery => SolarText.howManyBatteries,
        SolarAssetType.inverter => SolarText.howManyInverters,
        SolarAssetType.panel => SolarText.howManyPanels,
      };

  Widget _unitCard(int i) {
    final entry = _asset.assets[i];
    final photo = entry.supportingPhoto;
    return FieldSectionCard(
      key: ValueKey('solar-unit-$i'),
      icon: FieldIcons.clipboardList,
      title: _unitName(i),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        FieldInput(
          key: ValueKey('solar-unit-serial-$i-${entry.serialNumber}'),
          label: context.ui(SolarText.serial),
          required: true,
          initialValue: entry.serialNumber,
          placeholder: context.ui(SolarText.scanSerial),
          readOnly: true,
          onTap: _ro ? null : () => _scan(i),
          error: _err(entry.serialNumber.trim().isEmpty),
          action: _ro
              ? null
              : FieldInputAction(
                  icon: FieldIcons.scan,
                  label: context.ui(SolarText.scan),
                  onPressed: () => _scan(i),
                ),
        ),
        const SizedBox(height: FieldSpace.s4),
        FieldPhotoField(
          key: ValueKey('solar-unit-photo-$i'),
          label: context.ui(SolarText.supportingPhoto),
          photos: [if (photo != null) _item(photo)],
          max: 1,
          busy: _busy == 'photo-$i',
          onAdd: _ro ? null : () => _addPhoto(i),
          onRemove: _ro ? null : (_) => _removePhoto(i),
          onOpen: photo == null ? null : (_) => _open(photo),
          addText: context.ui(ReportText.addPhoto),
          addLabel: context.ui(ReportText.addPhoto),
          removeLabel: context.ui(ReportText.removePhoto),
          error: _err(photo?.hasCompleteNewDocumentMetadata != true),
        ),
      ]),
    );
  }

  Widget _mediaCard() {
    return FieldSectionCard(
      key: const ValueKey('solar-unit-media'),
      icon: FieldIcons.camera,
      title: '$_label ${context.ui(SolarText.images)}',
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('${context.ui(SolarText.addAllImages)} $_label',
            style: FieldText.body9.copyWith(color: FieldColors.textSecondary)),
        const SizedBox(height: FieldSpace.s3),
        FieldPhotoField(
          key: const ValueKey('solar-unit-images'),
          label: context.ui(SolarText.uploadImages),
          photos: [for (final f in _asset.images) _item(f)],
          busy: _busy == 'images',
          onAdd: _ro ? null : _addImages,
          onRemove: _ro ? null : (i) => _removeGroup(i, video: false),
          onOpen: (i) => _open(_asset.images[i]),
          addText: context.ui(ReportText.addPhoto),
          addLabel: context.ui(ReportText.addPhoto),
          removeLabel: context.ui(ReportText.removePhoto),
          error: _err(_asset.images.isEmpty),
        ),
        const SizedBox(height: FieldSpace.s4),
        FieldPhotoField(
          key: const ValueKey('solar-unit-videos'),
          label: '$_label ${context.ui(SolarText.videos)} ${context.ui(SolarText.optional)}',
          required: false,
          photos: [for (final f in _asset.videos) _item(f)],
          busy: _busy == 'videos',
          onAdd: _ro ? null : _addVideo,
          onRemove: _ro ? null : (i) => _removeGroup(i, video: true),
          onOpen: (i) => _open(_asset.videos[i]),
          addText: context.ui(SolarText.uploadVideos),
          addLabel: context.ui(SolarText.uploadVideos),
          removeLabel: context.ui(ReportText.removePhoto),
        ),
      ]),
    );
  }

  @override
  Widget build(BuildContext context) {
    observeDocumentLocation(context);
    return PopScope(
      canPop: !_saving,
      child: FieldPageScaffold(
        header: appHeader(context),
        bottomNav: appBottomNav(context, AppNavTab.installations),
        body: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          FieldPageTitle(
            _label,
            onBack: _saving ? null : () => context.router.maybePop(),
            backLabel: context.ui(ShellText.back),
          ),
          const SizedBox(height: FieldSpace.s1),
          Text(_draft.facilityName, style: FieldText.body9.copyWith(color: FieldColors.textSecondary)),
          const SizedBox(height: FieldSpace.s4),
          // Rejected report: the reviewer's reasons for this unit type (old
          // summary row).
          if (_draft.mode == SolarWorkflowMode.resubmission && _draft.rejectionCommentsFor(_type).isNotEmpty) ...[
            ReportReasons(key: const ValueKey('solar-unit-reasons'), reasons: _draft.rejectionCommentsFor(_type)),
            const SizedBox(height: FieldSpace.s4),
          ],
          _detailsCard(),
          for (var i = 0; i < _asset.assets.length; i++) ...[
            const SizedBox(height: FieldSpace.s4),
            _unitCard(i),
          ],
          const SizedBox(height: FieldSpace.s4),
          _mediaCard(),
          const SizedBox(height: FieldSpace.s6),
          FieldButton(
            key: const ValueKey('solar-unit-save'),
            label: context.ui(_ro ? ShellText.back : SolarText.save),
            fullWidth: true,
            processing: _saving,
            onPressed: _ro ? () => context.router.maybePop() : _save,
          ),
        ]),
      ),
    );
  }
}
