import 'package:digit_forms_engine/blocs/forms/forms.dart';
import 'package:digit_forms_engine/json_forms.dart';
import 'package:digit_forms_engine/models/property_schema/property_schema.dart';
import 'package:digit_forms_engine/models/schema_object/schema_object.dart';
import 'package:digit_ui_components/enum/app_enums.dart';
import 'package:digit_ui_components/theme/digit_extended_theme.dart';
import 'package:digit_ui_components/theme/spacers.dart';
import 'package:digit_ui_components/widgets/atoms/digit_button.dart';
import 'package:digit_ui_components/widgets/atoms/digit_info_card.dart';
import 'package:digit_ui_components/widgets/atoms/digit_stepper.dart';
import 'package:digit_ui_components/widgets/molecules/digit_card.dart';
import 'package:digit_ui_components/widgets/scrollable_content.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:reactive_forms/reactive_forms.dart';

import '../../blocs/selected_amc_origin/selected_amc_origin.dart';
import '../../data/secure_storage/secureStore.dart';
import '../../model/amc/scheduled_visit.dart';
import '../../repositories/amc/amc_dynamic_form_repo.dart';
import '../../repositories/amc/amc_form_schema_repo.dart';
import '../../router/app_router.dart';
import '../../utils/amc/amc_rejection_reasons.dart';
import '../../utils/amc/amc_utils.dart';
import '../../utils/dynamic_form_schema.dart';
import '../../utils/extensions.dart';
import '../../utils/i18_key_constants.dart' as i18;
import '../../utils/role_login_resolver.dart';
import '../../widgets/amc/amc_back_navigation_help_header.dart';
import '../../widgets/amc/amc_reading_fields.dart';
import '../../widgets/workflow_rejection_reasons.dart';

/// Ported from E4H `pages/amc_dynamic_form.dart`: the multi-page AMC report
/// form, rendered by `digit_forms_engine` from the MDMS schema
/// `AssetForm.AMC_SCHEDULED_MAINTENANCE`. One route per page; the last page
/// saves the answers locally and opens the media (photos) screen. Read-only
/// when opened from the inbox/submitted lists.
@RoutePage()
class AmcDynamicFormPage extends StatefulWidget {
  final String pageName;
  final String? schemaName;
  final String? uniqueIdentifier;
  final ScheduledVisit scheduledVisit;
  final FormOrigin origin;

  /// Opened from the new AMC report hub (A2): the last page goes back to
  /// the hub instead of opening the old photo page.
  final bool returnToHub;
  const AmcDynamicFormPage({
    super.key,
    @PathParam() required this.pageName,
    this.schemaName,
    this.uniqueIdentifier,
    required this.scheduledVisit,
    required this.origin,
    this.returnToHub = false,
  });

  @override
  State<AmcDynamicFormPage> createState() => _AmcDynamicFormPageState();
}

class _AmcDynamicFormPageState extends State<AmcDynamicFormPage> {
  final _repo = AmcFormSchemaRepository();
  bool _loadedOnce = false;

  String? _lastProjectId;
  Map<String, dynamic> _projectInitialKV = const {};
  int _formSeed = 0;
  static final Map<String, String> _schemaOwnerByVisit = {};
  String? get _visitId => widget.scheduledVisit.id;
  String? get _baseSchemaKey => widget.schemaName ?? widget.uniqueIdentifier;
  late FormsBloc _formsBloc;
  bool _isPreparingForm = false;
  bool _isNextLoading = false;

  Future<void> _loadInitialKVForProject() async {
    final kv = await buildInitialAmcValues(
        context: context,
        scheduledVisit: widget.scheduledVisit,
        origin: widget.origin);
    if (!mounted) return;
    setState(() {
      _projectInitialKV = kv;
      _formSeed++;
    });
  }

