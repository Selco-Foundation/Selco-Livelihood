import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../blocs/user_type/user_type.dart';
import '../features/shell/user_modules.dart';
import '../model/response/responsemodel.dart';
import '../router/app_router.dart';
import 'background_service.dart';
import 'role_login_resolver.dart';

/// Post-login routing (splash, login): always the new Home, which shows
/// Installation and AMC side by side. It replaces role selection and the
/// separate AMC home.
void navigateAfterLogin(BuildContext context, UserRequest userRequest) {
  selectUserTypeFor(context, UserModules.fromRoles(userRequest.roles));
  context.router.root.replaceAll(
    const [
      AuthenticatedRouteWrapper(children: [FieldHomeRoute()])
    ],
  );
  // Asked once signed in, not over the splash or login (E4H bug 20);
  // not awaited, so Home opens at once.
  unawaited(ensureAndroidNotificationPermission());
}

/// Old drawer "Home" (old pages, until the switch-over): back to the new
/// Home. Runs inside the authenticated router.
void navigateToModuleHome(BuildContext context, List<Roles> roles) {
  selectUserTypeFor(context, UserModules.fromRoles(roles));
  context.router.replaceAll([const FieldHomeRoute()]);
}

/// Old screens read the user type (installation field staff or AMC); set it
/// to the module the user starts in. Home updates it when its tab changes.
void selectUserTypeFor(BuildContext context, UserModules modules, {bool amc = false}) {
  final type = (amc || !modules.installation) ? USER_TYPES.AMC : USER_TYPES.FIELD_STAFF;
  // Nullable lookup: widget tests pump pages without this bloc.
  context.read<UserTypeBloc?>()?.add(UserTypeEvent.typeSelected(type.name.toLowerCase()));
}
