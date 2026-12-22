import 'dart:async';
import 'dart:io';

import 'package:digit_ui_components/enum/app_enums.dart';
import 'package:digit_ui_components/services/location_bloc.dart';
import 'package:digit_ui_components/theme/digit_extended_theme.dart';
import 'package:digit_ui_components/theme/spacers.dart';
import 'package:digit_ui_components/widgets/atoms/digit_info_card.dart';
import 'package:digit_ui_components/widgets/molecules/digit_card.dart';
import 'package:digit_ui_components/widgets/scrollable_content.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:path/path.dart' show basename;

import '../../blocs/cache_amc_media_upload/cache_amc_media_upload.dart';
import '../../blocs/scheduled_visit_submission/scheduled_visit_submission.dart';
import '../../blocs/selected_amc_origin/selected_amc_origin.dart';
import '../../blocs/selected_scheduled_visit/selected_scheduled_visit.dart';
import '../../data/nosql/cache_amc_media_upload.dart';
import '../../model/amc/scheduled_visit.dart';
import '../../model/solar_installation_draft.dart';
import '../../router/app_router.dart';
import '../../utils/amc/amc_rejection_reasons.dart';
import '../../utils/amc/amc_utils.dart';
import '../../utils/extensions.dart';
import '../../utils/i18_key_constants.dart' as i18;
import '../../utils/role_login_resolver.dart';
import '../../widgets/amc/amc_back_navigation_help_header.dart';
import '../../widgets/amc/amc_existing_images.dart';
import '../../widgets/footer_button.dart';
import '../../widgets/image_uploader.dart';
import '../../widgets/workflow_rejection_reasons.dart';

/// Ported from E4H `pages/amc_media_upload.dart`: photos (with GPS) for the
/// AMC report. Read-only (photos only) when opened from the inbox/submitted
/// lists. When correcting a rejected report (Installation App
/// rectification) the reviewer's reasons are shown above the photos, with a
/// "Complete before resubmitting" card while something is missing.
///
/// This is the mandatory verification photograph screen (field staff
/// with the end user in front of the solar system). At least one photo is
/// required. "Save and Next" stores the photos on the device with the
/// report, confirms the save, then hands the report to the background
/// service and opens the completion-code (OTP) screen once it is submitted. If submitting fails (e.g. offline) the report stays in Data
/// Sync for retry.
@RoutePage()
class AmcMediaUploadPage extends StatefulWidget {
  const AmcMediaUploadPage({super.key});

  @override
  State<AmcMediaUploadPage> createState() => _AmcMediaUploadPageState();
}

class _AmcMediaUploadPageState extends State<AmcMediaUploadPage> {
  String? _currentScheduledVisitId;
  ScheduledVisit? scheduledVisit;
  FormOrigin? origin;
  String userType = USER_TYPES.AMC.name;
  List<File> _selectedImages = [];
  bool _isImagesInitLoading = false;
  double? _latitude;
  double? _longitude;
  List<String>? existingImagePaths;
  // Downloaded copy path -> filestore id for photos already on the server
  // (a rejected report's). They are saved by id so the submit reuses them;
  // re-uploading the downloaded copy fails because it has no image extension.
  final Map<String, String> _fileStoreIdByPath = {};
  StreamSubscription<LocationState>? _locSub;

  bool _showPhotoError = false;
  bool _savingPhotos = false;


  @override
  void initState() {
    super.initState();

    final locBloc = context.read<LocationBloc>();
    locBloc.add(const LocationEvent.requestPermission());
    locBloc.add(const LocationEvent.requestService());
    _locSub = locBloc.stream.listen((st) {
      if (st.latitude != null && st.longitude != null) {
        setState(() {
          _latitude = st.latitude;
          _longitude = st.longitude;
        });
      }
    });

    context.read<SelectedAmcOriginBloc>().state.whenOrNull(
        selected: (originAmc) {
      origin = originAmc;
    });

    context.read<SelectedScheduledVisitBloc>().state.whenOrNull(
        selected: (visit) {
      _currentScheduledVisitId = visit.id;
      scheduledVisit = visit;

      context.read<CacheAmcMediaUploadBloc>().add(
          CacheAmcMediaUploadEvent.get(_currentScheduledVisitId!, userType));
    });
  }

