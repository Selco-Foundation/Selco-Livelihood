import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/amc_otp/amc_otp.dart';
import '../../model/amc/scheduled_visit.dart';
import '../../router/app_router.dart';
import '../../utils/amc/amc_utils.dart';
import '../i18n/amc_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_header.dart';
import '../shell/bottom_nav.dart';
import 'amc_item.dart';

/// Length of the end user's code (old OTP boxes).
const kAmcCodeLength = 4;

/// A3 end user code (old `AmcOtpPage`): who the code went to, the 4-digit
/// code, Resend, the no-network note and Submit, on the same `AmcOtpBloc`
/// (`SUBMIT_OTP`, `_resend_otp`). Opened right after a send from the report
/// hub, or from the list's Pending code tab.
///
/// Done: back to Home → AMC list on the tab the visit moved to (R1). Back
/// before the code: to the list when opened from it; after a send, Home → AMC
/// list on Pending code, never back to the sent report.
@RoutePage(name: 'FieldAmcCodeRoute')
class FieldAmcCodePage extends StatefulWidget {
  const FieldAmcCodePage({super.key, required this.visit});

  final ScheduledVisit visit;

  @override
  State<FieldAmcCodePage> createState() => _FieldAmcCodePageState();
}

class _FieldAmcCodePageState extends State<FieldAmcCodePage> {
  final _code = TextEditingController();
  String? _error;

  /// Set on the first Submit tap; later Submits wait for the bloc's reply.
  bool _submitting = false;
  bool _resending = false;

  String get _id => widget.visit.id ?? '';

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  bool get _fromList {
    final stack = context.router.stack;
    return stack.length > 1 && stack[stack.length - 2].name == FieldAmcRoute.name;
  }

  void _toList(AmcTab tab) => context.router.replaceAll([const FieldHomeRoute(), FieldAmcRoute(initialTab: tab.name)]);

  void _back() => _fromList ? context.router.maybePop() : _toList(AmcTab.pendingCode);

  void _submit() {
    if (_submitting || _resending || _id.isEmpty) return;
    final code = _code.text.trim();
    // Validate on tap; Submit is never disabled to show "required" (R7).
    if (code.length != kAmcCodeLength) {
      setState(() => _error = context.ui(AmcText.codeRequired));
      return;
    }
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      _error = null;
      _submitting = true;
    });
    context.read<AmcOtpBloc>().add(AmcOtpEvent.submit(visitId: _id, otp: code));
  }

  void _resend() {
    if (_submitting || _resending || _id.isEmpty) return;
    setState(() => _resending = true);
    context.read<AmcOtpBloc>().add(AmcOtpEvent.resend(visitId: _id));
  }

  String _message(String key, String? serverMessage) {
    final known = AmcText.codeErrors.where((t) => t.key == key);
    final text = context.ui(known.isEmpty ? UiText(key, AmcText.codeSubmitFailed.en) : known.first);
    return serverMessage == null || serverMessage.isEmpty ? text : '$text\n$serverMessage';
  }

  void _onState(BuildContext context, AmcOtpState state) {
    state.whenOrNull(
      resendSuccess: () {
        setState(() => _resending = false);
        showFieldToast(context, title: context.ui(AmcText.codeResent), tone: FieldTone.success);
      },
      submitSuccess: (status) {
        // Same messages as the old page, from the status the server returned.
        final text = switch (status) {
          'APPROVED' => AmcText.codeApproved,
          null => AmcText.codeVerified,
          _ => AmcText.codeForReview,
        };
        showFieldToast(context, title: context.ui(text), tone: FieldTone.success);
        _toList(status == 'APPROVED' ? AmcTab.approved : AmcTab.pending);
      },
      failure: (key, serverMessage) {
        final message = _message(key, serverMessage);
        if (_submitting && key == AmcText.codeInvalid.key) {
          setState(() {
            _submitting = false;
            _error = message;
          });
          return;
        }
        setState(() {
          _submitting = false;
          _resending = false;
        });
        showFieldToast(context, title: message, tone: FieldTone.error);
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final facility = widget.visit.facility;
    final facts = AmcFacts(widget.visit);
    final name = (facility?.facility_poc_name ?? '').trim();
    final phone = lastPhoneDigits(facility?.facility_poc_phone ?? '****', count: 4);
    final busy = _submitting || _resending;
    final fromList = _fromList;
    final strong = FieldText.body7.copyWith(color: FieldColors.textPrimary);
    return PopScope(
      canPop: fromList && !_submitting,
      // Handled here, never by calling maybePop() again (R1, B3).
      onPopInvoked: (didPop) {
        if (!didPop && !_submitting) _toList(AmcTab.pendingCode);
      },
      child: BlocListener<AmcOtpBloc, AmcOtpState>(
        listener: _onState,
        child: FieldPageScaffold(
          header: appHeader(context),
          bottomNav: appBottomNav(context, AppNavTab.amc),
          body: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              FieldPageTitle(
                context.ui(AmcText.codeTitle),
                onBack: busy ? null : _back,
                backLabel: context.ui(ShellText.back),
              ),
              const SizedBox(height: FieldSpace.s1),
              Text(
                [facts.name, facts.amcNumber].where((s) => s.trim().isNotEmpty).join(' · '),
                style: FieldText.body9.copyWith(color: FieldColors.textSecondary),
              ),
              const SizedBox(height: FieldSpace.s4),
              FieldSectionCard(
                icon: FieldIcons.lock,
                title: context.ui(AmcText.codeInstruction),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text.rich(
                      key: const ValueKey('amc-code-receiver'),
                      TextSpan(
                        style: FieldText.body9.copyWith(color: FieldColors.textPrimary),
                        children: [
                          TextSpan(text: '${context.ui(AmcText.codeSentTo)} '),
                          TextSpan(text: name.isEmpty ? '___' : name, style: strong),
                          TextSpan(text: ' ${context.ui(AmcText.codeOnPhone)} '),
                          TextSpan(text: '${context.ui(AmcText.codeMaskedPhone)}$phone', style: strong),
                        ],
                      ),
                    ),
                    const SizedBox(height: FieldSpace.s5),
                    FieldCodeInput(
                      key: const ValueKey('amc-code-input'),
                      length: kAmcCodeLength,
                      controller: _code,
                      label: context.ui(AmcText.codeLabel),
                      autofocus: true,
                      expand: true,
                      error: _error,
                      onChanged: (_) {
                        if (_error != null) setState(() => _error = null);
                      },
                    ),
                    const SizedBox(height: FieldSpace.s5),
                    FieldButton.secondary(
                      key: const ValueKey('amc-code-resend'),
                      label: context.ui(_resending ? AmcText.codeResending : AmcText.codeResend),
                      size: FieldButtonSize.md,
                      fullWidth: true,
                      processing: _resending,
                      onPressed: busy ? null : _resend,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: FieldSpace.s4),
              FieldNotice(context.ui(AmcText.codeNetwork), tone: FieldTone.info),
              const SizedBox(height: FieldSpace.s6),
              FieldButton(
                key: const ValueKey('amc-code-submit'),
                label: context.ui(AmcText.codeSubmit),
                size: FieldButtonSize.md,
                fullWidth: true,
                processing: _submitting,
                onPressed: busy ? null : _submit,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
