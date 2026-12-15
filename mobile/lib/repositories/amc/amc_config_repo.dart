import 'dart:convert';

import 'package:flutter/foundation.dart';

import '../../data/secure_storage/secureStore.dart';
import '../../model/amc/scheduled_visit.dart';
import '../../utils/amc/amc_utils.dart';
import '../../utils/envConfig.dart';
import 'amc_remote_data_source.dart';

/// MDMS v2 schema holding AMC settings that change without a release.
const String amcConfigMdmsSchemaCode = 'AMC.Config';

/// The one `AMC.Config` record the backend reads.
const String amcConfigDefaultCode = 'DEFAULT';

/// Loads MDMS `AMC.Config` and applies its `submissionWindowDays` to
/// [amcSubmissionWindowDays], so New Report hides the same visits the
/// backend would refuse on submit. Secure storage keeps the raw docs for
/// offline use. A missing record or field falls back to
/// [amcDefaultSubmissionWindowDays]; only an auth failure is thrown, so
/// AMC never stays blocked on this setting.
class AmcConfigRepository {
  AmcConfigRepository({AmcRemoteDataSource? dataSource, SecureStore? storage})
      : _dataSource = dataSource,
        _storage = storage;

  final AmcRemoteDataSource? _dataSource;
  final SecureStore? _storage;

  AmcRemoteDataSource get _remote => _dataSource ?? amcRemoteDataSource;
  SecureStore get _store => _storage ?? SecureStore();

  static Map<String, dynamic> amcConfigMdmsRequest() => {
        'MdmsCriteria': {
          'tenantId': envConfig.variables.tenantId,
          'schemaCode': amcConfigMdmsSchemaCode,
          'moduleDetails': <dynamic>[],
        },
      };

  Future<void> load() async {
    List<dynamic>? docs;
    try {
      // The form-schema call is a plain MDMS v2 search by schema code.
      docs = await _remote.searchAmcFormSchemaDocs(amcConfigMdmsRequest());
      await _store.setAMCConfigRaw(docs
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList());
    } catch (error) {
      if (isAuthenticationFailure(error)) rethrow;
      debugPrint('AmcConfigRepository: using cached AMC.Config ($error)');
      docs = await _readCache();
    }
    amcSubmissionWindowDays = parseSubmissionWindowDays(docs);
  }

  Future<List<dynamic>?> _readCache() async {
    try {
      final raw = await _store.getAMCConfigRaw();
      if (raw == null) return null;
      final decoded = json.decode(raw);
      return decoded is List ? decoded : null;
    } catch (_) {
      return null;
    }
  }

  /// `submissionWindowDays` of the active `DEFAULT` record (else the first
  /// active one, like the backend's `list.get(0)`); a missing or negative
  /// value gives [amcDefaultSubmissionWindowDays].
  static int parseSubmissionWindowDays(List<dynamic>? docs) {
    final active = (docs ?? const [])
        .whereType<Map>()
        .where((doc) => doc['isActive'] != false && doc['data'] is Map)
        .toList();
    if (active.isEmpty) return amcDefaultSubmissionWindowDays;
    final record = active.firstWhere(
      (doc) =>
          (doc['data'] as Map)['code'] == amcConfigDefaultCode ||
          doc['uniqueIdentifier'] == amcConfigDefaultCode,
      orElse: () => active.first,
    );
    final value = (record['data'] as Map)['submissionWindowDays'];
    final days = value is num ? value.toInt() : int.tryParse('$value');
    return days != null && days >= 0 ? days : amcDefaultSubmissionWindowDays;
  }
}