  @override
  void dispose() {
    _locSub?.cancel();
    super.dispose();
  }

  Future<bool> _ensureLocationLoaded({
    Duration timeout = const Duration(seconds: 10),
  }) async {
    final locBloc = context.read<LocationBloc>();
    if (locBloc.state.latitude != null && locBloc.state.longitude != null) {
      return true;
    }
    try {
      final st = await locBloc.stream
          .firstWhere((s) => s.latitude != null && s.longitude != null)
          .timeout(timeout);
      setState(() {
        _latitude = st.latitude;
        _longitude = st.longitude;
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> _populateFromCacheOrSubmittedDocuments({
    List<CacheAmcMediaUpload> cacheEntries = const [],
  }) async {
    setState(() {
      _isImagesInitLoading = true;
    });

    final List<File> images = [];
    if (cacheEntries.isNotEmpty) {
      final futures = cacheEntries.map((e) async {
        final file = await getCachedFile(e.filePath);
        if (file == null) return null;
        if (isValidUuid(e.filePath)) _fileStoreIdByPath[file.path] = e.filePath;
        return File(file.path);
      }).toList();

      final results = await Future.wait(futures);
      for (final pf in results) {
        if (pf == null) continue;
        images.add(pf);
      }
    } else {
      final visitReport = scheduledVisit?.visitReport;
      // Reading photos are the form's; this screen shows only the
      // verification photograph(s).
      final docs = (visitReport?.documents ?? const [])
          .where((doc) => !isAmcReadingPhotoDocument(doc.documentType))
          .toList();

      if (docs.isEmpty) {
        if (mounted) {
          setState(() {
            _selectedImages = [];
            _isImagesInitLoading = false;
          });
        }
        return;
      }

      final futures = docs.map((e) async {
        final fileStoreId = e.fileStore ?? '';
        final file = await getCachedFile(fileStoreId);
        if (file == null) return null;
        if (isValidUuid(fileStoreId)) {
          _fileStoreIdByPath[file.path] = fileStoreId;
        }
        return File(file.path);
      }).toList();

      final results = await Future.wait(futures);

      for (final pf in results) {
        if (pf == null) continue;
        images.add(pf);
      }
    }

    if (!mounted) return;

    setState(() {
      _selectedImages = images;
      _isImagesInitLoading = false;
      existingImagePaths = _selectedImages
          .where((f) => f.path.isNotEmpty)
          .map((f) => f.path)
          .toList();
    });
  }

  /// Replaces the visit's cached photos with [_selectedImages] and waits
  /// until every one is stored, so the "saved" message is only shown once
  /// the photos really are on the device.
  Future<bool> _cachePhotos() async {
    final visitId = _currentScheduledVisitId!;
    final cacheBloc = context.read<CacheAmcMediaUploadBloc>();

    cacheBloc.add(CacheAmcMediaUploadEvent.deleteAll(visitId, userType));
    final cleared = await cacheBloc.stream.firstWhere((state) =>
        state.maybeWhen(
            deleted: () => true, error: (_) => true, orElse: () => false));
    if (cleared.maybeWhen(error: (_) => true, orElse: () => false)) {
      return false;
    }

    final entries = <CacheAmcMediaUpload>[];
    for (final file in _selectedImages) {
      final copied = _fileStoreIdByPath[file.path] ??
          await copyFileToLocalDir(File(file.path));
      entries.add(CacheAmcMediaUpload(
        scheduledVisitId: visitId,
        itemNumber: file.path,
        itemType: 'image',
        userType: userType,
        filePath: copied,
        longitude: _longitude.toString(),
        latitude: _latitude.toString(),
      ));
    }

    // Listen before adding so no result is missed.
    final results = cacheBloc.stream
        .where((state) => state.maybeWhen(
            added: (_) => true, error: (_) => true, orElse: () => false))
        .take(entries.length)
        .toList();
    for (final entry in entries) {
      cacheBloc.add(CacheAmcMediaUploadEvent.add(entry));
    }
    final states = await results;
    return states
        .every((st) => st.maybeWhen(added: (_) => true, orElse: () => false));
  }

  Future<void> _onSaveAndNext() async {
    if (_currentScheduledVisitId == null ||
        _isImagesInitLoading ||
        _savingPhotos) {
      return;
    }
    if (_selectedImages.isEmpty) {
      setState(() => _showPhotoError = true);
      return;
    }

    setState(() => _savingPhotos = true);
    bool saved;
    try {
      saved = await _cachePhotos();
    } catch (_) {
      saved = false;
    } finally {
      if (mounted) setState(() => _savingPhotos = false);
    }
    if (!mounted) return;

    if (!saved) {
      context.showSnackBar(SnackBar(
          content:
              Text(context.translate(i18.amcMediaUpload.photoSaveFailed))));
      return;
    }
    context.showSnackBar(SnackBar(
        content: Text(context.translate(i18.amcMediaUpload.reportSaved))));

    context.read<ScheduleVisitSubmitBloc>().add(
        ScheduleVisitSubmitEvent.submit(
            scheduledVisitId: _currentScheduledVisitId!, userType: userType));
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final textTheme = theme.digitTextTheme(context);

    final currentOrigin = context.select((SelectedAmcOriginBloc b) =>
        b.state.maybeWhen(selected: (o) => o, orElse: () => null));

    final bool isReadOnlyMedia = currentOrigin != FormOrigin.overallSummary &&
        currentOrigin != FormOrigin.submitForApproval;

    return MultiBlocListener(
      listeners: [
        BlocListener<CacheAmcMediaUploadBloc, CacheAmcMediaUploadState>(
          listener: (context, state) {
            state.maybeWhen(
              loaded: (entries) {
                _populateFromCacheOrSubmittedDocuments(cacheEntries: entries);
              },
              notFound: () => _populateFromCacheOrSubmittedDocuments(),
              orElse: () {},
            );
          },
        ),
        BlocListener<ScheduleVisitSubmitBloc, ScheduleVisitSubmitState>(
          listener: (context, state) {
            state.maybeWhen(
              success: (_) => context.router.push(const AmcOtpRoute()),
              failure: (error, _) {
                if (isSessionExpiredMessage(error)) {
                  handleSessionExpired(context);
                  return;
                }
                context.showSnackBar(SnackBar(content: Text(error)));
              },
              orElse: () {},
            );
          },
        ),
        BlocListener<SelectedAmcOriginBloc, SelectedAmcOriginState>(
          listener: (context, state) {
            state.whenOrNull(selected: (o) {
              setState(() {
                origin = o;
              });
            });
          },
        ),
        BlocListener<SelectedScheduledVisitBloc, SelectedScheduledVisitState>(
          listener: (context, state) {
            state.whenOrNull(selected: (visit) {
              _currentScheduledVisitId = visit.id;
              scheduledVisit = visit;

              context.read<CacheAmcMediaUploadBloc>().add(
                    CacheAmcMediaUploadEvent.get(visit.id!, userType),
                  );
            });
          },
        ),
      ],
      child: BlocBuilder<ScheduleVisitSubmitBloc, ScheduleVisitSubmitState>(
        builder: (context, scheduleState) {
          String footerText = isReadOnlyMedia
              ? context.translate(i18.amcCommon.backToHome)
              : context.translate(i18.amcMediaUpload.saveAndNext);

          final isRework = currentOrigin == FormOrigin.submitForApproval;
          return Scaffold(
            body: ScrollableContent(
              enableFixedDigitButton: true,
              backgroundColor: theme.colorTheme.generic.background,
              header: const BackNavigationHelpHeaderWidget(
                showBackNavigation: true,
                showHelp: false,
              ),
              footer: FooterButton(
                key: const ValueKey('amc-media-footer'),
                isDisabled: scheduleState.maybeWhen(
                      loading: () => true,
                      orElse: () => false,
                    ) ||
                    _savingPhotos,
                showSuffixIcon: false,
                text: _savingPhotos
                    ? context.translate(i18.amcCommon.loading)
                    : scheduleState.maybeWhen(
                        loading: () =>
                            context.translate(i18.amcCommon.loading),
                        orElse: () => footerText,
                      ),
                onPressed: () async {
                  switch (currentOrigin) {
                    case FormOrigin.overallSummary:
                    case FormOrigin.submitForApproval:
                      await _onSaveAndNext();
                      break;
                    default:
                      backToAmcHome(context);
                  }
                },
              ),
              children: [
                Padding(
                  // Same side inset as the form pages' cards.
                  padding: const EdgeInsets.symmetric(
                      vertical: spacer2, horizontal: spacer2),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const SizedBox(height: spacer4),
                      if (isRework) ...[
                        WorkflowRejectionReasons(
                          panelKey: const ValueKey('amc-rejection-reasons'),
                          comments: amcRejectionReasons(scheduledVisit),
                          showSectionLabel: true,
                        ),
                        const SizedBox(height: spacer4),
                      ],
                      DigitCard(children: [
                        SizedBox(width: context.width),
                        Text(
                          context.translate(
                              i18.amcMediaUpload.verificationPhotoTitle),
                          style: textTheme.headingXl.copyWith(
                              color: theme.colorTheme.primary.primary2),
                        ),
                        if (!isReadOnlyMedia)
                          InfoCard(
                            key: const ValueKey('amc-media-instruction'),
                            title: '',
                            type: InfoType.info,
                            description: context.translate(i18
                                .amcMediaUpload.verificationPhotoInstruction),
                          ),
                        if (!isReadOnlyMedia) const SizedBox(height: spacer2),
                        if (isReadOnlyMedia &&
                            existingImagePaths != null &&
                            _isImagesInitLoading == false)
                          AmcExistingImages(paths: existingImagePaths!),
                        if (!isReadOnlyMedia)
                          ImageUploader(
                            key: const ValueKey('amc-media-image-uploader'),
                            allowMultiples: true,
                            errorMessage:
                                _showPhotoError && _selectedImages.isEmpty
                                    ? context.translate(
                                        i18.amcMediaUpload.photoRequired)
                                    : null,
                            initialImages: _selectedImages
                                .map((file) => SolarFileRef(
                                      name: basename(file.path),
                                      path: file.path,
                                      localPath: file.path,
                                      kind: SolarFileKind.image,
                                    ))
                                .toList(),
                            onImagesSelected: (images) async {
                              setState(() {
                                _selectedImages = images
                                    .map((ref) =>
                                        File(ref.localPath ?? ref.path))
                                    .toList();
                              });

                              final ok = await _ensureLocationLoaded();
                              if (!context.mounted) return;
                              if (!ok) {
                                context.showSnackBar(
                                  SnackBar(
                                      content: Text(context.translate(i18
                                          .amcCommon.couldNotFetchLocation))),
                                );
                              }
                            },
                          ),
                        if (_isImagesInitLoading)
                          const Center(child: CircularProgressIndicator())
                      ]),
                      const SizedBox(height: spacer4),
                      // Installation App's "Complete before
                      // resubmitting" card. The form pages and pre-questions
                      // already enforce their required fields, so only the
                      // photograph can still be missing here.
                      if (isRework &&
                          !_isImagesInitLoading &&
                          _selectedImages.isEmpty)
                        DigitCard(
                          key: const ValueKey('amc-missing-requirements'),
                          children: [
                            SizedBox(width: context.width),
                            Text(
                              context.translate(i18.installationReport
                                  .completeBeforeResubmitting),
                              style: textTheme.headingS,
                            ),
                            const SizedBox(height: spacer2),
                            Text(
                              context.translate(
                                  i18.amcMediaUpload.verificationPhotoTitle),
                              style: textTheme.bodyS,
                            ),
                          ],
                        ),
                    ],
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
