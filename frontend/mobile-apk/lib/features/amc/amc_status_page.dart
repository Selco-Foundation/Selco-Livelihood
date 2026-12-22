import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../../model/amc/scheduled_visit.dart';
import '../../repositories/amc/amc_system_status_repo.dart';
import '../../router/app_router.dart';
import '../../utils/amc/amc_utils.dart';
import '../i18n/amc_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_header.dart';
import '../shell/bottom_nav.dart';

/// A2 System status step (old `AmcSystemStatusPage`): "Is the end user using
/// the system?" and "Is the system functional?" (solar only), both required.
/// Save keeps them on the phone; a "No" for functional also tells the Program
/// POC once per activity, or queues that until the phone is online (same
/// repository and messages as before). Neither blocks the report. Read-only
/// for a sent report. Pops `true` once saved.
@RoutePage(name: 'FieldAmcStatusRoute')
class FieldAmcStatusPage extends StatefulWidget {
  const FieldAmcStatusPage({super.key, required this.visit, required this.origin, this.repository});

  final ScheduledVisit visit;
  final FormOrigin origin;

  /// For tests; the app uses the default repository.
  final AmcSystemStatusRepository? repository;

  @override
  State<FieldAmcStatusPage> createState() => _FieldAmcStatusPageState();
}

class _FieldAmcStatusPageState extends State<FieldAmcStatusPage> {
  late final AmcSystemStatusRepository _repository = widget.repository ?? AmcSystemStatusRepository();

  bool? _inUse;
  bool? _functional;
  bool _loading = true;
  bool _saving = false;
  bool _showErrors = false;

  bool get _readOnly => widget.origin == FormOrigin.inboxSummary || widget.origin == FormOrigin.submitted;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final saved = await _repository.load(widget.visit);
    if (!mounted) return;
    setState(() {
      _inUse = saved?.isSystemInUse;
      _functional = saved?.isSystemFunctional;
      _loading = false;
    });
  }

  Future<void> _save() async {
    if (_loading || _saving) return;
    final inUse = _inUse;
    final functional = _functional;
    // Validate on tap; the button is never disabled to show "required" (R7).
    if (inUse == null || functional == null) {
      setState(() => _showErrors = true);
      return;
    }
    setState(() => _saving = true);
    AmcSystemStatusSaveResult result;
    try {
      result = await _repository.save(visit: widget.visit, isSystemInUse: inUse, isSystemFunctional: functional);
    } catch (_) {
      if (mounted) {
        setState(() => _saving = false);
        showFieldToast(context, title: context.ui(AmcText.saveFailed), tone: FieldTone.error);
      }
      return;
    }
    if (!mounted) return;
    setState(() => _saving = false);
    final (text, tone) = switch (result) {
      AmcSystemStatusSaveResult.notified => (AmcText.pocNotified, FieldTone.success),
      AmcSystemStatusSaveResult.queued => (AmcText.pocQueued, FieldTone.info),
      AmcSystemStatusSaveResult.notifyFailed => (AmcText.pocFailed, FieldTone.warning),
      AmcSystemStatusSaveResult.saved => (null, FieldTone.info),
    };
    if (text != null) showFieldToast(context, title: context.ui(text), tone: tone);
    await context.router.maybePop(true);
  }

  Widget _question({
    required Key key,
    required UiText question,
    UiText? hint,
    required bool? value,
    required ValueChanged<bool> onChanged,
  }) {
    final error = _showErrors && value == null;
    return Column(
      key: key,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('${context.ui(question)} *', style: FieldText.body7),
        if (hint != null) ...[
          const SizedBox(height: FieldSpace.s1),
          Text(context.ui(hint), style: FieldText.caption.copyWith(color: FieldColors.textSecondary)),
        ],
        const SizedBox(height: FieldSpace.s2),
        for (final option in const [true, false])
          FieldRadio<bool>(
            key: ValueKey('${(key as ValueKey).value}-${option ? 'yes' : 'no'}'),
            value: option,
            groupValue: value,
            label: context.ui(option ? AmcText.yes : AmcText.no),
            onChanged: _readOnly || _saving
                ? null
                : (v) => setState(() {
                      onChanged(v);
                    }),
          ),
        if (error)
          Text(context.ui(AmcText.required), style: FieldText.caption.copyWith(color: FieldColors.error)),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return FieldPageScaffold(
      header: appHeader(context),
      bottomNav: appBottomNav(context, AppNavTab.amc),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldPageTitle(
            context.ui(AmcText.statusStep),
            onBack: () => context.router.maybePop(),
            backLabel: context.ui(ShellText.back),
          ),
          const SizedBox(height: FieldSpace.s1),
          Text(context.ui(AmcText.statusDescription), style: FieldText.body9.copyWith(color: FieldColors.textSecondary)),
          const SizedBox(height: FieldSpace.s5),
          if (_loading)
            const Padding(padding: EdgeInsets.all(FieldSpace.s8), child: Center(child: FieldSpinner()))
          else ...[
            FieldCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _question(
                    key: const ValueKey('amc-status-in-use'),
                    question: AmcText.inUseQuestion,
                    value: _inUse,
                    onChanged: (v) => _inUse = v,
                  ),
                  const SizedBox(height: FieldSpace.s5),
                  _question(
                    key: const ValueKey('amc-status-functional'),
                    question: AmcText.functionalQuestion,
                    hint: AmcText.functionalSolarOnly,
                    value: _functional,
                    onChanged: (v) => _functional = v,
                  ),
                ],
              ),
            ),
            if (!_readOnly) ...[
              const SizedBox(height: FieldSpace.s6),
              FieldButton(
                key: const ValueKey('amc-status-save'),
                label: context.ui(AmcText.save),
                size: FieldButtonSize.md,
                fullWidth: true,
                processing: _saving,
                onPressed: _saving ? null : _save,
              ),
            ],
          ],
        ],
      ),
    );
  }
}
