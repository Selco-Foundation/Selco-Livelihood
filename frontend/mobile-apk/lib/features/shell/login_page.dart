import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/auth/authbloc.dart';
import '../../data/secure_storage/secureStore.dart';
import '../../router/app_router.dart';
import '../../utils/extensions.dart';
import '../../utils/i18_key_constants.dart' as i18;
import '../../utils/post_login_navigation.dart';
import '../../widgets/errors/app_error_notifier.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import 'app_languages.dart';
import 'legal_page.dart';

/// New login (replaces the old login page). Keeps the old page's rules:
/// - privacy consent until it has been accepted once on this phone;
/// - Remember me: the phone's password manager is offered the login only
///   when it is ticked (or was ticked once before);
/// - a saved session is forwarded straight to the home.
/// No Forgot password: the design has none and there is no API for it.
@RoutePage(name: 'FieldLoginRoute')
class FieldLoginPage extends StatefulWidget {
  const FieldLoginPage({super.key, SecureStore? secureStore}) : _store = secureStore;

  final SecureStore? _store;

  @override
  State<FieldLoginPage> createState() => _FieldLoginPageState();
}

class _FieldLoginPageState extends State<FieldLoginPage> {
  late final SecureStore _store = widget._store ?? SecureStore();

  bool _navigating = false;

  bool _consentLoading = true;
  bool _consentAccepted = false;
  bool _consentTicked = false;
  bool _persistConsent = false;

  bool _autofillLoading = true;
  bool _autofillEnabled = false;
  bool _rememberMe = false;
  bool _saveAutofill = false;

  String? _wrongCredentials;

  @override
  void initState() {
    super.initState();
    unawaited(_loadSaved());
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_onAuth(context.read<AuthBloc>().state));
    });
  }

  Future<void> _loadSaved() async {
    var consent = false;
    var autofill = false;
    try {
      consent = await _store.hasAcceptedLoginConsent();
    } catch (e, st) {
      debugPrint('Login consent read failed: $e\n$st');
    }
    try {
      autofill = await _store.hasEnabledLoginAutofill();
    } catch (e, st) {
      debugPrint('Login autofill read failed: $e\n$st');
    }
    if (!mounted) return;
    setState(() {
      _consentAccepted = consent;
      _consentLoading = false;
      _autofillEnabled = autofill;
      _autofillLoading = false;
    });
  }

  Future<void> _onAuth(AuthState state) async {
    await state.whenOrNull(
      error: (message) async {
        _persistConsent = false;
        _saveAutofill = false;
        TextInput.finishAutofillContext(shouldSave: false);
        if (message == i18.login.errorInvalidCredentials) {
          // Wrong user ID or password shows under the fields (design);
          // network and server problems keep the old snackbar, so the two
          // never read the same.
          setState(() => _wrongCredentials = context.translate(message));
        } else {
          FocusManager.instance.primaryFocus?.unfocus();
          AppErrorNotifier.show(context.translate(message));
        }
      },
      authenticated: (_, __, user) async {
        if (_navigating) return;
        _navigating = true;
        await _afterLogin();
        if (!mounted) return;
        // Signed out again while the saves ran: allow the next tap.
        final still = context.read<AuthBloc>().state.maybeWhen(authenticated: (_, __, ___) => true, orElse: () => false);
        if (!still) {
          _navigating = false;
          return;
        }
        navigateAfterLogin(context, user);
      },
    );
  }

  Future<void> _afterLogin() async {
    if (_persistConsent && !_consentAccepted) {
      try {
        await _store.setLoginConsentAccepted();
      } catch (e, st) {
        debugPrint('Login consent write failed: $e\n$st');
      }
    }
    if (_saveAutofill && !_autofillEnabled) {
      try {
        await _store.setLoginAutofillEnabled();
      } catch (e, st) {
        debugPrint('Login autofill write failed: $e\n$st');
      }
    }
    TextInput.finishAutofillContext(shouldSave: _saveAutofill);
  }

  @override
  Widget build(BuildContext context) {
    final needsConsent = !_consentLoading && !_consentAccepted;
    final showRememberMe = !_autofillLoading && !_autofillEnabled;
    return BlocConsumer<AuthBloc, AuthState>(
      listener: (context, state) => unawaited(_onAuth(state)),
      builder: (context, state) {
        final loading = state.maybeWhen(loading: () => true, orElse: () => false);
        final languages = appLanguages(context);
        return FieldLoginScreen(
          strings: FieldLoginStrings(
            title: context.ui(ShellText.loginTitle),
            subtitle: context.ui(ShellText.loginSubtitle),
            userIdLabel: context.ui(ShellText.userIdLabel),
            userIdPlaceholder: context.ui(ShellText.userIdPlaceholder),
            userIdRequired: context.ui(ShellText.userIdRequired),
            passwordLabel: context.ui(ShellText.passwordLabel),
            passwordPlaceholder: context.ui(ShellText.passwordPlaceholder),
            passwordRequired: context.ui(ShellText.passwordRequired),
            showPassword: context.ui(ShellText.showPassword),
            hidePassword: context.ui(ShellText.hidePassword),
            login: context.ui(ShellText.login),
            loggingIn: context.ui(ShellText.loggingIn),
            changeLanguage: context.ui(ShellText.changeLanguage),
            helpPrefix: context.ui(ShellText.helpPrefix),
            helpLink: context.ui(ShellText.helpLink),
          ),
          onHelp: () => context.router.push(const FieldHelpRoute()),
          loading: loading,
          serverError: _wrongCredentials,
          onEdited: () {
            if (_wrongCredentials != null) setState(() => _wrongCredentials = null);
          },
          canSubmit: !_consentLoading && (_consentAccepted || _consentTicked),
          autofillOnDispose: AutofillContextAction.cancel,
          consent: (showRememberMe || needsConsent)
              ? Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (showRememberMe)
                      Padding(
                        padding: const EdgeInsets.only(bottom: FieldSpace.s4),
                        child: FieldCheckbox(
                          key: const ValueKey('remember-me-checkbox'),
                          value: _rememberMe,
                          label: context.ui(ShellText.rememberMe),
                          onChanged: loading ? null : (v) => setState(() => _rememberMe = v),
                        ),
                      ),
                    if (needsConsent)
                      Padding(
                        padding: const EdgeInsets.only(bottom: FieldSpace.s4),
                        child: _Consent(
                          value: _consentTicked,
                          onChanged: (v) => setState(() => _consentTicked = v),
                        ),
                      ),
                  ],
                )
              : null,
          // No switch when the config offers fewer than two languages.
          languages: languages.length > 1 ? languages : null,
          currentLanguage: currentLanguage(context),
          onLanguageChanged: (code) => switchLanguage(context, code),
          onSubmit: (userId, password) {
            _persistConsent = !_consentAccepted && _consentTicked;
            _saveAutofill = _autofillEnabled || _rememberMe;
            setState(() => _wrongCredentials = null);
            FocusManager.instance.primaryFocus?.unfocus();
            // Same trimming as the old page.
            context.read<AuthBloc>().add(AuthEvent.login(username: userId.trim(), password: password.trim()));
          },
        );
      },
    );
  }
}

