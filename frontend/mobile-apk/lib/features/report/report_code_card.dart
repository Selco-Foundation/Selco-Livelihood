import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../repositories/installation_cache_repo.dart';
import '../../repositories/operation_progress_repo.dart';
import '../../repositories/otp_repository.dart';
import '../../repositories/pending_submission_repository.dart';
import '../i18n/solar_text.dart';
import '../i18n/ui_text.dart';

/// The end user code service; tests set their own.
OtpRepository? reportOtpOverride;
OtpRepository get _otp => reportOtpOverride ?? otpRepository;

/// End user code card of a report (old `OtpVerificationWidget`, used by the
/// solar summary and the machine form): request a code, enter it, resend,
/// verify. A code asked for or checked on this phone stays so.
///
/// [canStart] is asked before a request: false keeps the card closed (the
/// page shows what is still missing, R7). [onVerified] runs once the code is
/// accepted; the page sends the report there.
class ReportCodeCard extends StatefulWidget {
  const ReportCodeCard({
    super.key,
    required this.workflow,
    required this.workflowMode,
    required this.keyPrefix,
    required this.onVerified,
    required this.onVerifiedChanged,
    this.canStart,
    this.onRequested,
  });

  final ActivityFacilityWorkflow workflow;
  final String workflowMode;
  final String keyPrefix;
  final Future<void> Function() onVerified;
  final ValueChanged<bool> onVerifiedChanged;
  final bool Function()? canStart;
  final VoidCallback? onRequested;

  @override
  State<ReportCodeCard> createState() => _ReportCodeCardState();
}

class _ReportCodeCardState extends State<ReportCodeCard> {
  final _code = TextEditingController();
  bool _requested = false;
  bool _verified = false;
  bool _busy = false;
  String? _codeError;

  String get _id => widget.workflow.activityFacility.id ?? '';
  ValueKey<String> _key(String name) => ValueKey('${widget.keyPrefix}-code-$name');

  @override
  void initState() {
    super.initState();
    unawaited(_restore());
  }

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _restore() async {
    if (_id.isEmpty) return;
    final record = await pendingSubmissionRepository.read(_id);
    // Old pages: a code from an earlier attempt of a rejected report is
    // dropped with what was queued for it.
    if (widget.workflowMode == 'resubmission' && record != null && !record.matchesAttempt(widget.workflow, widget.workflowMode)) {
      await pendingSubmissionRepository.remove(_id);
      await installationCacheRepository.putJson('submission-payload', _id, null);
      await operationProgressRepository.clearJob(_id);
      return;
    }
    if (!mounted || record == null) return;
    setState(() {
      _requested = record.otpRequested || record.otpVerified;
      _verified = record.otpVerified;
    });
    widget.onVerifiedChanged(_verified);
  }

  void _toast(String text, FieldTone tone) => showFieldToast(context, title: text, tone: tone);

  Future<void> _request({required bool resend}) async {
    if (_busy || _verified || _id.isEmpty) return;
    if (widget.canStart?.call() == false) return;
    setState(() => _busy = true);
    final result = resend ? await _otp.resend(_id) : await _otp.generate(_id);
    if (!mounted) return;
    setState(() {
      _busy = false;
      if (result.success) _requested = true;
      if (resend) _code.clear();
    });
    final ok = resend ? SolarText.codeResent : SolarText.codeSent;
    _toast(result.success ? context.ui(ok) : result.message ?? context.ui(SolarText.codeFailed),
        result.success ? FieldTone.success : FieldTone.error);
    if (!result.success || resend) return;
    await pendingSubmissionRepository.markOtpRequested(widget.workflow, workflowMode: widget.workflowMode);
    widget.onRequested?.call();
  }

  Future<void> _verify() async {
    if (_busy || _verified || !_requested) return;
    final code = _code.text.trim();
    // Validate on tap (R7).
    if (code.isEmpty) {
      setState(() => _codeError = context.ui(SolarText.codeRequired));
      return;
    }
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      _busy = true;
      _codeError = null;
    });
    final result = await _otp.validate(_id, code);
    if (!mounted) return;
    setState(() {
      _busy = false;
      _verified = result.success;
      if (!result.success) _codeError = result.message ?? context.ui(SolarText.codeRequired);
    });
    if (!result.success) return;
    widget.onVerifiedChanged(true);
    _toast(context.ui(SolarText.codeVerified), FieldTone.success);
    await widget.onVerified();
  }

  @override
  Widget build(BuildContext context) {
    return FieldSectionCard(
      key: ValueKey('${widget.keyPrefix}-code-card'),
      icon: FieldIcons.lock,
      title: context.ui(SolarText.codeTitle),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text(context.ui(SolarText.codeHelp), style: FieldText.body9.copyWith(color: FieldColors.textSecondary)),
        const SizedBox(height: FieldSpace.s4),
        if (_verified)
          FieldNotice(context.ui(SolarText.codeVerified), tone: FieldTone.success)
        else if (!_requested)
          FieldButton.secondary(
            key: _key('request'),
            label: context.ui(SolarText.requestCode),
            fullWidth: true,
            processing: _busy,
            onPressed: _busy ? null : () => _request(resend: false),
          )
        else ...[
          FieldInput(
            key: _key('field'),
            label: context.ui(SolarText.enterCode),
            controller: _code,
            keyboardType: TextInputType.number,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            error: _codeError,
            enabled: !_busy,
            onChanged: (_) {
              if (_codeError != null) setState(() => _codeError = null);
            },
          ),
          const SizedBox(height: FieldSpace.s3),
          Row(children: [
            Expanded(
              child: FieldButton.secondary(
                key: _key('resend'),
                label: context.ui(SolarText.resendCode),
                fullWidth: true,
                onPressed: _busy ? null : () => _request(resend: true),
              ),
            ),
            const SizedBox(width: FieldSpace.s3),
            Expanded(
              child: FieldButton(
                key: _key('verify'),
                label: context.ui(SolarText.verify),
                fullWidth: true,
                processing: _busy,
                onPressed: _busy ? null : _verify,
              ),
            ),
          ]),
        ],
        const SizedBox(height: FieldSpace.s4),
        FieldNotice(context.ui(SolarText.codeNetwork), tone: FieldTone.info),
      ]),
    );
  }
}
