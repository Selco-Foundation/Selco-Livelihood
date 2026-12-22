import 'dart:async';

import 'package:digit_forms_engine/models/schema_object/schema_object.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/activity_facility_counts/activity_facility_counts.dart';
import '../../blocs/asset_submission/asset_submission.dart';
import '../../model/solar_installation_draft.dart';
import '../../repositories/asset_mdms_repository.dart';
import '../../repositories/installation_cache_repo.dart';
import '../../repositories/installation_draft_repository.dart';
import '../../repositories/pending_submission_repository.dart';
import '../../router/app_router.dart';
import '../../utils/document_metadata.dart';
import '../../utils/dropdown_validation.dart';
import '../../utils/dynamic_form_schema.dart';
import '../../utils/submission_payload.dart';
import '../i18n/solar_text.dart';
import '../i18n/ui_text.dart';

/// Loads the server's report and the phone's draft into [draft] (old
/// summary's resync on open). Swappable in tests.
Future<void> Function(SolarInstallationDraft draft) hydrateSolarReport = installationDraftRepository.hydrateSolar;

/// The old step pages (BOM form, asset summary's "Next") went back to the old
/// summary by name. When the new hub is on the stack they go back to it
/// instead. Returns false when it is not (old summary still in use).
bool backToSolarHub(StackRouter router) {
  if (!router.stack.any((r) => r.name == FieldSolarReportRoute.name)) return false;
  router.popUntilRouteWithName(FieldSolarReportRoute.name);
  return true;
}

/// Marks a form's section saved on the phone (old BOM form's last page).
/// Swappable in tests.
Future<void> Function(SolarInstallationDraft draft, String section) submitSolarSection =
    installationDraftRepository.submitSection;

bool isAssociatedMachinesForm(String name) => name.trim().toLowerCase().endsWith('_machines');

/// The old summary's button label for a BOM form.
UiText solarFormLabel(String name) {
  final n = name.toLowerCase();
  if (n.contains('luminar')) return SolarText.luminaries;
  if (n.contains('wiring')) return SolarText.loadWiring;
  if (n.endsWith('_machines')) return SolarText.machines;
  if (n.endsWith('_system')) return SolarText.systemParameters;
  if (n.contains('rms')) return SolarText.rms;
  if (n.endsWith('_solar')) return SolarText.solarSystem;
  return UiText.direct(name.replaceFirst('AssetForm.', '').replaceAll('_', ' '));
}

UiText solarUnitLabel(SolarAssetType type) => switch (type) {
      SolarAssetType.battery => SolarText.batteries,
      SolarAssetType.inverter => SolarText.inverters,
      SolarAssetType.panel => SolarText.panels,
    };

/// Old summary `_invalidDropdowns`: form answers no longer among the MDMS
/// options. Labels are localisation keys from the form schema.
List<String> solarInvalidDropdowns(SolarInstallationDraft draft) => [
      for (final name in draft.bomFormNames)
        if (!isAssociatedMachinesForm(name) && assetMdmsRepository.rawBomSchemaFor(name) != null)
          ...invalidDropdownLabels(
            SchemaObject.fromJson(transformBomMdmsRecordToSchema(assetMdmsRepository.rawBomSchemaFor(name)!)).pages,
            {...draft.mergedBom, ...?draft.dynamicFormAnswers[name]},
          ),
    ];

/// Old summary `_canSubmit`: every unit type complete, installation images
/// complete, completion files ready, no stale dropdown answer.
bool solarCanSend(SolarInstallationDraft draft) => draft.canSubmit && solarInvalidDropdowns(draft).isEmpty;

/// A form step is done once its section was saved (only the two tracked
/// forms are; the others count as done when opened, as the old summary
/// did not require them).
bool solarFormDone(SolarInstallationDraft draft, String name) {
  final section = SolarInstallationDraft.trackedFormSection(name);
  return section == null || draft.isSectionSubmitted(section);
}

bool solarPhotosDone(SolarInstallationDraft draft) => draft.installationImagesComplete;

/// Titles of the steps that still block sending (R1: locked rows say what is
/// open).
List<String> solarOpenSteps(BuildContext context, SolarInstallationDraft draft) => [
      for (final type in draft.applicableTypes)
        if (!draft.completeFor(type)) context.ui(solarUnitLabel(type)),
      if (!solarPhotosDone(draft)) context.ui(SolarText.photos),
      for (final label in solarInvalidDropdowns(draft))
        '${context.ui(UiText(label, label))}: ${context.ui(SolarText.selectAvailable)}',
    ];

void refreshSolarCounts(BuildContext context) {
  try {
    context.read<ActivityFacilityCountsBloc>().add(const ActivityFacilityCountsEvent.fetch(forceRefresh: true));
  } catch (_) {}
}

/// Old summary `_refreshDocumentLocations`: files saved before the location
/// was known get it now.
void refreshSolarDocumentLocations(BuildContext context, SolarInstallationDraft draft) {
  void refreshList(List<SolarFileRef> files) {
    for (var i = 0; i < files.length; i++) {
      files[i] = refreshDocumentLocation(context, files[i]);
    }
  }

  refreshList(draft.completionReportFiles);
  for (final files in draft.installationMedia.values) {
    refreshList(files);
  }
  for (final asset in draft.assets.values) {
    refreshList(asset.images);
    refreshList(asset.videos);
    for (final entry in asset.assets) {
      final photo = entry.supportingPhoto;
      if (photo != null) entry.supportingPhoto = refreshDocumentLocation(context, photo);
    }
  }
}

/// Old summary `_startSubmission`: saves the draft and the payload in turn
/// (never at once: Isar's write lock), then hands the report to
/// `AssetSubmissionBloc`. Returns false when nothing was started.
Future<bool> startSolarSubmission(
  BuildContext context,
  SolarInstallationDraft draft, {
  required bool persistOtpApproval,
  required bool preserveExistingPayload,
}) async {
  refreshSolarDocumentLocations(context, draft);
  if (!solarCanSend(draft) || !draft.allDocumentsMetadataComplete) return false;
  final activityFacilityId = draft.workflow.activityFacility.id;
  final facilityId = draft.workflow.activityFacility.facilityId;
  if (activityFacilityId == null || facilityId == null) return false;
  final bloc = context.read<AssetSubmissionBloc>();
  try {
    if (persistOtpApproval) {
      await pendingSubmissionRepository.markOtpVerified(draft.workflow, workflowMode: draft.mode.name);
    }
    await installationDraftRepository.saveSolar(draft);
    await installationCacheRepository.ensureSubmissionPayload(
      activityFacilityId,
      () => buildSolarSubmissionPayload(
        draft,
        bomSchemas: [
          for (final name in draft.bomFormNames)
            if (assetMdmsRepository.rawBomSchemaFor(name) case final schema?) schema,
        ],
      ),
      preserveExisting: preserveExistingPayload,
    );
    bloc.add(SubmitAll(activityFacilityId: activityFacilityId, facilityId: facilityId));
  } catch (error) {
    bloc.add(SubmissionPreparationFailed(activityFacilityId: activityFacilityId, error: error));
  }
  return true;
}
