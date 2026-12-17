import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/auth/authbloc.dart';
import '../../router/app_router.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import 'legal_page.dart';

/// Opens the new side menu: Help, Privacy, Terms, user name and log out
/// (design).
Future<void> openSideMenu(BuildContext context) {
  final name = context.read<AuthBloc>().state.maybeWhen(
        authenticated: (_, __, user) => user.name ?? user.userName ?? '',
        orElse: () => '',
      );
  return showFieldSideNav(
    context,
    builder: (menuContext) {
      void close() => Navigator.of(menuContext).pop();
      return FieldSideNav(
        userName: name,
        logoutLabel: context.ui(ShellText.logout),
        onLogout: () {
          close();
          confirmLogout(context);
        },
        items: [
          FieldSideNavItem(
            icon: FieldIcons.help,
            label: context.ui(ShellText.help),
            onTap: () {
              close();
              context.router.push(const FieldHelpRoute());
            },
          ),
          FieldSideNavItem(
            icon: FieldIcons.lock,
            label: context.ui(ShellText.privacyPolicy),
            onTap: () {
              close();
              openLegal(context, LegalKind.privacy);
            },
          ),
          FieldSideNavItem(
            icon: FieldIcons.file,
            label: context.ui(ShellText.termsOfUse),
            onTap: () {
              close();
              openLegal(context, LegalKind.terms);
            },
          ),
        ],
      );
    },
  );
}

/// "Log out?" confirmation, then sign out and return to login.
Future<void> confirmLogout(BuildContext context) async {
  final ok = await showFieldModal<bool>(
    context,
    builder: (dialogContext) => FieldModal(
      icon: FieldModalIcon.warning,
      iconName: FieldIcons.logOut,
      title: context.ui(ShellText.logoutTitle),
      body: context.ui(ShellText.logoutBody),
      actions: [
        FieldButton.secondary(
          key: const ValueKey('logout-cancel'),
          label: context.ui(ShellText.cancel),
          onPressed: () => Navigator.of(dialogContext).pop(false),
        ),
        FieldButton(
          key: const ValueKey('logout-confirm'),
          label: context.ui(ShellText.logout),
          onPressed: () => Navigator.of(dialogContext).pop(true),
        ),
      ],
    ),
  );
  if (ok != true || !context.mounted) return;
  context.read<AuthBloc>().add(const AuthEvent.logout());
  context.router.root.replaceAll([
    UnauthenticatedRouteWrapper(children: [FieldLoginRoute()]),
  ]);
}
