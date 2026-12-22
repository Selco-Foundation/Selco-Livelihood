import 'dart:async';
import 'dart:io';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';

import '../../router/app_router.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/solar_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_header.dart';
import '../shell/bottom_nav.dart';
import 'file_viewer_page.dart';
import 'form_schema.dart';
import 'report_photo.dart';

/// A loaded MDMS form: its schema and the values to start from.
typedef LoadedFormPage = ({FormSchemaDef schema, Map<String, dynamic> values});

/// The new form renderer's screen (I3 solar BOM forms, I3b the AMC visit
/// form): every page of the form as a collapsible card on one screen, the
/// fields drawn from the MDMS schema (visibility conditions, required and
/// other rules, stale dropdown answers). Save checks everything on tap (R7),
/// hands the values to [onSave] and goes back; Back hands what was typed to
/// [onLeave] (old pages kept it).
class FieldFormView extends StatefulWidget {
  const FieldFormView({
    super.key,
    required this.title,
    required this.subtitle,
    required this.navTab,
    required this.load,
    required this.onSave,
    this.onLeave,
    this.readOnly = false,
    this.saveKey = 'form-save',
  });

  final String title;
  final String subtitle;
  final AppNavTab navTab;
  final Future<LoadedFormPage?> Function() load;

  /// Stores the values (as the old engine stored them); false when it failed
  /// (the backend says why).
  final Future<bool> Function(Map<String, dynamic> values) onSave;
  final void Function(Map<String, dynamic> values)? onLeave;
  final bool readOnly;
  final String saveKey;

  @override
  State<FieldFormView> createState() => _FieldFormViewState();
}

class _FieldFormViewState extends State<FieldFormView> {
  FormSchemaDef? _schema;
  bool _loading = true;
  bool _saving = false;

  /// Save was tapped: from then on, problems are shown under their fields.
  bool _checked = false;
  bool _saved = false;

  /// The photo field being filled.
  String? _busy;
  final Map<String, dynamic> _values = {};
  final Map<String, TextEditingController> _text = {};

