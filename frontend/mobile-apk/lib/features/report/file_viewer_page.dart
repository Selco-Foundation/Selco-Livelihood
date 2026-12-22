import 'dart:io';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_pdfview/flutter_pdfview.dart';
import 'package:video_player/video_player.dart';

import '../../router/app_router.dart';
import '../../utils/amc/amc_utils.dart';
import '../i18n/report_text.dart';
import '../i18n/ui_text.dart';

/// Opens a saved photo full screen. [path] is a local path or a filestore id
/// (downloaded once and kept, as the old viewers did).
/// PDFs and videos open in their own viewers, as in the old app (kind from
/// [kind] when known, else from the file name).
Future<void> openReportPhoto(BuildContext context, {required String path, required String name, String? kind}) {
  return context.router.push<void>(FieldFileViewerRoute(path: path, name: name, kind: kind ?? viewerKindOf(name)));
}

/// 'pdf', 'video' or 'image', from a file name.
String viewerKindOf(String name) {
  final ext = name.split('.').last.toLowerCase();
  if (ext == 'pdf') return 'pdf';
  if (const {'mp4', 'mov', '3gp', 'mkv', 'webm', 'm4v'}.contains(ext)) return 'video';
  return 'image';
}

@RoutePage(name: 'FieldFileViewerRoute')
class FileViewerPage extends StatefulWidget {
  const FileViewerPage({super.key, required this.path, required this.name, this.kind = 'image'});

  final String path;
  final String name;

  /// 'image', 'video' or 'pdf'.
  final String kind;

  @override
  State<FileViewerPage> createState() => _FileViewerPageState();
}

class _FileViewerPageState extends State<FileViewerPage> {
  File? _file;
  bool _loading = true;
  VideoPlayerController? _video;

  @override
  void dispose() {
    _video?.dispose();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    _resolve();
  }

  Future<void> _resolve() async {
    File? file;
    try {
      file = await getCachedFile(widget.path);
      if (file != null && !await file.exists()) file = null;
    } catch (_) {
      file = null;
    }
    if (file != null && widget.kind == 'video') {
      try {
        final video = VideoPlayerController.file(file);
        await video.initialize();
        await video.play();
        if (!mounted) {
          await video.dispose();
          return;
        }
        video.addListener(() {
          if (mounted) setState(() {});
        });
        _video = video;
      } catch (_) {
        file = null;
      }
    }
    if (!mounted) return;
    setState(() {
      _file = file;
      _loading = false;
    });
  }

  Widget _content(File file) {
    final video = _video;
    if (widget.kind == 'pdf') {
      return PDFView(filePath: file.path, enableSwipe: true, autoSpacing: true, pageFling: true, fitPolicy: FitPolicy.WIDTH);
    }
    if (video != null) {
      final playing = video.value.isPlaying;
      return Column(mainAxisAlignment: MainAxisAlignment.center, children: [
        AspectRatio(aspectRatio: video.value.aspectRatio, child: VideoPlayer(video)),
        const SizedBox(height: FieldSpace.s4),
        VideoProgressIndicator(video, allowScrubbing: true),
        const SizedBox(height: FieldSpace.s4),
        FieldButton.secondary(
          key: const ValueKey('viewer-play-pause'),
          label: context.ui(playing ? ReportText.viewerPause : ReportText.viewerPlay),
          onPressed: () => playing ? video.pause() : video.play(),
        ),
      ]);
    }
    return InteractiveViewer(
      maxScale: 5,
      child: Center(
        child: Image.file(
          file,
          fit: BoxFit.contain,
          errorBuilder: (_, __, ___) => const FieldIcon(FieldIcons.camera, color: FieldColors.iconDisabled),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final file = _file;
    return Scaffold(
      body: FieldViewerScreen(
        title: widget.name,
        closeLabel: context.ui(ReportText.viewerClose),
        onClose: () => context.router.maybePop(),
        loading: _loading,
        message: !_loading && file == null ? context.ui(ReportText.viewerFailed) : null,
        child: file == null ? null : _content(file),
      ),
    );
  }
}
