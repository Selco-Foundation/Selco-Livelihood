import 'dart:async';
import 'dart:io';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/installation_images/installation_images.dart';
import '../../model/mdms/common_masters.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/solar_installation_draft.dart';
import '../../repositories/installation_cache_repo.dart';
import '../../repositories/installation_draft_repository.dart';
import '../../router/app_router.dart';
import '../../utils/document_metadata.dart';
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

/// The MDMS photo list for a report (old images page's bloc). Swappable in
/// tests.
InstallationImagesBloc Function(List<InstallationImageRequirement> initial) installationImagesBlocFactory =
    (initial) => InstallationImagesBloc(initialItems: initial);

/// I4: Installation Images, replacing the old images page. The MDMS list
/// for the system type and solution (one card per photo: what to take, how
/// many, the photos), the same file types, ids, locations and caching; Save
/// checks the required counts (R7) and marks the section saved, as the old
/// Submit did.
@RoutePage(name: 'FieldSolarPhotosRoute')
class FieldSolarPhotosPage extends StatefulWidget {
  const FieldSolarPhotosPage({super.key, required this.draft, this.readOnly = false});

  final SolarInstallationDraft draft;
  final bool readOnly;

  @override
  State<FieldSolarPhotosPage> createState() => _FieldSolarPhotosPageState();
}

class _FieldSolarPhotosPageState extends State<FieldSolarPhotosPage> {
  late final InstallationImagesBloc _bloc;
  (String, String)? _requested;
  bool _saving = false;
  bool _checked = false;

  /// Code of the photo being added.
  String? _busy;

  SolarInstallationDraft get _draft => widget.draft;
  bool get _readOnly => widget.readOnly || _draft.isReadOnly;

  @override
  void initState() {
    super.initState();
    _bloc = installationImagesBlocFactory(_draft.installationRequirements);
    _fetch();
  }

  @override
  void dispose() {
    _bloc.close();
    super.dispose();
  }

  void _fetch({bool force = false}) {
    final system = _draft.installationSystemType ?? '';
    final solution = _draft.solutionId?.trim().toUpperCase() ?? '';
    final selection = (system, solution);
    if (!force && _requested == selection) return;
    _requested = selection;
    _bloc.add(FetchInstallationImages(systemCode: system, solutionCode: solution, forceRefresh: force));
  }

  List<SolarFileRef> _files(InstallationImageRequirement r) =>
      _draft.installationMedia.putIfAbsent(r.code, () => <SolarFileRef>[]);

  /// Old page `_selectMany`: the requirement's whole list is stored again.
  Future<void> _store(InstallationImageRequirement r, List<SolarFileRef> files) async {
    final persisted = <SolarFileRef>[];
    for (var i = 0; i < files.length; i++) {
      persisted.add(await installationCacheRepository.persistMediaRef(
        commitDocumentMetadata(
          context,
          files[i],
          documentType: 'INSTALLATION_IMAGE-${r.code}',
          uidPrefix: 'INSTALLATION-IMAGE-${r.code}',
          index: i,
        ),
        '${_draft.cacheKey}-installation-${r.code}-$i',
      ));
    }
    if (!mounted) return;
    setState(() => _files(r)
      ..clear()
      ..addAll(persisted));
    installationDraftRepository.saveSolarSoon(_draft);
  }

