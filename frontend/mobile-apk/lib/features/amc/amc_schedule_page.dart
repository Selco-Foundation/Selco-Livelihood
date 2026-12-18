import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:open_file/open_file.dart';

import '../../model/amc/amc_schedule.dart';
import '../../model/amc/scheduled_visit.dart';
import '../../repositories/amc/scheduled_visit_repo.dart';
import '../../router/app_router.dart';
import '../../utils/amc/amc_schedule_export.dart';
import '../i18n/amc_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';

/// Saves the Excel file and opens it. Swappable in tests (no file system).
Future<String> Function(List<int> bytes, String fileName) amcScheduleSave =
    (bytes, name) async => (await saveAmcScheduleFile(bytes, name)).path;
Future<bool> Function(String path) amcScheduleOpen =
    (path) async => (await OpenFile.open(path)).type == ResultType.done;

/// View Schedule (A1b): the vendor's AMC visits due in the next 10, 20 or
/// 30 days, and the same list as an Excel file. Read-only, as the old page:
/// a visit is reported on from New AMC Report. Opened from the AMC list.
@RoutePage(name: 'FieldAmcScheduleRoute')
class FieldAmcSchedulePage extends StatefulWidget {
  const FieldAmcSchedulePage({super.key, this.repository});

  /// For tests; the app uses the default repository.
  final ScheduledVisitRepository? repository;

  @override
  State<FieldAmcSchedulePage> createState() => _FieldAmcSchedulePageState();
}

class _FieldAmcSchedulePageState extends State<FieldAmcSchedulePage> {
  late final ScheduledVisitRepository _repository = widget.repository ?? ScheduledVisitRepository();

  int _days = amcDefaultSchedulePeriod;
  AmcScheduleResult? _result;
  bool _failed = false;
  bool _downloading = false;

  /// Only the newest request may change the page (quick period changes).
  int _request = 0;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  /// From the server each time, so it follows current assignments and dates
  /// (the phone's copy when offline, as before).
  Future<void> _load() async {
    final request = ++_request;
    setState(() {
      _result = null;
      _failed = false;
    });
    try {
      final result = await _repository.fetchSchedule(days: _days);
      if (!mounted || request != _request) return;
      setState(() => _result = result);
    } catch (e) {
      debugPrint('AMC schedule could not be loaded: $e');
      if (!mounted || request != _request) return;
      setState(() => _failed = true);
    }
  }

  void _selectPeriod(int days) {
    if (days == _days) return;
    setState(() => _days = days);
    unawaited(_load());
  }

  AmcScheduleEntry _entry(ScheduledVisit visit) =>
      AmcScheduleEntry.fromVisit(visit, machineNotInstalled: context.ui(AmcText.scheduleNotInstalled));

  Future<void> _download() async {
    final visits = _result?.visits ?? const [];
    if (_downloading || visits.isEmpty) return;
    setState(() => _downloading = true);
    try {
      final bytes = buildAmcScheduleWorkbook(
        entries: [for (final v in visits) _entry(v)],
        headers: [
          context.ui(AmcText.scheduleEndUser),
          context.ui(AmcText.schedulePhone),
          context.ui(AmcText.state),
          context.ui(AmcText.district),
          context.ui(AmcText.block),
          context.ui(AmcText.scheduleDate),
          context.ui(AmcText.scheduleMachines),
        ],
      );
      final path = await amcScheduleSave(bytes, amcScheduleFileName(_days));
      if (!mounted) return;
      // Saved: the button stops spinning while the "Saved" box is open.
      setState(() => _downloading = false);
      unawaited(_saved(path));
    } catch (e) {
      debugPrint('AMC schedule could not be downloaded: $e');
      if (mounted) {
        showFieldToast(context, title: context.ui(AmcText.scheduleDownloadFailed), tone: FieldTone.error);
      }
    } finally {
      if (mounted) setState(() => _downloading = false);
    }
  }

  /// "Saved to …" with Open (old: a snackbar with Open).
  Future<void> _saved(String path) async {
    final open = await showFieldModal<bool>(
      context,
      builder: (dialogContext) => FieldModal(
        key: const ValueKey('amc-schedule-saved'),
        icon: FieldModalIcon.success,
        title: context.uiArgs(AmcText.scheduleDownloaded, {'path': path}),
        actions: [
          FieldButton.secondary(
            label: context.ui(AmcText.close),
            onPressed: () => Navigator.of(dialogContext).pop(false),
          ),
          FieldButton(
            key: const ValueKey('amc-schedule-open'),
            label: context.ui(AmcText.scheduleOpen),
            onPressed: () => Navigator.of(dialogContext).pop(true),
          ),
        ],
      ),
    );
    if (open != true || !mounted) return;
    final opened = await amcScheduleOpen(path);
    if (!opened && mounted) {
      showFieldToast(context, title: context.uiArgs(AmcText.scheduleNoApp, {'path': path}), tone: FieldTone.warning);
    }
  }