/// "I agree to the Privacy Policy and Terms of Use" (old login rule, kept,
/// with the old keys and the old policy pages).
class _Consent extends StatefulWidget {
  const _Consent({required this.value, required this.onChanged});

  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  State<_Consent> createState() => _ConsentState();
}

class _ConsentState extends State<_Consent> {
  late final _privacy = TapGestureRecognizer()..onTap = () => openLegal(context, LegalKind.privacy);
  late final _terms = TapGestureRecognizer()..onTap = () => openLegal(context, LegalKind.terms);

  @override
  void dispose() {
    _privacy.dispose();
    _terms.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final link = FieldText.body10.copyWith(color: FieldColors.primary600, decoration: TextDecoration.underline);
    return Row(
      key: const ValueKey('login-consent'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 2),
          child: FieldCheckbox(
            key: const ValueKey('consent-checkbox'),
            value: widget.value,
            onChanged: widget.onChanged,
            dense: true,
            // The text beside it is a separate widget; screen readers need
            // it on the box itself.
            semanticLabel: [
              context.ui(ShellText.consentPrefix),
              context.ui(ShellText.privacyPolicy),
              context.ui(ShellText.consentConnector),
              context.ui(ShellText.termsOfUse),
            ].join(' '),
          ),
        ),
        const SizedBox(width: FieldSpace.s2),
        Expanded(
          child: Text.rich(
            TextSpan(
              style: FieldText.body9,
              children: [
                TextSpan(text: '${context.ui(ShellText.consentPrefix)} '),
                TextSpan(text: context.ui(ShellText.privacyPolicy), style: link, recognizer: _privacy),
                TextSpan(text: ' ${context.ui(ShellText.consentConnector)} '),
                TextSpan(text: context.ui(ShellText.termsOfUse), style: link, recognizer: _terms),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
