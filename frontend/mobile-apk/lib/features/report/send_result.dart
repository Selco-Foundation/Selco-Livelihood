import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/asset_submission/asset_submission.dart';

import '../../router/app_router.dart';
import '../../utils/operation_progress.dart';
import '../i18n/shell_text.dart';
import '../i18n/solar_text.dart';
import '../i18n/ui_text.dart';
import '../installations/installation_item.dart';
import '../shell/app_header.dart';
import '../shell/bottom_nav.dart';

/// I6: the report being sent, over the screen that sent it (old progress
/// overlay): ring with the percentage and the current stage; when it fails,
/// what failed (old messages per stage), the server's reason, Back and
/// Retry ("Your progress has been saved").
class FieldSendingView extends StatelessWidget {
  const FieldSendingView({super.key, required this.progress, required this.onRetry, required this.onClose});

  final OperationProgressModel? progress;
  final VoidCallback onRetry;
  final VoidCallback onClose;

  /// Old `failureMessageKeyForStage`, with its English.
  static UiText failureText(String stageKey) {
    final key = failureMessageKeyForStage(stageKey);
    return SolarText.failureTexts.firstWhere((t) => t.key == key, orElse: () => SolarText.failureTexts.last);
  }

  @override
  Widget build(BuildContext context) {
    final p = progress;
    if (p == null || (!p.isActive && !p.isFailure)) return const SizedBox.shrink();
    final pct = p.progressPercent.clamp(0, 100);
    final reason = p.errorMessage?.trim() ?? '';
    final view = p.isFailure
        ? FieldOutcomeView(
            key: const ValueKey('send-failed'),
            top: const FieldResultIcon(success: false),
            title: context.ui(SolarText.sendFailed),
            message: context.ui(failureText(p.stageKey)),
            detail: [if (reason.isNotEmpty) reason, context.ui(SolarText.savedRetry)].join('\n'),
            actions: [
              FieldButton.secondary(
                key: const ValueKey('send-failed-back'),
                label: context.ui(ShellText.back),
                onPressed: onClose,
              ),
              FieldButton(key: const ValueKey('send-failed-retry'), label: context.ui(SolarText.retry), onPressed: onRetry),
            ],
          )
        : FieldOutcomeView(
            key: const ValueKey('send-progress'),
            top: FieldProgressRing(value: pct / 100, label: '$pct%'),
            title: context.ui(SolarText.sending),
            message: context.ui(SolarText.sendingWait),
            detail: stageForKey(p.stageKey).label,
          );
    // Covers the screen; back is held while sending (R1).
    return Positioned.fill(
      child: PopScope(
        canPop: false,
        child: ColoredBox(
          color: FieldColors.bgPage,
          child: SafeArea(child: SingleChildScrollView(padding: const EdgeInsets.all(FieldSpace.s6), child: view)),
        ),
      ),
    );
  }
}

/// I6: the report was sent (old "Submitted Successfully" page). Back to New
/// Reports opens Home → Installations on Assigned, Home opens Home, both
/// fresh, never the sent report again (R1). Phone back does the same as
/// Back to New Reports.
@RoutePage(name: 'FieldReportSentRoute')
class FieldReportSentPage extends StatelessWidget {
  const FieldReportSentPage({super.key});

  void _toReports(BuildContext context) => context.router.replaceAll(
        [const FieldHomeRoute(), FieldInstallationsRoute(initialTab: InstallationTab.assigned.name)],
        updateExistingRoutes: false,
      );

  void _home(BuildContext context) =>
      context.router.replaceAll([const FieldHomeRoute()], updateExistingRoutes: false);

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvoked: (didPop) {
        if (!didPop) _toReports(context);
      },
      child: FieldPageScaffold(
        header: appHeader(context),
        bottomNav: appBottomNav(context, AppNavTab.installations),
        body: Padding(
          padding: const EdgeInsets.only(top: FieldSpace.s6),
          child: FieldOutcomeView(
            key: const ValueKey('report-sent'),
            top: const FieldResultIcon(),
            title: context.ui(SolarText.sentTitle),
            message: context.ui(SolarText.sentBody),
            actions: [
              FieldButton.secondary(
                key: const ValueKey('report-sent-home'),
                label: context.ui(SolarText.home),
                onPressed: () => _home(context),
              ),
              FieldButton(
                key: const ValueKey('report-sent-reports'),
                label: context.ui(SolarText.backToNewReports),
                onPressed: () => _toReports(context),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// I6: Sync on a report waiting on this phone (old sync page): sends every
/// waiting report, shows how far it got, then goes back with whether all
/// went (the list reloads). Back is held while sending (R1).
@RoutePage(name: 'FieldSyncRoute')
class FieldSyncPage extends StatefulWidget {
  const FieldSyncPage({super.key});

  @override
  State<FieldSyncPage> createState() => _FieldSyncPageState();
}

class _FieldSyncPageState extends State<FieldSyncPage> {
  bool _closing = false;

  @override
  void initState() {
    super.initState();
    context.read<AssetSubmissionBloc>().add(const SubmitAllPending());
  }

  @override
  Widget build(BuildContext context) {
    return BlocConsumer<AssetSubmissionBloc, AssetSubmissionState>(
      listener: (context, state) async {
        // Nothing waiting (total 0) is done too: the old page stayed open.
        if (_closing || state is! BulkSubmissionProgress || !(state.isTerminal || state.total == 0)) return;
        setState(() => _closing = true);
        // Old page: a short pause so the last count can be seen.
        await Future<void>.delayed(const Duration(milliseconds: 500));
        if (!context.mounted) return;
        context.read<AssetSubmissionBloc>().add(const DismissBulkSubmission());
        await context.router.maybePop(state.isSuccessful || state.total == 0);
      },
      builder: (context, state) {
        final bulk = state is BulkSubmissionProgress ? state : null;
        final pct = (bulk?.progressPercent ?? 0).clamp(0, 100);
        final failed = bulk != null && bulk.isTerminal && bulk.failedCount != 0;
        final title = failed
            ? SolarText.sendFailed
            : pct >= 100
                ? SolarText.syncDone
                : SolarText.sending;
        return PopScope(
          canPop: _closing,
          child: FieldPageScaffold(
            header: appHeader(context),
            body: Padding(
              padding: const EdgeInsets.only(top: FieldSpace.s10),
              child: FieldOutcomeView(
                key: const ValueKey('sync-progress'),
                top: failed ? const FieldResultIcon(success: false) : FieldProgressRing(value: pct / 100, label: '$pct%'),
                title: context.ui(title),
                message: bulk?.label.isNotEmpty == true ? bulk!.label : context.ui(SolarText.preparingSync),
                detail: context.uiArgs(SolarText.syncCount, {'done': bulk?.completed ?? 0, 'total': bulk?.total ?? 0}),
              ),
            ),
          ),
        );
      },
    );
  }
}
