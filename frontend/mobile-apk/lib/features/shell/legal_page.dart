import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../router/app_router.dart';
import '../../utils/envConfig.dart';
import '../i18n/help_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import 'info_frame.dart';

enum LegalKind { privacy, terms }

/// Test seam: there is no web view under `flutter test`. When set, it is
/// shown instead of the web page.
WidgetBuilder? legalWebViewTestBody;

/// Privacy Policy or Terms of Use: the same web page the old app showed in a
/// dialog (`PRIVACY_POLICY_URL` / `TERMS_AND_CONDITIONS_URL` on the server),
/// now in the new page frame.
@RoutePage(name: 'FieldLegalRoute')
class FieldLegalPage extends StatefulWidget {
  const FieldLegalPage({super.key, required this.kind});

  final LegalKind kind;

  @override
  State<FieldLegalPage> createState() => _FieldLegalPageState();
}

class _FieldLegalPageState extends State<FieldLegalPage> {
  late final Uri? _uri = buildEnvironmentUrl(
    envConfig.variables.baseUrl,
    widget.kind == LegalKind.privacy
        ? envConfig.variables.privacyPolicyUrl
        : envConfig.variables.termsAndConditionsUrl,
  );
  WebViewController? _controller;
  bool _loading = true;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    // No web view under `flutter test`; tests swap in a placeholder.
    if (_uri == null || legalWebViewTestBody != null) return;
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setNavigationDelegate(NavigationDelegate(
        onPageStarted: (_) {
          if (mounted) setState(() => _loading = true);
        },
        onPageFinished: (_) {
          if (mounted) setState(() => _loading = false);
        },
        onWebResourceError: (e) {
          // Only the page itself; a missing image is not a failure.
          if (e.isForMainFrame != false && mounted) {
            setState(() {
              _failed = true;
              _loading = false;
            });
          }
        },
      ))
      ..loadRequest(_uri);
  }

  void _retry() {
    setState(() {
      _failed = false;
      _loading = true;
    });
    _controller?.loadRequest(_uri!);
  }

  @override
  Widget build(BuildContext context) {
    final title = context.ui(widget.kind == LegalKind.privacy ? ShellText.privacyPolicy : ShellText.termsOfUse);
    final testBody = legalWebViewTestBody;
    final Widget body;
    if (_uri == null) {
      body = FieldEmptyState(
        key: const ValueKey('legal-not-configured'),
        icon: FieldIcons.fileText,
        title: context.ui(HelpText.notConfigured),
      );
    } else if (testBody != null) {
      body = testBody(context);
    } else if (_failed) {
      body = FieldEmptyState(
        key: const ValueKey('legal-failed'),
        icon: FieldIcons.fileText,
        title: context.ui(HelpText.pageFailed),
        actionLabel: context.ui(HelpText.retry),
        onAction: _retry,
      );
    } else {
      body = ClipRRect(
        borderRadius: BorderRadius.circular(FieldRadius.md),
        child: Stack(children: [
          WebViewWidget(controller: _controller!),
          if (_loading)
            Center(child: Semantics(label: context.ui(HelpText.loading), child: const FieldSpinner())),
        ]),
      );
    }
    return InfoPageFrame(title: title, body: body, scrollable: false);
  }
}

/// Opens Privacy Policy or Terms in the new frame.
Future<void> openLegal(BuildContext context, LegalKind kind) => context.router.push(FieldLegalRoute(kind: kind));