  Widget _body() {
    if (_failed) {
      return FieldEmptyState(
        key: const ValueKey('amc-schedule-failed'),
        icon: FieldIcons.alertCircle,
        title: context.ui(AmcText.scheduleLoadFailed),
        actionLabel: context.ui(AmcText.retry),
        onAction: _load,
      );
    }
    final result = _result;
    if (result == null) {
      return Padding(
        padding: const EdgeInsets.only(top: FieldSpace.s8),
        child: Center(child: Semantics(label: context.ui(AmcText.scheduleDownloading), child: const FieldSpinner())),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          context.uiArgs(AmcText.scheduleCount, {'count': result.visits.length, 'days': _days}),
          key: const ValueKey('amc-schedule-count'),
          style: FieldText.caption.copyWith(color: FieldColors.textSecondary),
        ),
        const SizedBox(height: FieldSpace.s3),
        if (result.fromCache) ...[
          FieldNotice(
            context.ui(AmcText.scheduleOffline),
            key: const ValueKey('amc-schedule-offline'),
            tone: FieldTone.warning,
          ),
          const SizedBox(height: FieldSpace.s3),
        ],
        if (result.visits.isEmpty)
          FieldEmptyState(
            key: const ValueKey('amc-schedule-empty'),
            icon: FieldIcons.calendar,
            title: context.uiArgs(AmcText.scheduleEmpty, {'days': _days}),
          ),
        for (final v in result.visits) ...[
          _card(_entry(v), v.id ?? ''),
          const SizedBox(height: FieldSpace.s3),
        ],
      ],
    );
  }

  Widget _card(AmcScheduleEntry e, String id) {
    String or(String v) => v.trim().isEmpty ? '—' : v;
    return FieldCard(
      key: ValueKey('amc-schedule-$id'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: Text(or(e.endUserName), style: FieldText.body7)),
              const SizedBox(width: FieldSpace.s2),
              FieldChip(
                context.uiArgs(AmcText.scheduleDue, {'date': DateFormat('d MMM').format(e.scheduledDate)}),
                tone: FieldChipTone.success,
                icon: FieldIcons.calendar,
              ),
            ],
          ),
          const SizedBox(height: FieldSpace.s3),
          FieldKeyValues([
            (context.ui(AmcText.schedulePhone), or(e.phone)),
            (context.ui(AmcText.state), or(e.state)),
            (context.ui(AmcText.district), or(e.district)),
            (context.ui(AmcText.block), or(e.block)),
            (context.ui(AmcText.scheduleDate), DateFormat('d MMM yyyy').format(e.scheduledDate)),
          ]),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final languages = appLanguages(context);
    final hasVisits = (_result?.visits ?? const []).isNotEmpty;
    return FieldPageScaffold(
      header: FieldAppHeader(
        onMenu: () => openSideMenu(context),
        menuLabel: context.ui(ShellText.menu),
        languages: languages.length > 1 ? languages : null,
        currentLanguage: currentLanguage(context),
        onLanguageChanged: (code) => switchLanguage(context, code),
        languageLabel: context.ui(ShellText.changeLanguage),
      ),
      onRefresh: _load,
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldPageTitle(
            context.ui(AmcText.scheduleTitle),
            onBack: () => context.router.maybePop(),
            backLabel: context.ui(ShellText.back),
          ),
          const SizedBox(height: FieldSpace.s4),
          Text(context.ui(AmcText.schedulePrompt), style: FieldText.body9),
          const SizedBox(height: FieldSpace.s2),
          FieldTabs<int>(
            key: const ValueKey('amc-schedule-periods'),
            variant: FieldTabsVariant.secondary,
            value: _days,
            onChanged: _selectPeriod,
            items: [
              for (final d in amcSchedulePeriods)
                FieldTabItem(value: d, label: context.uiArgs(AmcText.scheduleDays, {'days': d})),
            ],
          ),
          const SizedBox(height: FieldSpace.s4),
          _body(),
        ],
      ),
      footer: hasVisits
          ? FieldButton(
              key: const ValueKey('amc-schedule-download'),
              label: context.ui(_downloading ? AmcText.scheduleDownloading : AmcText.scheduleDownload),
              processing: _downloading,
              fullWidth: true,
              onPressed: _download,
            )
          : null,
      bottomNav: appBottomNav(context, AppNavTab.amc),
    );
  }
}
