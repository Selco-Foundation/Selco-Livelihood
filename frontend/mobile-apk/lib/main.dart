import 'dart:io';

import 'package:digit_forms_engine/blocs/app_localization.dart'
    as forms_localization;
import 'package:digit_ui_components/digit_components.dart';
import 'package:digit_ui_components/services/location_bloc.dart';
import 'package:field_ui/field_ui.dart' show FieldBrandScope;
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:isar/isar.dart';
import 'package:location/location.dart';

import 'blocs/activity_facility_counts/activity_facility_counts.dart';
import 'blocs/app_init/app_init.dart';
import 'blocs/asset_submission/asset_submission.dart';
import 'blocs/auth/authbloc.dart';
import 'blocs/localization/app_localization.dart';
import 'blocs/localization/app_localization_delegate.dart';
import 'blocs/localization/localization.dart';
import 'blocs/user_type/user_type.dart';
import 'data/api_interceptors.dart';
import 'data/app_shared_preferences.dart';
import 'data/nosql/localization.dart';
import 'features/brand/app_brand.dart';
import 'model/appconfig/mdmsResponse.dart';
import 'router/app_router.dart';
import 'repositories/auth_repo.dart';
import 'utils/amc/amc_system_status_sync.dart';
import 'utils/background_service.dart';
import 'utils/constants.dart';
import 'utils/envConfig.dart';
import 'utils/intl_locale.dart';
import 'widgets/errors/app_error_notifier.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  await envConfig.initialize();
  final isar = await Constants().isar;

  await AppSharedPreferences().init();
  if (AppSharedPreferences().isFirstLaunch) {
    await AppSharedPreferences().appLaunchedFirstTime();
  }

  await setupBackgroundService();
  // Notification permission: asked after login (navigateAfterLogin).

  runApp(LivelihoodApp(isar: isar));
}

class LivelihoodApp extends StatefulWidget {
  const LivelihoodApp({super.key, this.router, this.isar});

  final AppRouter? router;

  /// When supplied (as [main] does), the app boots through the same
  /// app-config/localization gate E4H uses. Left null (as existing widget
  /// tests do), the app renders the router shell directly without that gate.
  final Isar? isar;

  @override
  State<LivelihoodApp> createState() => _LivelihoodAppState();
}

class _LivelihoodAppState extends State<LivelihoodApp> {
  late final AppRouter _router = widget.router ?? AppRouter();
  late final AuthBloc _authBloc;
  late final LocationBloc _locationBloc;
  final UserTypeBloc _userTypeBloc = UserTypeBloc();

  @override
  void initState() {
    super.initState();
    _authBloc = AuthBloc(loginAuthRepository);
    _locationBloc = LocationBloc(location: Location());
    if (!Platform.environment.containsKey('FLUTTER_TEST')) {
      _locationBloc.add(const LocationEvent.load());
      AmcSystemStatusSync.instance.start();
    }
    _authBloc.add(const AuthEvent.attemptLoad());

    AuthTokenInterceptor.onSessionExpired = () async {
      _authBloc.add(const AuthEvent.logout());
      AppErrorNotifier.showSessionExpired();
      _router.replaceAll(
        [
          UnauthenticatedRouteWrapper(children: [FieldLoginRoute()])
        ],
      );
    };
  }