  bool get _readOnly => widget.readOnly;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final c in _text.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    LoadedFormPage? loaded;
    try {
      loaded = await widget.load();
    } catch (_) {
      loaded = null;
    }
    if (!mounted) return;
    setState(() {
      _schema = loaded?.schema;
      if (loaded != null) _values.addAll(loaded.values);
      _loading = false;
    });
  }

  String _tr(String key) => context.ui(UiText(key, key));
  String? _t(String? key) => key == null || key.isEmpty ? null : tidyFormTitle(_tr(key));

  TextEditingController _controller(FormFieldDef f) =>
      _text.putIfAbsent(f.key, () => TextEditingController(text: _values[f.key]?.toString() ?? ''));

  Map<String, dynamic> get _ctx => _schema == null ? const {} : formVisibilityContext(_schema!, _values);

  /// A dropdown answer no longer among today's options (old
  /// `DropdownOptionValidator`).
  bool _stale(FormFieldDef f) {
    if (f.kind != FormFieldKind.dropdown) return false;
    final v = _values[f.key]?.toString() ?? '';
    return v.isNotEmpty && !f.options.any((o) => o.code == v);
  }

  /// What is wrong with [f] now (null: nothing), as text.
  String? _problem(FormFieldDef f) {
    if (f.readOnly || !formFieldShown(f, _ctx)) return null;
    if (_stale(f)) return context.ui(ReportText.selectAvailable);
    if (f.required && !isFormValueFilled(_values[f.key])) return context.ui(SolarText.required);
    final v = _values[f.key]?.toString() ?? '';
    if (f.kind == FormFieldKind.phone && v.trim().isNotEmpty && !isValidMobile(v)) {
      return context.ui(ReportText.invalidMobile);
    }
    final rule = formRuleError(f, _values[f.key]);
    return rule == null ? null : _tr(rule);
  }

  Map<String, dynamic> _toStore() => {
        for (final f in _schema!.fields) f.key: formValueToStore(f, _values[f.key]),
      };

  void _persist() {
    if (_readOnly || _schema == null) return;
    widget.onLeave?.call(_toStore());
  }

  Future<void> _save() async {
    final schema = _schema;
    if (schema == null || _saving) return;
    if (_readOnly) {
      await context.router.maybePop();
      return;
    }
    final problems = [
      for (final f in schema.fields)
        if (_problem(f) != null) _t(f.label) ?? f.key,
    ];
    if (problems.isNotEmpty) {
      setState(() => _checked = true);
      showFieldToast(
        context,
        title: context.ui(SolarText.fixFields),
        body: context.uiArgs(SolarText.stillOpen, {'steps': problems.join(', ')}),
        tone: FieldTone.warning,
      );
      return;
    }
    setState(() => _saving = true);
    final ok = await widget.onSave(_toStore());
    if (!mounted) return;
    if (!ok) {
      setState(() => _saving = false);
      return;
    }
    _saved = true;
    showFieldToast(context, title: context.uiArgs(SolarText.unitSaved, {'page': widget.title}), tone: FieldTone.success);
    await context.router.maybePop();
  }

  Future<void> _addPhoto(FormFieldDef f, String? label) async {
    if (_busy != null) return;
    setState(() => _busy = f.key);
    try {
      final paths = await pickReportPhotos(context, title: label ?? f.key);
      if (mounted && paths.isNotEmpty) setState(() => _values[f.key] = paths.last);
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Widget _photo(FormFieldDef f, String? label, String? error, {required bool readOnly}) {
    final v = _values[f.key]?.toString().trim() ?? '';
    final local = v.isNotEmpty && !readOnly && File(v).existsSync();
    final name = v.split('/').last;
    return FieldPhotoField(
      key: ValueKey('form-${f.key}'),
      label: label ?? f.key,
      required: f.required,
      max: 1,
      photos: [
        if (v.isNotEmpty)
          local ? FieldPhotoItem(image: FileImage(File(v)), name: name) : FieldPhotoItem.file(name: name, icon: FieldIcons.file),
      ],
      busy: _busy == f.key,
      onAdd: readOnly || v.isNotEmpty ? null : () => _addPhoto(f, label),
      onRemove: readOnly ? null : (_) => setState(() => _values[f.key] = null),
      onOpen: (_) => openReportPhoto(context, path: v, name: name, kind: 'image'),
      addText: context.ui(ReportText.addPhoto),
      addLabel: context.ui(ReportText.addPhoto),
      removeLabel: context.ui(ReportText.removePhoto),
      error: error,
    );
  }

  Widget _field(FormFieldDef f) {
    final label = _t(f.label);
    final help = _t(f.help);
    final error = _checked || _stale(f) ? _problem(f) : null;
    if (f.kind == FormFieldKind.photo) return _photo(f, label, error, readOnly: _readOnly || f.readOnly);
    if (_readOnly || f.readOnly) {
      return FieldInput(
        key: ValueKey('form-ro-${f.key}'),
        label: label,
        helper: help,
        enabled: false,
        initialValue: formValueText(f, _values, _tr),
      );
    }
    switch (f.kind) {
      case FormFieldKind.multiSelect:
        final picked = formChoices(_values[f.key]);
        return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (label != null) ...[FieldLabel(label, required: f.required), const SizedBox(height: FieldSpace.s1)],
          for (final o in f.options)
            FieldCheckbox(
              dense: true,
              label: _tr(o.name),
              value: picked.contains(o.code),
              onChanged: (v) => setState(() {
                final next = [...picked]..remove(o.code);
                if (v) next.add(o.code);
                // Kept as the old engine kept it: codes joined by '.'.
                _values[f.key] = next.join('.');
              }),
            ),
          if (help != null || error != null) FieldHelperText(helper: help, error: error),
        ]);
      case FormFieldKind.dropdown:
        final value = _values[f.key]?.toString();
        final options = [for (final o in f.options) FieldOption(o.code, _tr(o.name))];
        // A saved value missing from today's list still shows, marked.
        if (value != null && value.isNotEmpty && !options.any((o) => o.value == value)) {
          options.add(FieldOption(value, _tr(value)));
        }
        return FieldDropdown<String>(
          key: ValueKey('form-${f.key}'),
          label: label,
          required: f.required,
          helper: help,
          error: error,
          placeholder: _t(f.placeholder) ?? context.ui(ReportText.select),
          options: options,
          value: value == null || value.isEmpty ? null : value,
          onChanged: (v) => setState(() => _values[f.key] = v),
        );
      case FormFieldKind.date:
        final d = _values[f.key] is DateTime ? _values[f.key] as DateTime : DateTime.tryParse('${_values[f.key] ?? ''}');
        return FieldPickerField(
          key: ValueKey('form-${f.key}'),
          label: label,
          required: f.required,
          helper: help,
          error: error,
          valueText: d == null ? null : DateFormat('d MMMM y').format(d),
          placeholder: context.ui(ReportText.pickSelect),
          onTap: () async {
            final picked = await showFieldDatePicker(
              context,
              initial: d,
              firstDate: DateTime(2000),
              lastDate: f.allowFuture ? DateTime(2100) : DateUtils.dateOnly(DateTime.now()),
              title: context.ui(ReportText.pickDate),
              cancelLabel: context.ui(ReportText.cancel),
              selectLabel: context.ui(ReportText.pickSelect),
            );
            if (picked != null && mounted) setState(() => _values[f.key] = formValueToStore(f, picked));
          },
        );
      case FormFieldKind.time:
        final hm = parseFormTime(_values[f.key]);
        final time = hm == null ? null : TimeOfDay(hour: int.parse(hm.substring(0, 2)), minute: int.parse(hm.substring(3)));
        return FieldPickerField(
          key: ValueKey('form-${f.key}'),
          label: label,
          required: f.required,
          helper: help,
          error: error,
          icon: FieldIcons.clock,
          // Stored and shown as HH:mm (old recording time field).
          valueText: hm,
          placeholder: context.ui(ReportText.pickSelect),
          onTap: () async {
            final picked = await showFieldTimePicker(
              context,
              initial: time,
              title: context.ui(ReportText.pickTime),
              cancelLabel: context.ui(ReportText.cancel),
              selectLabel: context.ui(ReportText.pickSelect),
            );
            if (picked != null && mounted) {
              setState(() => _values[f.key] =
                  '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}');
            }
          },
        );
      case FormFieldKind.photo:
        return _photo(f, label, error, readOnly: false);
      case FormFieldKind.text:
      case FormFieldKind.number:
      case FormFieldKind.phone:
      case FormFieldKind.decimal:
        final digits = f.kind == FormFieldKind.number || f.kind == FormFieldKind.phone;
        return FieldInput(
          key: ValueKey('form-${f.key}'),
          label: label,
          required: f.required,
          helper: help,
          placeholder: _t(f.placeholder) ??
              context.ui(switch (f.kind) {
                FormFieldKind.phone => ReportText.enterMobile,
                FormFieldKind.number || FormFieldKind.decimal => ReportText.enterNumber,
                _ => ReportText.enterValue,
              }),
          suffix: f.unit,
          controller: _controller(f),
          keyboardType: switch (f.kind) {
            FormFieldKind.number => TextInputType.number,
            FormFieldKind.decimal => const TextInputType.numberWithOptions(decimal: true),
            FormFieldKind.phone => TextInputType.phone,
            _ => TextInputType.text,
          },
          error: error,
          inputFormatters: digits
              ? [FilteringTextInputFormatter.digitsOnly]
              // Old reading field: digits with at most one decimal point.
              : f.kind == FormFieldKind.decimal
                  ? [FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d*'))]
                  : null,
          maxLength: f.kind == FormFieldKind.phone ? 10 : null,
          onChanged: (v) => setState(() => _values[f.key] = v),
        );
    }
  }

  Widget _group(FormGroupDef g, bool first) {
    final ctx = _ctx;
    final fields = g.visibleFields.where((f) => formFieldShown(f, ctx)).toList();
    final open = _readOnly ? 0 : fields.where((f) => _problem(f) != null).length;
    final (heading, title) = splitNumberedTitle(tidyFormTitle(_tr(g.title)));
    final description = [heading, _t(g.description)].whereType<String>().join('\n');
    return FieldSectionCard(
      icon: FieldIcons.clipboardList,
      title: title,
      description: description.isEmpty ? null : description,
      collapsible: true,
      initiallyOpen: first || _checked,
      trailing: _checked && open > 0
          ? FieldChip(context.uiArgs(ReportText.toFill, {'n': open}), tone: FieldChipTone.warning)
          : null,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        for (var i = 0; i < fields.length; i++) ...[
          if (i > 0) const SizedBox(height: FieldSpace.s4),
          _field(fields[i]),
        ],
      ]),
    );
  }

  @override
  Widget build(BuildContext context) {
    final schema = _schema;
    final ctx = _ctx;
    final groups =
        schema?.groups.where((g) => g.visibleFields.any((f) => formFieldShown(f, ctx))).toList() ?? const <FormGroupDef>[];
    return PopScope(
      canPop: !_saving,
      // Old pages: leaving keeps what was typed.
      onPopInvoked: (didPop) {
        if (didPop && !_saved) _persist();
      },
      child: FieldPageScaffold(
        header: appHeader(context),
        bottomNav: appBottomNav(context, widget.navTab),
        body: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          FieldPageTitle(
            widget.title,
            onBack: _saving ? null : () => context.router.maybePop(),
            backLabel: context.ui(ShellText.back),
          ),
          const SizedBox(height: FieldSpace.s1),
          Text(widget.subtitle, style: FieldText.body9.copyWith(color: FieldColors.textSecondary)),
          const SizedBox(height: FieldSpace.s4),
          if (_loading)
            const Padding(padding: EdgeInsets.all(FieldSpace.s8), child: Center(child: FieldSpinner()))
          else if (schema == null)
            FieldNotice(context.ui(ReportText.formMissing), tone: FieldTone.warning)
          else ...[
            for (var i = 0; i < groups.length; i++) ...[
              if (i > 0) const SizedBox(height: FieldSpace.s3),
              _group(groups[i], i == 0),
            ],
            const SizedBox(height: FieldSpace.s6),
            FieldButton(
              key: ValueKey(widget.saveKey),
              label: context.ui(_readOnly ? ShellText.back : SolarText.save),
              fullWidth: true,
              processing: _saving,
              onPressed: _save,
            ),
          ],
        ]),
      ),
    );
  }
}