  Future<void> _add(InstallationImageRequirement r) async {
    if (_busy != null) return;
    setState(() => _busy = r.code);
    try {
      final paths = await pickReportPhotos(context, title: r.description, multiple: r.allowMultiples);
      if (!mounted || paths.isEmpty) return;
      final current = r.allowMultiples ? _files(r) : const <SolarFileRef>[];
      final room = r.requiredCount - current.length;
      final added = [
        for (final p in paths.take(room > 0 ? room : 1))
          SolarFileRef(name: p.split('/').last, path: p, kind: SolarFileKind.image),
      ];
      await _store(r, [...current, ...added]);
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  void _remove(InstallationImageRequirement r, int i) {
    final files = List.of(_files(r))..removeAt(i);
    unawaited(_store(r, files));
  }

  Future<void> _save() async {
    if (_saving) return;
    if (_readOnly) {
      await context.router.maybePop();
      return;
    }
    refreshSolarDocumentLocations(context, _draft);
    if (!_draft.installationImagesComplete) {
      final open = [
        for (final r in _draft.installationRequirements)
          if (!_draft.isInstallationImageComplete(r)) r.shortTitle?.trim().isNotEmpty == true ? r.shortTitle!.trim() : r.description,
      ];
      setState(() => _checked = true);
      showFieldToast(
        context,
        title: context.ui(SolarText.fixFields),
        body: open.isEmpty ? null : context.uiArgs(SolarText.stillOpen, {'steps': open.join(', ')}),
        tone: FieldTone.warning,
      );
      return;
    }
    setState(() => _saving = true);
    try {
      await submitSolarSection(_draft, SolarInstallationDraft.installationImagesSection);
    } catch (_) {
      if (mounted) {
        setState(() => _saving = false);
        showFieldToast(context, title: context.ui(SolarText.sectionSaveFailed), tone: FieldTone.error);
      }
      return;
    }
    if (!mounted) return;
    showFieldToast(context, title: context.uiArgs(SolarText.unitSaved, {'page': context.ui(SolarText.photos)}),
        tone: FieldTone.success);
    await context.router.maybePop();
  }

  FieldPhotoItem _item(SolarFileRef f) {
    final local = f.localPath ?? f.path;
    final exists = !f.isRemote && File(local).existsSync();
    return exists ? FieldPhotoItem(image: FileImage(File(local)), name: f.name) : FieldPhotoItem.file(name: f.name, icon: FieldIcons.file);
  }

  Widget _card(int index, InstallationImageRequirement r) {
    final files = _files(r);
    final missing = !_draft.isInstallationImageComplete(r);
    final reasons =
        _draft.mode == SolarWorkflowMode.resubmission ? _draft.installationRejectionComments(r.code) : const <WorkflowComment>[];
    return FieldSectionCard(
      key: ValueKey('solar-photos-${r.code}'),
      icon: FieldIcons.camera,
      title: '${index + 1}. ${r.displayDescription}',
      description: r.requiredLabel,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        // Rejected report: the reviewer's reasons for this photo (old page).
        if (reasons.isNotEmpty) ...[
          ReportReasons(key: ValueKey('solar-photos-reasons-${r.code}'), reasons: reasons),
          const SizedBox(height: FieldSpace.s3),
        ],
        FieldPhotoField(
        label: context.ui(SolarText.uploadImages),
        required: r.isRequired,
        photos: [for (final f in files) _item(f)],
        max: r.requiredCount,
        busy: _busy == r.code,
        onAdd: _readOnly ? null : () => _add(r),
        onRemove: _readOnly ? null : (i) => _remove(r, i),
        onOpen: (i) => openReportPhoto(context, path: files[i].localPath ?? files[i].path, name: files[i].name, kind: files[i].kind.name),
        addText: context.ui(ReportText.addPhoto),
        addLabel: context.ui(ReportText.addPhoto),
        removeLabel: context.ui(ReportText.removePhoto),
        error: _checked && missing ? context.ui(SolarText.required) : null,
      ),
      ]),
    );
  }

  Widget _list(InstallationImagesState state) {
    return switch (state) {
      InstallationImagesInitial() || InstallationImagesLoading() =>
        const Padding(padding: EdgeInsets.all(FieldSpace.s8), child: Center(child: FieldSpinner())),
      InstallationImagesError(:final message) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          FieldNotice(message, tone: FieldTone.error),
          const SizedBox(height: FieldSpace.s3),
          FieldButton.secondary(
            key: const ValueKey('solar-photos-retry'),
            label: context.ui(SolarText.retry),
            fullWidth: true,
            onPressed: () => _fetch(force: true),
          ),
        ]),
      InstallationImagesLoaded(:final items) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          for (final (i, r) in items.indexed) ...[
            if (i > 0) const SizedBox(height: FieldSpace.s3),
            _card(i, r),
          ],
          const SizedBox(height: FieldSpace.s6),
          FieldButton(
            key: const ValueKey('solar-photos-save'),
            label: context.ui(_readOnly ? ShellText.back : SolarText.save),
            fullWidth: true,
            processing: _saving,
            onPressed: _save,
          ),
        ]),
    };
  }

  @override
  Widget build(BuildContext context) {
    observeDocumentLocation(context);
    return BlocConsumer<InstallationImagesBloc, InstallationImagesState>(
      bloc: _bloc,
      listener: (context, state) {
        if (state is InstallationImagesLoaded) {
          _draft.installationRequirements = state.items;
          installationDraftRepository.saveSolarSoon(_draft);
        }
      },
      builder: (context, state) => PopScope(
        canPop: !_saving,
        child: FieldPageScaffold(
          header: appHeader(context),
          bottomNav: appBottomNav(context, AppNavTab.installations),
          body: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            FieldPageTitle(
              context.ui(SolarText.photos),
              onBack: _saving ? null : () => context.router.maybePop(),
              backLabel: context.ui(ShellText.back),
            ),
            const SizedBox(height: FieldSpace.s1),
            Text(_draft.facilityName, style: FieldText.body9.copyWith(color: FieldColors.textSecondary)),
            const SizedBox(height: FieldSpace.s4),
            _list(state),
          ]),
        ),
      ),
    );
  }
}
