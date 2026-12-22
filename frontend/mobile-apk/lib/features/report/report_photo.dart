import 'dart:io';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';

import '../../utils/amc/amc_utils.dart';
import '../../utils/app_permission_gateway.dart';
import '../../utils/photo_capture.dart';
import '../i18n/report_text.dart';
import '../i18n/ui_text.dart';

/// Same size and compression as the old image uploader (`ImageUploader`).
const _maxSide = 1280.0;
const _quality = 60;

/// Takes or picks photos for a report step. Swappable in tests (no camera or
/// gallery there): returns the photos' paths on the phone, empty when the
/// user cancels.
Future<List<String>> Function(BuildContext context, {required String title, bool multiple}) pickReportPhotos =
    _pickReportPhotos;

/// Asks Take photo / Upload from phone, then takes or picks the photo the
/// way the old image uploader did (same camera page, permission prompt, size
/// and compression) and copies it into the app's folder.
Future<List<String>> _pickReportPhotos(BuildContext context, {required String title, bool multiple = false}) async {
  final source = await showFieldPhotoSourceSheet(
    context,
    title: title,
    cameraText: context.ui(ReportText.takePhoto),
    cameraHint: context.ui(ReportText.takePhotoSub),
    galleryText: context.ui(ReportText.uploadPhoto),
    galleryHint: context.ui(ReportText.uploadPhotoSub),
  );
  if (source == null || !context.mounted) return const [];
  final picked = <XFile>[];
  try {
    if (source == FieldPhotoSource.camera) {
      // The old uploader's permission prompt (with its "open settings" path).
      final granted = await ensureCameraPermission(context);
      if (!granted) return const [];
      if (!context.mounted) return const [];
      final shot = await pickPhoto(
        context,
        ImageSource.camera,
        imageQuality: _quality,
        maxWidth: _maxSide,
        maxHeight: _maxSide,
        requestFullMetadata: false,
      );
      if (shot != null) picked.add(shot);
    } else if (multiple) {
      picked.addAll(await ImagePicker().pickMultiImage(
        imageQuality: _quality,
        maxWidth: _maxSide,
        maxHeight: _maxSide,
        requestFullMetadata: false,
      ));
    } else {
      if (!context.mounted) return const [];
      final one = await pickPhoto(
        context,
        ImageSource.gallery,
        imageQuality: _quality,
        maxWidth: _maxSide,
        maxHeight: _maxSide,
        requestFullMetadata: false,
      );
      if (one != null) picked.add(one);
    }
  } on PlatformException catch (e) {
    // image_picker reports a blocked camera or gallery as `*_access_denied`
    // (old uploader's messages).
    if (context.mounted) {
      final text = e.code.endsWith('access_denied') && source != FieldPhotoSource.camera
          ? ReportText.galleryPermission
          : ReportText.photoFailed;
      showFieldToast(context, title: context.ui(text), tone: FieldTone.error);
    }
    return const [];
  }

  final paths = <String>[];
  for (final x in picked) {
    try {
      paths.add(await copyFileToLocalDir(File(x.path)));
    } catch (_) {
      if (context.mounted) showFieldToast(context, title: context.ui(ReportText.photoFailed), tone: FieldTone.error);
    }
  }
  return paths;
}
