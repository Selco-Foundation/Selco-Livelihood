import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/auth/authbloc.dart';
import '../../model/response/responsemodel.dart';
import '../../utils/role_login_resolver.dart';

/// What the signed-in user can open in the new UI. Replaces role selection:
/// the new Home shows Installation and AMC side by side.
class UserModules {
  const UserModules({required this.installation, required this.amc});

  /// Installation (Part A) field staff.
  final bool installation;
  final bool amc;

  bool get both => installation && amc;

  /// Same rule as the old login ([RoleLoginResolver]): no known role means
  /// installation field staff.
  static UserModules fromRoles(List<Roles> roles) {
    final codes = roles.map((r) => r.code).whereType<String>().toSet();
    final installation = codes.contains(installationReportPartAEditorRoleCode);
    final amc = codes.contains(amcFieldStaffRoleCode);
    if (!installation && !amc) return const UserModules(installation: true, amc: false);
    return UserModules(installation: installation, amc: amc);
  }

  static UserModules of(BuildContext context) => fromRoles(
        context.read<AuthBloc?>()?.state.maybeWhen(
                  authenticated: (_, __, user) => user.roles,
                  orElse: () => const <Roles>[],
                ) ??
            const [],
      );
}
