import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../../data/secure_storage/secureStore.dart';
import '../../model/amc/scheduled_visit.dart';
import '../../repositories/amc/amc_dynamic_form_repo.dart';
import '../../repositories/amc/amc_form_schema_repo.dart';
import '../../router/app_router.dart';
import '../../utils/amc/amc_utils.dart';
import '../../utils/dynamic_form_schema.dart';
import '../../utils/role_login_resolver.dart';
import '../i18n/amc_text.dart';
import '../i18n/ui_text.dart';
import '../report/form_page.dart';
import '../report/form_schema.dart';
import '../shell/bottom_nav.dart';
import 'amc_item.dart';

/// The AMC visit form document as stored (transformed MDMS schema), found
/// the way the old page found it: cached by name, by unique id, else the
/// MDMS document transformed and cached now. Swappable in tests.
Future<Map<String, dynamic>?> Function() loadAmcFormSchema = () async {
  final repo = AmcFormSchemaRepository();
  final cached = await repo.loadByName(amcFormSchemaKey) ?? await repo.loadByUniqueIdentifier(amcFormSchemaKey);
  if (cached != null) return cached;
  final docs = await repo.searchAMCFormConfigsRaw(useCacheRead: true);
  final doc = docs.where((d) => d['uniqueIdentifier']?.toString() == amcFormSchemaKey).firstOrNull ??
      docs.where((d) => d['data']?['name']?.toString() == amcFormSchemaKey).firstOrNull;
  if (doc == null) return null;
  final transformed = transformBomMdmsRecordToSchema(doc);
  final uid = doc['uniqueIdentifier']?.toString();
  if (uid != null && uid.isNotEmpty) transformed['uniqueIdentifier'] = uid;
  await repo.upsertTransformedSchema(transformed);
  return transformed;
};

/// The visit's starting answers (old `buildInitialAmcValues`: saved on the
/// phone, else the server's report with its reading photos, then the site
/// details). Swappable in tests.
Future<Map<String, dynamic>> Function(BuildContext context, ScheduledVisit visit, FormOrigin origin) loadAmcFormValues =
    (context, visit, origin) => buildInitialAmcValues(context: context, scheduledVisit: visit, origin: origin);

/// Stores the form as the old page's last "Next" did: the form document with
/// its values, then the visit's key/value map (blank values left out).
/// Swappable in tests.
Future<void> Function(ScheduledVisit visit, Map<String, dynamic> rawDoc, Map<String, dynamic> values) saveAmcForm =
    (visit, rawDoc, values) async {
  final repo = AmcDynamicFormRepository();
  final withValues = injectValuesIntoRawDoc(rawDoc: rawDoc, flatValues: values);
  await repo.saveLocal(
    scheduledVisitId: visit.id!,
    schemaKey: amcFormSchemaKey,
    rawDocWithValues: withValues,
    facilityId: null,
    assignUserUuid: await SecureStore().getSelectedIndividual(),
    formName: amcFormSchemaKey,
  );
  final update = Map<String, dynamic>.from(extractKVFromRawDoc(withValues))
    ..removeWhere((k, v) => v is String && v.trim().isEmpty);
  await repo.mergeKvForEntryKey(scheduledVisitId: visit.id!, userType: USER_TYPES.AMC.name, kvUpdate: update);
};

/// I3b: the AMC visit form on the new form renderer, replacing the old
/// multi-page `AmcDynamicFormPage`: every page as a card on one screen, the
/// site-dependent fields shown or hidden by their conditions, the decimal
/// readings and reading photos as their own fields. Saved the same way as
/// before, so the hub, the photo step and the sender see the same data.
/// Read-only for Pending approval / Approved visits.
@RoutePage(name: 'FieldAmcFormRoute')
class FieldAmcFormPage extends StatefulWidget {
  const FieldAmcFormPage({super.key, required this.visit, required this.origin});

  final ScheduledVisit visit;
  final FormOrigin origin;

  @override
  State<FieldAmcFormPage> createState() => _FieldAmcFormPageState();
}

class _FieldAmcFormPageState extends State<FieldAmcFormPage> {
  Map<String, dynamic>? _rawDoc;

  bool get _readOnly => widget.origin == FormOrigin.inboxSummary || widget.origin == FormOrigin.submitted;

  Future<LoadedFormPage?> _load() async {
    final raw = await loadAmcFormSchema();
    if (raw == null || widget.visit.id == null || !mounted) return null;
    final saved = await loadAmcFormValues(context, widget.visit, widget.origin);
    _rawDoc = raw;
    final schema = FormSchemaDef.fromTransformed(raw);
    return (schema: schema, values: {for (final f in schema.fields) f.key: initialFormValue(f, saved)});
  }

  Future<bool> _save(Map<String, dynamic> values) async {
    final raw = _rawDoc;
    if (raw == null) return false;
    try {
      await saveAmcForm(widget.visit, raw, values);
      return true;
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(AmcText.formSaveFailed), tone: FieldTone.error);
      return false;
    }
  }

  @override
  Widget build(BuildContext context) => FieldFormView(
        title: context.ui(AmcText.formStep),
        subtitle: AmcFacts(widget.visit).name,
        navTab: AppNavTab.amc,
        readOnly: _readOnly,
        saveKey: 'amc-form-save',
        load: _load,
        onSave: _save,
      );
}