  @override
  void dispose() {
    _authBloc.close();
    _locationBloc.close();
    _userTypeBloc.close();
    AmcSystemStatusSync.instance.stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isar = widget.isar;

    // Provided unconditionally (like AuthBloc), not nested inside the
    // isar/appConfig-gated branch below: this bloc only ever touches Isar
    // lazily inside its async event handler, never synchronously at
    // construction, so it doesn't need to wait on the MDMS/localization
    // gate — and plenty of existing widget tests intentionally exercise
    // `LivelihoodApp(router: ...)` with no `isar` at all to skip that gate.
    if (isar == null) {
      return MultiBlocProvider(
        providers: [
          BlocProvider<AuthBloc>.value(value: _authBloc),
          BlocProvider<LocationBloc>.value(value: _locationBloc),
          BlocProvider<UserTypeBloc>.value(value: _userTypeBloc),
        ],
        child: BlocProvider<ActivityFacilityCountsBloc>(
          create: (_) => ActivityFacilityCountsBloc(),
          child: BlocProvider<AssetSubmissionBloc>(
            create: (_) => AssetSubmissionBloc(),
            child: _buildShell(context),
          ),
        ),
      );
    }

    return MultiBlocProvider(
      providers: [
        BlocProvider<AuthBloc>.value(value: _authBloc),
        BlocProvider<LocationBloc>.value(value: _locationBloc),
        BlocProvider<UserTypeBloc>.value(value: _userTypeBloc),
      ],
      child: BlocProvider<ActivityFacilityCountsBloc>(
        create: (_) => ActivityFacilityCountsBloc(),
        child: BlocProvider<AssetSubmissionBloc>(
          create: (_) => AssetSubmissionBloc(),
          child: MultiBlocProvider(
            providers: [
              BlocProvider(
                create: (context) =>
                    AppInitialization()..add(const InitEvent.onLaunch()),
              ),
            ],
            child: BlocBuilder<AppInitialization, InitState>(
              builder: (context, state) {
                final cachedAppConfig =
                    context.read<AppInitialization>().cachedAppConfig;

                return state.maybeWhen(
                  orElse: () => const _LoadingApp(),
                  defaulted: (appConfig) => _buildShell(
                    context,
                    isar: isar,
                    appConfig: appConfig,
                  ),
                  loadingMdms: (appConfig) => _buildShell(
                    context,
                    isar: isar,
                    appConfig: appConfig,
                  ),
                  initialized: (appConfig, _) => _buildShell(
                    context,
                    isar: isar,
                    appConfig: appConfig,
                  ),
                  mdmsError: (appConfig, _) => _buildShell(
                    context,
                    isar: isar,
                    appConfig: appConfig,
                  ),
                  error: (_) => cachedAppConfig != null
                      ? _buildShell(context,
                          isar: isar, appConfig: cachedAppConfig)
                      : const _LoadingApp(),
                );
              },
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildShell(
    BuildContext context, {
    Isar? isar,
    MdmsResponseModel? appConfig,
  }) {
    if (isar == null || appConfig == null) {
      return MaterialApp.router(
        title: 'Setu for Livelihood',
        debugShowCheckedModeBanner: false,
        theme: DigitTheme.instance.mobileTheme,
        scaffoldMessengerKey: AppErrorNotifier.messengerKey,
        // The observer drives didPopNext, so new list pages reload when
        // the user comes back to them; nested routers inherit it.
        routerConfig:
            _router.config(navigatorObservers: () => [AutoRouteObserver()]),
        builder: _withBrand,
        localizationsDelegates: [
          const DebugAppLocalizationsDelegate(),
          forms_localization.FormLocalization.getDelegate(
            Future.value(const <dynamic>[]),
            const <Language>[Language(label: 'English', value: 'en_IN')],
          ),
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
        ],
      );
    }

    final languages = appConfig.appConfig?.appConfig?.isNotEmpty == true
        ? appConfig.appConfig!.appConfig![0].languages
        : null;
    final initialModuleList = appConfig.appConfig?.appConfig?.isNotEmpty == true
        ? appConfig.appConfig!.appConfig![0].backendInterface
        : null;
    final firstLanguage = (languages != null && languages.isNotEmpty)
        ? languages.last.value
        : null;

    return BlocProvider(
      create: (context) => LocalizationBloc(isar)
        // Start in the language chosen last time (login / side menu).
        ..add(LocalizationEvent.onSelect(
          locale: _savedLanguage(languages) ?? firstLanguage,
          moduleList: initialModuleList,
        )),
      child: BlocBuilder<LocalizationBloc, LocalizationState>(
        builder: (context, state) {
          final selectedLocale =
              AppSharedPreferences().getSelectedLocale ?? firstLanguage;
          syncIntlDefaultLocale(selectedLocale);

          final resolvedLocale =
              (selectedLocale != null && selectedLocale.isNotEmpty)
                  ? Locale(
                      selectedLocale.split('_').first,
                      selectedLocale.split('_').last,
                    )
                  : const Locale('en');

          return MaterialApp.router(
            title: 'Setu for Livelihood',
            debugShowCheckedModeBanner: false,
            theme: DigitTheme.instance.mobileTheme,
            scaffoldMessengerKey: AppErrorNotifier.messengerKey,
            // The observer drives didPopNext, so new list pages reload when
            // the user comes back to them; nested routers inherit it.
            routerConfig:
                _router.config(navigatorObservers: () => [AutoRouteObserver()]),
            builder: _withBrand,
            supportedLocales: (languages != null && languages.isNotEmpty)
                ? languages.map((e) {
                    final results = e.value.split('_');
                    return results.isNotEmpty
                        ? Locale(results.first, results.last)
                        : resolvedLocale;
                  })
                : [resolvedLocale],
            localizationsDelegates: [
              AppLocalizations.getDelegate(appConfig.appConfig!, isar),
              forms_localization.FormLocalization.getDelegate(
                _getLocalizationStrings(isar, selectedLocale),
                languages ?? const <Language>[],
              ),
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
              GlobalMaterialLocalizations.delegate,
            ],
            locale: resolvedLocale,
          );
        },
      ),
    );
  }
}

/// The saved language, if it is still one the app config offers.
String? _savedLanguage(List<Language>? languages) {
  final saved = AppSharedPreferences().getSelectedLocale;
  if (saved == null || languages == null) return null;
  return languages.any((l) => l.value == saved) ? saved : null;
}

/// Gives the new field_ui screens the SETU logos; old pages ignore it.
Widget _withBrand(BuildContext context, Widget? child) =>
    FieldBrandScope(brand: appBrand, child: child ?? const SizedBox.shrink());

Future<List<dynamic>> _getLocalizationStrings(
  Isar isar,
  String? selectedLocale,
) async {
  if (selectedLocale == null || selectedLocale.isEmpty) return const [];
  final wrappers = await isar.localizationWrappers
      .filter()
      .localeEqualTo(selectedLocale)
      .findAll();
  final strings =
      wrappers.isEmpty ? const <Localization>[] : wrappers.first.localization;
  return strings ?? const [];
}

class _LoadingApp extends StatelessWidget {
  const _LoadingApp();

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Scaffold(body: Center(child: Text('loading...'))),
    );
  }
}
