import 'dart:async';
import 'dart:io';

import 'package:digit_ui_components/services/location_bloc.dart';
import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../model/amc/scheduled_visit.dart';
import '../../router/app_router.dart';
import '../../utils/amc/amc_utils.dart';
import '../i18n/amc_text.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../report/file_viewer_page.dart';
import '../report/report_photo.dart';
import '../shell/app_header.dart';
import '../shell/bottom_nav.dart';
import 'amc_report_data.dart';

/// A2 Verification photograph step (old `AmcMediaUploadPage`, without its
/// send: the hub's Submit for Approval sends now). At least one photo of the
/// field staff with the end user at the system; any number allowed. Save
/// keeps them on the phone with the location (old rule: a missing location
/// warns but does not block). A rejected report starts from its server
/// photos. Read-only for a sent report. Pops `true` once saved.
@RoutePage(name: 'FieldAmcPhotosRoute')
class FieldAmcPhotosPage extends StatefulWidget {
  const FieldAmcPhotosPage({super.key, required this.visit, required this.origin});

  final ScheduledVisit visit;
  final FormOrigin origin;

  @override
  State<FieldAmcPhotosPage> createState() => _FieldAmcPhotosPageState();
}

class _FieldAmcPhotosPageState extends State<FieldAmcPhotosPage> {
  final List<AmcPhoto> _photos = [];

  /// The photo files, resolved once (a server photo is downloaded); null
  /// while not on the phone.
  final List<File?> _files = [];
  bool _loading = true;
  bool _saving = false;
  bool _showError = false;
  int? _busy;

  bool get _readOnly => widget.origin == FormOrigin.inboxSummary || widget.origin == FormOrigin.submitted;

  LocationBloc? get _location => context.read<LocationBloc?>();

  @override
  void initState() {
    super.initState();
    if (!_readOnly) {
      _location
        ?..add(const LocationEvent.requestPermission())
        ..add(const LocationEvent.requestService());
    }
    _load();
  }

  Future<void> _load() async {
    List<AmcPhoto> photos;
    try {
      photos = await loadAmcPhotos(widget.visit);
    } catch (_) {
      photos = const [];
    }
    if (!mounted) return;
    setState(() {
      _photos
        ..clear()
        ..addAll(photos);
      _files
        ..clear()
        ..addAll(List<File?>.filled(photos.length, null));
      _loading = false;
    });
    // Files a few at a time in the background, so the page shows at once (R6).
    for (var i = 0; i < photos.length; i++) {
      unawaited(_resolve(i, photos[i].path));
    }
  }

  Future<void> _resolve(int i, String path) async {
    File? file;
    try {
      file = isValidUuid(path) ? await getCachedFile(path) : File(path);
    } catch (_) {
      file = null;
    }
    if (!mounted || i >= _photos.length || _photos[i].path != path) return;
    setState(() => _files[i] = file);
  }

  String get _title => context.ui(AmcText.photosStep);

  Future<void> _add(int tile) async {
    setState(() => _busy = tile);
    try {
      final paths = await pickReportPhotos(context, title: _title, multiple: true);
      if (!mounted || paths.isEmpty) return;
      setState(() {
        for (final p in paths) {
          _photos.add(AmcPhoto(p));
          _files.add(File(p));
        }
      });
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Future<void> _replace(int i) async {
    setState(() => _busy = i);
    try {
      final paths = await pickReportPhotos(context, title: _title);
      if (!mounted || paths.isEmpty) return;
      setState(() {
        _photos[i] = AmcPhoto(paths.first);
        _files[i] = File(paths.first);
      });
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  void _remove(int i) => setState(() {
        _photos.removeAt(i);
        _files.removeAt(i);
      });

  void _open(int i) => openReportPhoto(
        context,
        path: _files[i]?.path ?? _photos[i].path,
        name: context.uiArgs(ReportText.photoN, {'n': i + 1}),
      );

  /// The phone's position, waiting up to 10 seconds (old media page); a
  /// failure warns and saves without it, as before.
  Future<(String, String)> _position() async {
    final loc = _location;
    if (loc == null) return ('null', 'null');
    var s = loc.state;
    if (s.latitude == null || s.longitude == null) {
      try {
        s = await loc.stream
            .firstWhere((x) => x.latitude != null && x.longitude != null)
            .timeout(const Duration(seconds: 10));
      } catch (_) {
        if (mounted) showFieldToast(context, title: context.ui(ReportText.noLocation), tone: FieldTone.warning);
      }
    }
    return (s.latitude.toString(), s.longitude.toString());
  }

  Future<void> _save() async {
    if (_saving || _busy != null) return;
    if (_photos.isEmpty) {
      setState(() => _showError = true);
      return;
    }
    setState(() => _saving = true);
    try {
      final (lat, lon) = await _position();
      await saveAmcPhotos(visitId: widget.visit.id ?? '', photos: List.of(_photos), latitude: lat, longitude: lon);
      if (mounted) await context.router.maybePop(true);
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(AmcText.photoSaveFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final count = _photos.length;
    return FieldPageScaffold(
      header: appHeader(context),
      bottomNav: appBottomNav(context, AppNavTab.amc),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldPageTitle(_title, onBack: () => context.router.maybePop(), backLabel: context.ui(ShellText.back)),
          const SizedBox(height: FieldSpace.s4),
          if (_loading)
            const Padding(padding: EdgeInsets.all(FieldSpace.s8), child: Center(child: FieldSpinner()))
          else ...[
            if (!_readOnly) ...[
              FieldNotice(context.ui(AmcText.photoInstruction), tone: FieldTone.info),
              const SizedBox(height: FieldSpace.s4),
            ],
            FieldSectionCard(
              icon: FieldIcons.camera,
              title: _title,
              trailing: count == 0
                  ? null
                  : FieldChip(
                      count == 1 ? context.ui(AmcText.photoCountOne) : context.uiArgs(AmcText.photoCount, {'n': count}),
                      tone: FieldChipTone.count,
                    ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  FieldPhotoTiles(
                    key: const ValueKey('amc-photo-tiles'),
                    photos: [for (final f in _files) f == null ? null : FileImage(f)],
                    slots: _readOnly ? 0 : 1,
                    busyTile: _busy,
                    readOnly: _readOnly,
                    onAdd: _saving || _readOnly ? null : _add,
                    onReplace: _saving || _readOnly ? null : _replace,
                    onRemove: _saving || _readOnly ? null : _remove,
                    onOpen: _open,
                    addLabel: context.ui(ReportText.addPhoto),
                    removeLabel: context.ui(ReportText.removePhoto),
                    replaceLabel: context.ui(ReportText.replacePhoto),
                    photoLabel: context.ui(ReportText.photoN),
                  ),
                  if (_showError && _photos.isEmpty) ...[
                    const SizedBox(height: FieldSpace.s2),
                    Text(
                      context.ui(AmcText.photoRequired),
                      key: const ValueKey('amc-photo-required'),
                      style: FieldText.caption.copyWith(color: FieldColors.error),
                    ),
                  ],
                ],
              ),
            ),
            if (!_readOnly) ...[
              const SizedBox(height: FieldSpace.s6),
              FieldButton(
                key: const ValueKey('amc-photos-save'),
                label: context.ui(AmcText.save),
                size: FieldButtonSize.md,
                fullWidth: true,
                processing: _saving,
                onPressed: _saving || _busy != null ? null : _save,
              ),
            ],
          ],
        ],
      ),
    );
  }
}