  Future<void> _ensureSchemaLoaded() async {
    final bloc = context.read<FormsBloc>();
    final baseKey = _baseSchemaKey;

    if (baseKey != null && _visitId != null) {
      final ownerVisitId = _schemaOwnerByVisit[baseKey];
      final isSameVisit = ownerVisitId != null && ownerVisitId == _visitId;

      if (isSameVisit && bloc.state.cachedSchemas.containsKey(baseKey)) {
        bloc.add(
          FormsUpdateEvent(
            schema: bloc.state.cachedSchemas[baseKey]!,
            schemaKey: baseKey,
          ),
        );
        return;
      }
    }

    Map<String, dynamic>? schemaJson;
    if (widget.schemaName != null) {
      schemaJson = await _repo.loadByName(widget.schemaName!);
    }
    schemaJson ??= (widget.uniqueIdentifier != null)
        ? await _repo.loadByUniqueIdentifier(widget.uniqueIdentifier!)
        : null;

    if (schemaJson == null) {
      try {
        final rawDocs = await _repo.searchAMCFormConfigsRaw(
          useCacheRead: true,
        );

        Map<String, dynamic>? chosen;
        if (widget.uniqueIdentifier != null) {
          chosen = rawDocs.firstWhere(
            (d) => d['uniqueIdentifier']?.toString() == widget.uniqueIdentifier,
            orElse: () => {},
          );
          if (chosen.isEmpty) chosen = null;
        }
        chosen ??= (widget.schemaName != null)
            ? (rawDocs.firstWhere(
                (d) => (d['data']?['name']?.toString() == widget.schemaName),
                orElse: () => {},
              ))
            : null;

        if (chosen != null && chosen.isNotEmpty) {
          final transformed = transformBomMdmsRecordToSchema(chosen);
          final uid = chosen['uniqueIdentifier']?.toString();
          if (uid != null && uid.isNotEmpty) {
            transformed['uniqueIdentifier'] = uid;
          }
          _repo.upsertTransformedSchema(transformed);
          schemaJson = transformed;
        }
      } catch (e, st) {
        debugPrint('Failed to load AMC form schema: $e\n$st');
      }
    }

    if (!mounted) return;

    if (schemaJson == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(context.translate(i18.amcCommon.loadingSchema))),
      );
      return;
    }

    final schemaObj = SchemaObject.fromJson(schemaJson);
    final cacheKey = baseKey ?? schemaObj.name;

    if (_visitId != null) {
      _schemaOwnerByVisit[cacheKey] = _visitId!;
    }

    await SecureStore().setRawSchemaDoc(cacheKey, Map.from(schemaJson));
    bloc.add(FormsUpdateEvent(schema: schemaObj, schemaKey: cacheKey));
  }

  bool get _isView =>
      widget.origin == FormOrigin.inboxSummary ||
      widget.origin == FormOrigin.submitted;

  /// Widgets for the page's `format: custom` fields (decimal readings
  /// and reading photos), which the forms engine draws from `childrens`.
  List<Map<String, Widget>> _customFields(
      BuildContext context, PropertySchema pageSchema) {
    final properties = pageSchema.properties ?? const {};
    return [
      for (final entry in properties.entries)
        if (entry.value.format == PropertySchemaFormat.custom)
          {
            entry.key: amcCustomFormField(
              fieldName: entry.key,
              label: entry.value.label == null
                  ? null
                  : context.translate(entry.value.label!),
              isRequired: entry.value.validations?.any(
                      (rule) => rule.type == 'required' && rule.value == true) ??
                  false,
              readOnly: _isView,
            ),
          },
    ];
  }

  void _popUntilThenRefreshOrigin(BuildContext context) {
    context
        .read<SelectedAmcOriginBloc>()
        .add(SelectedAmcOriginEvent.select(widget.origin));

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!context.mounted) return;
      if (widget.returnToHub) {
        context.router.popUntilRouteWithName(FieldAmcReportRoute.name);
        return;
      }
      context.router.push(const AmcMediaUploadRoute());
    });
  }

  void _prepareFormForCurrentVisit() {
    final formsBloc = context.read<FormsBloc>();

    final currentKey = currentSchemaKey(
      state: formsBloc.state,
      pageName: widget.pageName,
      schemaName: widget.schemaName,
      uniqueIdentifier: widget.uniqueIdentifier,
    );

    setState(() {
      _isPreparingForm = true;
      _projectInitialKV = const {};
    });

    if (currentKey != null) {
      formsBloc.add(FormsEvent.clearForm(schemaKey: currentKey));
    }

    Future(() async {
      await _ensureSchemaLoaded();
      await _loadInitialKVForProject();
      if (!mounted) return;
      setState(() {
        _lastProjectId = widget.scheduledVisit.id;
        _isPreparingForm = false;
      });
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _formsBloc = context.read<FormsBloc>();
    if (!_loadedOnce) {
      _loadedOnce = true;
      _prepareFormForCurrentVisit();
      return;
    }

    if (_lastProjectId != widget.scheduledVisit.id) {
      _prepareFormForCurrentVisit();
    }
  }

  @override
  void dispose() {
    final key = currentSchemaKey(
      state: _formsBloc.state,
      pageName: widget.pageName,
      schemaName: widget.schemaName,
      uniqueIdentifier: widget.uniqueIdentifier,
    );
    if (key != null) {
      _formsBloc.add(FormsEvent.clearForm(schemaKey: key));
    }
    super.dispose();
  }

  Future<void> _finalizeAndReturn({
    required SchemaObject schema,
    required String schemaKey,
  }) async {
    final formsBloc = context.read<FormsBloc>();
    final projectId = widget.scheduledVisit.id!;

    final Map<String, dynamic> flatValues = {};
    schema.pages.forEach((_, pageSchema) {
      pageSchema.properties?.forEach((propKey, propSchema) {
        flatValues[propKey] = propSchema.value;
      });
    });

    final rawDoc = await SecureStore().getRawSchemaDoc(schemaKey);
    if (rawDoc != null) {
      final withValues = injectValuesIntoRawDoc(
        rawDoc: rawDoc,
        flatValues: flatValues,
      );

      final assignUserUuid = await SecureStore().getSelectedIndividual();

      await AmcDynamicFormRepository().saveLocal(
        scheduledVisitId: projectId,
        schemaKey: schemaKey,
        rawDocWithValues: withValues,
        facilityId: null,
        assignUserUuid: assignUserUuid,
        formName: schemaKey,
      );

      final kvFromThisPage = extractKVFromRawDoc(withValues);
      final filtered = Map<String, dynamic>.from(kvFromThisPage)
        ..removeWhere((k, v) => v is String && v.trim().isEmpty);

      final existingAllKV =
          await AmcDynamicFormRepository().getScheduledVisitFormKV(
                scheduledVisitId: projectId,
                userType: USER_TYPES.AMC.name,
              ) ??
              <String, dynamic>{};

      // ignore: unused_local_variable
      bool changed = false;
      filtered.forEach((k, v) {
        if (!existingAllKV.containsKey(k)) {
          changed = true;
          return;
        }
        final prev = existingAllKV[k];
        if (prev is num && v is num) {
          if (prev != v) changed = true;
        } else {
          if ((prev?.toString() ?? '') != (v?.toString() ?? '')) changed = true;
        }
      });

      await AmcDynamicFormRepository().mergeKvForEntryKey(
        scheduledVisitId: projectId,
        userType: USER_TYPES.AMC.name,
        kvUpdate: filtered,
      );
    }

    formsBloc.add(FormsEvent.clearForm(schemaKey: schemaKey));
    if (!mounted) return;
    _popUntilThenRefreshOrigin(context);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: BlocConsumer<FormsBloc, FormsState>(
        listener: (context, state) async {
          if (state is FormsSubmittedState) return;
        },
        builder: (context, state) {
          final currentKey = currentSchemaKey(
              state: state,
              pageName: widget.pageName,
              schemaName: widget.schemaName,
              uniqueIdentifier: widget.uniqueIdentifier);
          if (_isPreparingForm || currentKey == null) {
            return const Center(child: CircularProgressIndicator());
          }
          final schemaObject = state.cachedSchemas[currentKey];
          if (schemaObject == null) {
            return Center(
                child:
                    Text(context.translate(i18.amcCommon.formSchemaMissing)));
          }
          if (schemaObject.pages[widget.pageName] == null) {
            Future.microtask(_ensureSchemaLoaded);
            return const Center(child: CircularProgressIndicator());
          }
          // Conditional fields decided once for this visit's site.
          final pageSchema = resolveAmcVisibility(
              schemaObject, widget.pageName, _projectInitialKV);

          final pageIndex =
              schemaObject.pages.keys.toList().indexOf(widget.pageName);

          final pageDefaults = subsetForPage(
            schemaObject,
            widget.pageName,
            _projectInitialKV,
          );

          return ReactiveFormBuilder(
            key: ValueKey(
                '${widget.scheduledVisit.id}::$currentKey::$pageIndex::$_formSeed'),
            form: () {
              final controls = JsonForms.getFormControls(pageSchema,
                  defaultValues: const {});
              final form = fb.group(controls);

              final propertyKeys =
                  (pageSchema.properties?.keys.toList() ?? const <String>[]);

              if (_projectInitialKV.isEmpty) {
                for (final k in propertyKeys) {
                  if (!form.contains(k)) continue;
                  final ctrl = form.control(k);

                  final schemaVal = pageSchema.properties?[k]?.value;
                  ctrl.reset(
                      value:
                          (schemaVal != null && schemaVal.toString().isNotEmpty)
                              ? schemaVal
                              : null,
                      updateParent: true,
                      emitEvent: false);
                }
                return form;
              }

              for (final k in propertyKeys) {
                if (!form.contains(k)) continue;
                final ctrl = form.control(k);

                if (pageDefaults.containsKey(k)) {
                  final raw = pageDefaults[k];
                  final coerced = coerceForControl(ctrl, raw);
                  ctrl.updateValue(coerced,
                      updateParent: true, emitEvent: false);
                  continue;
                } else {
                  final schemaVal = pageSchema.properties?[k]?.value;
                  if (schemaVal != null && schemaVal.toString().isNotEmpty) {
                    ctrl.updateValue(schemaVal,
                        updateParent: true, emitEvent: false);
                  } else {
                    ctrl.reset(
                        value: null, updateParent: true, emitEvent: false);
                  }
                }
              }
              return form;
            },
            builder: (context, formGroup, child) => ScrollableContent(
              enableFixedDigitButton: true,
              header: const Padding(
                padding: EdgeInsets.all(spacer2),
                child: BackNavigationHelpHeaderWidget(
                  showBackNavigation: true,
                  showHelp: false,
                ),
              ),
              footer: DigitCard(
                margin: const EdgeInsets.only(top: spacer2),
                children: [
                  ReactiveFormConsumer(
                    builder: (context, form, child) => DigitButton(
                      key: const ValueKey('amc-form-next'),
                      isDisabled: _isNextLoading,
                      label: _isNextLoading || _isPreparingForm
                          ? context.translate(i18.amcDynamicForm.loading)
                          : context.translate(pageSchema.actionLabel ??
                              i18.amcCommon.coreCommonNext),
                      onPressed: () async {
                        if (_isNextLoading || _isPreparingForm) return;
                        setState(() => _isNextLoading = true);
                        try {
                          final propKeys =
                              (pageSchema.properties?.keys.toList() ??
                                  <String>[]);
                          final missing = <String>[];
                          final invalid = <String>[];

                          for (final k in propKeys) {
                            // Fields hidden for this site have no input.
                            if (!isAmcFormInput(
                                pageSchema.properties![k]!)) {
                              continue;
                            }
                            if (form.contains(k)) {
                              final c = form.control(k);
                              c.markAsTouched();
                              c.updateValueAndValidity();
                              if (!c.valid) invalid.add(k);
                            } else {
                              missing.add(k);
                            }
                          }

                          // Read-only views just page through the report.
                          if (_isView) {
                            missing.clear();
                            invalid.clear();
                          }
                          if (missing.isNotEmpty) {
                            final first = missing.first;
                            final label = labelForKey(pageSchema, first);
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                  content: Text(
                                      '$label ${context.translate(i18.amcCommon.isRequired)}')),
                            );
                            return;
                          }
                          if (invalid.isNotEmpty) {
                            final first = invalid.first;
                            final label = labelForKey(pageSchema, first);

                            final c = form.control(first);
                            String? reason;
                            final errors = c.errors;
                            if (errors
                                .containsKey(ValidationMessage.required)) {
                              reason =
                                  context.translate(i18.amcCommon.isRequired);
                            } else if (errors
                                .containsKey(ValidationMessage.pattern)) {
                              reason = context
                                  .translate(i18.amcCommon.hasInvalidFormat);
                            } else if (errors
                                .containsKey(ValidationMessage.number)) {
                              reason =
                                  context.translate(i18.amcCommon.mustBeNumber);
                            } else if (errors
                                .containsKey(ValidationMessage.min)) {
                              reason =
                                  context.translate(i18.amcCommon.belowMinimum);
                            } else if (errors
                                .containsKey(ValidationMessage.max)) {
                              reason =
                                  context.translate(i18.amcCommon.aboveMaximum);
                            }

                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                  content: Text(reason == null
                                      ? '${context.translate(i18.amcCommon.pleaseCorrect)}: $label'
                                      : '$label $reason')),
                            );
                            return;
                          }

                          final values =
                              JsonForms.getFormValues(form, pageSchema);
                          final updatedPage = pageSchema.copyWith(
                            properties: Map.fromEntries(
                              pageSchema.properties?.entries.map(
                                    (e) => values.containsKey(e.key)
                                        ? MapEntry(
                                            e.key,
                                            e.value
                                                .copyWith(value: values[e.key]),
                                          )
                                        : MapEntry(e.key, e.value),
                                  ) ??
                                  [],
                            ),
                          );

                          context.read<FormsBloc>().add(
                                FormsUpdateEvent(
                                  schema: schemaObject.copyWith(
                                    pages: Map.fromEntries(
                                      schemaObject.pages.entries.map(
                                        (entry) => MapEntry(
                                          entry.key,
                                          entry.key == widget.pageName
                                              ? updatedPage
                                              : entry.value,
                                        ),
                                      ),
                                    ),
                                  ),
                                  schemaKey: currentKey,
                                ),
                              );

                          final lastPage = isLastPage(
                              schema: schemaObject, pageName: widget.pageName);
                          if (!lastPage) {
                            final keys = schemaObject.pages.keys.toList();
                            final idx = keys.indexOf(widget.pageName);
                            final next = (idx >= 0 && idx < keys.length - 1)
                                ? keys[idx + 1]
                                : null;
                            if (next == null) {
                              context.read<FormsBloc>().add(
                                  FormsEvent.submit(schemaKey: currentKey));
                            } else {
                              context.router.push(AmcDynamicFormRoute(
                                pageName: next,
                                scheduledVisit: widget.scheduledVisit,
                                schemaName: currentKey,
                                origin: widget.origin,
                                returnToHub: widget.returnToHub,
                              ));
                            }
                            return;
                          }
                          final updatedSchema = schemaObject.copyWith(
                            pages: Map.fromEntries(
                              schemaObject.pages.entries.map(
                                (entry) => MapEntry(
                                  entry.key,
                                  entry.key == widget.pageName
                                      ? updatedPage
                                      : entry.value,
                                ),
                              ),
                            ),
                          );

                          context.read<FormsBloc>().add(
                                FormsUpdateEvent(
                                    schema: updatedSchema,
                                    schemaKey: currentKey),
                              );
                          await _finalizeAndReturn(
                              schema: updatedSchema, schemaKey: currentKey);
                        } finally {
                          if (mounted) {
                            setState(() => _isNextLoading = false);
                          }
                        }
                      },
                      type: DigitButtonType.primary,
                      size: DigitButtonSize.large,
                      mainAxisSize: MainAxisSize.max,
                    ),
                  ),
                ],
              ),
              children: [
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: spacer4),
                  child: SizedBox(
                    height: spacer8,
                    child: DigitStepper(
                      activeIndex: pageIndex,
                      stepperList: List.generate(
                        schemaObject.pages.length,
                        (_) => const StepperData(),
                      ),
                      stepperDirection: Axis.horizontal,
                      inverted: true,
                    ),
                  ),
                ),
                const SizedBox(height: spacer3),
                // Reviewer's reasons while correcting a rejected report.
                if (widget.origin == FormOrigin.submitForApproval)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(
                        spacer2, 0, spacer2, spacer3),
                    child: WorkflowRejectionReasons(
                      panelKey: const ValueKey('amc-rejection-reasons'),
                      comments: amcRejectionReasons(widget.scheduledVisit),
                      showSectionLabel: true,
                    ),
                  ),
                DigitCard(
                  margin: const EdgeInsets.symmetric(horizontal: spacer2),
                  children: [
                    if (pageSchema.label != null)
                      Text(
                        context.translate(pageSchema.label!),
                        style: Theme.of(context)
                            .digitTextTheme(context)
                            .headingXl
                            .copyWith(color: theme.colorTheme.primary.primary2),
                      ),
                    // PRD 5.4.4: the N/A note at the top of every section.
                    InfoCard(
                      key: const ValueKey('amc-form-na-note'),
                      title: '',
                      type: InfoType.info,
                      description: context.translate(i18.amcForm.naNote),
                    ),
                    if (pageSchema.description != null)
                      Text(
                        context.translate(pageSchema.description!),
                        style: Theme.of(context)
                            .digitTextTheme(context)
                            .bodyS
                            .copyWith(color: theme.colorTheme.text.secondary),
                      ),
                    // Read-only views block input outright: the engine's
                    // radio buttons ignore `isView`.
                    AbsorbPointer(
                      absorbing: _isView,
                      child: JsonForms(
                        currentSchemaKey: currentKey,
                        propertySchema: pageSchema,
                        pageName: widget.pageName,
                        childrens: _customFields(context, pageSchema),
                        defaultValues: pageDefaults,
                        isView: _isView,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
