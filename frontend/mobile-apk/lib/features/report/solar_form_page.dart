import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../../model/solar_installation_draft.dart';
import '../../repositories/asset_mdms_repository.dart';
import '../../repositories/installation_draft_repository.dart';
import '../../router/app_router.dart';
import '../../utils/dynamic_form_schema.dart';
import '../i18n/solar_text.dart';
import '../i18n/ui_text.dart';
import '../shell/bottom_nav.dart';
import 'form_page.dart';
import 'form_schema.dart';
import 'solar_report_data.dart';

/// The raw MDMS BOM form for [name]; swappable in tests.
Future<Map<String, dynamic>?> Function(String name) loadBomFormSchema = (name) async {
  await assetMdmsRepository.load();
  return assetMdmsRepository.rawBomSchemaFor(name);
};

/// I3: a BOM form of the solar report (Luminaries, Load Wiring, RMS, Solar
/// System, System Parameters; Associated Machines read-only) on the new form
/// renderer, replacing the old dynamic form page. All its pages show as
/// cards on one screen. Values start from the BOM and the saved answers (as
/// before) and are stored the same way: in the form's answers and the merged
/// BOM, saved on the phone; the two tracked forms also mark their section
/// saved. Back keeps what was typed, as the old page did.
@RoutePage(name: 'FieldSolarFormRoute')
class FieldSolarFormPage extends StatefulWidget {
  const FieldSolarFormPage({super.key, required this.draft, required this.schemaName, this.readOnly = false});

  final SolarInstallationDraft draft;
  final String schemaName;
  final bool readOnly;

  @override
  State<FieldSolarFormPage> createState() => _FieldSolarFormPageState();
}

class _FieldSolarFormPageState extends State<FieldSolarFormPage> {
  SolarInstallationDraft get _draft => widget.draft;
  bool get _machines => isAssociatedMachinesForm(widget.schemaName);
  bool get _readOnly => widget.readOnly || _draft.isReadOnly || _machines;

  Future<LoadedFormPage?> _load() async {
    final raw = await loadBomFormSchema(widget.schemaName);
    if (raw == null) return null;
    final schema = FormSchemaDef.fromTransformed(transformBomMdmsRecordToSchema(raw));
    // Old page: answers first from the BOM and this form's saved answers
    // (associated machines: their own values), then the read-only unit
    // fields' defaults.
    final saved = _machines
        ? Map<String, dynamic>.from(_draft.associatedMachineValues)
        : <String, dynamic>{..._draft.mergedBom, ...?_draft.dynamicFormAnswers[widget.schemaName]};
    final units = readOnlyBomUnitDefaults(raw);
    return (
      schema: schema,
      values: {for (final f in schema.fields) f.key: units.containsKey(f.key) ? units[f.key] : initialFormValue(f, saved)},
    );
  }

  /// Old page `_persist`: the answers go into the form's answers and the
  /// merged BOM, and are saved on the phone.
  void _persist(Map<String, dynamic> values) {
    if (_readOnly) return;
    _draft.dynamicFormAnswers.putIfAbsent(widget.schemaName, () => <String, dynamic>{}).addAll(values);
    _draft.mergedBom.addAll(values);
    installationDraftRepository.saveSolarSoon(_draft);
  }

  Future<bool> _save(Map<String, dynamic> values) async {
    _persist(values);
    final section = SolarInstallationDraft.trackedFormSection(widget.schemaName);
    if (section == null) return true;
    try {
      await submitSolarSection(_draft, section);
      return true;
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(SolarText.sectionSaveFailed), tone: FieldTone.error);
      return false;
    }
  }

  @override
  Widget build(BuildContext context) => FieldFormView(
        title: context.ui(solarFormLabel(widget.schemaName)),
        subtitle: _draft.facilityName,
        navTab: AppNavTab.installations,
        readOnly: _readOnly,
        saveKey: 'solar-form-save',
        load: _load,
        onSave: _save,
        onLeave: _persist,
      );
}
