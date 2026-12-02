import 'package:digit_ui_components/digit_components.dart';
import 'package:digit_ui_components/theme/digit_extended_theme.dart';
import 'package:digit_ui_components/widgets/molecules/panel_cards.dart';
import 'package:flutter/material.dart';

import '../utils/extensions.dart';
import '../utils/i18_key_constants.dart' as i18;
import '../router/app_router.dart';

enum MachineReportSuccessMode { draft, submitted }

@RoutePage()
class MachineReportSuccessPage extends StatelessWidget {
  const MachineReportSuccessPage({
    super.key,
    required this.mode,
  });

  final MachineReportSuccessMode mode;

  // updateExistingRoutes: false rebuilds every page. By default auto_route
  // keeps a page whose route is already in the stack, so the earlier New
  // Reports/Home screens would come back as they were, without reloading.
  void _goHome(BuildContext context) {
    context.router.root.replaceAll(
      const [
        AuthenticatedRouteWrapper(children: [HomeRoute()])
      ],
      updateExistingRoutes: false,
    );
  }

  void _backToNewReports(BuildContext context) =>
      context.router.root.replaceAll(
        const [
          AuthenticatedRouteWrapper(children: [
            HomeRoute(),
            InstallationReportHomeRoute(),
            NewReportFacilitiesRoute(),
          ])
        ],
        updateExistingRoutes: false,
      );

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDraft = mode == MachineReportSuccessMode.draft;

    // The saved/submitted report's pages are still under this one; a plain
    // pop would show them again, so system back does what the main button
    // does instead.
    return PopScope(
      canPop: false,
      onPopInvoked: (didPop) {
        if (didPop) return;
        isDraft ? _goHome(context) : _backToNewReports(context);
      },
      child: Scaffold(
        body: ScrollableContent(
          key: ValueKey('machine-success-${mode.name}'),
          backgroundColor: theme.colorTheme.generic.background,
          footer: const Padding(
            key: ValueKey('machine-success-footer'),
            padding: EdgeInsets.only(bottom: spacer2),
            child: PoweredByDigit(version: ''),
          ),
          children: [
            Padding(
              key: const ValueKey('machine-success-panel-padding'),
              padding: const EdgeInsets.all(spacer2),
              child: PanelCard(
                animate: true,
                repeat: true,
                type: PanelType.success,
                title: isDraft
                    ? context.translate(i18.machineForm.dataSavedSuccessfully)
                    : context.translate(i18.machineForm.submittedSuccessfully),
                description: isDraft
                    ? context.translate(i18.machineForm.dataSavedDescription)
                    : context.translate(i18.machineForm.submittedDescription),
                actions: [
                  if (!isDraft)
                    DigitButton(
                      key: const ValueKey('machine-success-new-reports-button'),
                      label: context
                          .translate(i18.installationReport.backToNewReports),
                      type: DigitButtonType.primary,
                      size: DigitButtonSize.large,
                      onPressed: () => _backToNewReports(context),
                    ),
                  DigitButton(
                    key: const ValueKey('machine-success-home-button'),
                    label: context.translate(i18.common.home),
                    onPressed: () => _goHome(context),
                    type: isDraft
                        ? DigitButtonType.primary
                        : DigitButtonType.secondary,
                    size: DigitButtonSize.large,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
