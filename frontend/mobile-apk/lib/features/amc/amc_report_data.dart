import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:isar/isar.dart';

import '../../blocs/localization/app_localization.dart';
import '../../blocs/scheduled_visit_submission/scheduled_visit_submission.dart';
import '../../data/nosql/cache_amc_media_upload.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/amc/scheduled_visit.dart';
import '../../repositories/amc/amc_dynamic_form_repo.dart';
import '../../repositories/amc/amc_system_status_repo.dart';
import '../../repositories/amc/scheduled_visit_repo.dart';
import '../../repositories/asset_mdms_repository.dart';
import '../../utils/amc/amc_utils.dart';
import '../../utils/role_login_resolver.dart';

/// What is saved on this phone for one AMC visit's report (A2 hub).
class AmcReportProgress {
  const AmcReportProgress({
    this.status = false,
    this.form = false,
    this.photos = false,
    this.failedSend = false,
  });

  /// Both System status answers are given.
  final bool status;

  /// The AMC form was saved through its last page.
  final bool form;

  /// At least one verification photo is saved.
  final bool photos;

  /// The last send of this report failed (old Data Sync entry).
  final bool failedSend;

  bool get canSend => status && form && photos;
}

/// Reads [AmcReportProgress] for a visit. Swappable in tests (the real
/// stores use Isar, which hangs in widget tests' fake time).
Future<AmcReportProgress> Function(ScheduledVisit visit) amcReportProgress = _readProgress;

Future<AmcReportProgress> _readProgress(ScheduledVisit visit) async {
  final id = visit.id ?? '';
  if (id.isEmpty) return const AmcReportProgress();
  final status = await AmcSystemStatusRepository().load(visit);
  final form = await AmcDynamicFormRepository().hasFormForSchema(scheduledVisitId: id, schemaKey: amcFormSchemaKey);
  final photos = await _savedPhotos(id);
  final failed = await ScheduledVisitRepository().isFailedScheduledVisitInCache(scheduledVisitId: id);
  return AmcReportProgress(
    status: status?.isComplete ?? false,
    form: form,
    photos: photos.isNotEmpty,
    failedSend: failed,
  );
}

Future<List<CacheAmcMediaUpload>> _savedPhotos(String visitId) async {
  final isar = await amcIsar();
  return isar.cacheAmcMediaUploads
      .where()
      .scheduledVisitIdEqualTo(visitId)
      .filter()
      .userTypeEqualTo(USER_TYPES.AMC.name)
      .findAll();
}

/// One verification photo: [path] is a file on the phone, or a filestore id
/// for a photo already on the server (a rejected report's), which the send
/// reuses instead of uploading again (old media page rule).
class AmcPhoto {
  const AmcPhoto(this.path);

  final String path;
}

/// The visit's verification photos: the ones saved on this phone, else the
/// last submitted report's (reading photos belong to the form and are left
/// out, as on the old media page). Swappable in tests.
Future<List<AmcPhoto>> Function(ScheduledVisit visit) loadAmcPhotos = _loadPhotos;

Future<List<AmcPhoto>> _loadPhotos(ScheduledVisit visit) async {
  final saved = await _savedPhotos(visit.id ?? '');
  if (saved.isNotEmpty) return [for (final e in saved) AmcPhoto(e.filePath)];
  return [for (final id in amcServerPhotoIds(visit)) AmcPhoto(id)];
}

/// Filestore ids of the last submitted report's verification photos. Only
/// that one document type (or none, as older reports had): any other
/// document the server keeps on the report (reading photos, a generated
/// PDF) would otherwise show here and be sent again as a photo.
List<String> amcServerPhotoIds(ScheduledVisit visit) => [
      for (final d in visit.visitReport?.documents ?? const <AmcDocument>[])
        if ((d.documentType ?? '').trim().isEmpty || d.documentType == amcVerificationPhotoDocumentType)
          if ((d.fileStore ?? '').isNotEmpty) d.fileStore!,
    ];

/// Replaces the visit's saved photos (old media page "Save and Next"): new
/// photos are copied into the app's folder, server photos keep their
/// filestore id. Swappable in tests.
Future<void> Function({
  required String visitId,
  required List<AmcPhoto> photos,
  required String latitude,
  required String longitude,
}) saveAmcPhotos = _savePhotos;

Future<void> _savePhotos({
  required String visitId,
  required List<AmcPhoto> photos,
  required String latitude,
  required String longitude,
}) async {
  final entries = <CacheAmcMediaUpload>[];
  for (final p in photos) {
    final stored = isValidUuid(p.path) ? p.path : await copyFileToLocalDir(File(p.path));
    entries.add(CacheAmcMediaUpload(
      scheduledVisitId: visitId,
      itemNumber: p.path,
      itemType: 'image',
      userType: USER_TYPES.AMC.name,
      filePath: stored,
      latitude: latitude,
      longitude: longitude,
    ));
  }
  final isar = await amcIsar();
  await isar.writeTxn(() async {
    final old = await isar.cacheAmcMediaUploads
        .where()
        .scheduledVisitIdEqualTo(visitId)
        .filter()
        .userTypeEqualTo(USER_TYPES.AMC.name)
        .findAll();
    await isar.cacheAmcMediaUploads.deleteAll(old.map((e) => e.id).toList());
    await isar.cacheAmcMediaUploads.putAll(entries);
  });
}

/// A reviewer's reason as the old rejection panel showed it: a localisation
/// code is translated, typed text is kept, a reason code goes through the
/// MDMS rejection reasons.
String amcReasonText(BuildContext context, WorkflowComment comment, int index) {
  bool isCode(String v) => v == v.toUpperCase() && !v.contains(' ');
  final reason = comment.reason?.trim();
  if (reason != null && reason.isNotEmpty) {
    return isCode(reason) ? AppLocalizations.translateCached(reason) : reason;
  }
  final code = comment.reasonCode?.trim();
  if (code != null && code.isNotEmpty) {
    return assetMdmsRepository.rejectionReasonName(code) ?? AppLocalizations.translateCached(code);
  }
  return 'Reason ${index + 1}';
}

/// The section a reason points at (`sectionLabel`), translated when it is a
/// localisation code; null when there is none.
String? amcReasonSection(WorkflowComment comment) {
  final label = comment.sectionLabel?.trim();
  if (label == null || label.isEmpty) return null;
  final code = label == label.toUpperCase() && !label.contains(' ');
  return code ? AppLocalizations.translateCached(label) : label;
}

/// Sends the visit's saved report (photo upload + `SUBMIT_VISIT_REPORT`)
/// through the old background sender and waits for its answer: null once
/// sent, else the error to show. Swappable in tests.
Future<String?> Function(BuildContext context, ScheduledVisit visit) sendAmcReport = _sendThroughBloc;

Future<String?> _sendThroughBloc(BuildContext context, ScheduledVisit visit) async {
  final bloc = context.read<ScheduleVisitSubmitBloc>();
  final id = visit.id ?? '';
  // Listen before sending so the answer is never missed, and only to this
  // visit's answer: the bloc is app-wide, so another visit's send (or a
  // late answer of an earlier one) must not open this visit's code screen.
  bool mine(String? visitId) => visitId == null || visitId == id;
  final answer = bloc.stream.firstWhere(
    (s) => s.maybeWhen(success: mine, failure: (_, visitId) => mine(visitId), orElse: () => false),
  );
  bloc.add(ScheduleVisitSubmitEvent.submit(scheduledVisitId: id, userType: USER_TYPES.AMC.name));
  final state = await answer;
  return state.maybeWhen(failure: (message, _) => message, orElse: () => null);
}
