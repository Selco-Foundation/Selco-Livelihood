import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:isar/isar.dart' show Isar;
import 'package:livelihood/data/nosql/cache_installation_data.dart';
import 'package:livelihood/model/activity_facility/activity_facility.dart';
import 'package:livelihood/model/activity_facility_workflow/activity_facility_workflow.dart';
import 'package:livelihood/model/asset_type/asset_type.dart';
import 'package:livelihood/model/bom/bom.dart';
import 'package:livelihood/model/mdms/asset_registry_response.dart';
import 'package:livelihood/model/solar_installation_draft.dart';
import 'package:livelihood/model/warranty/warranty.dart';
import 'package:livelihood/repositories/asset_mdms_repository.dart';
import 'package:livelihood/repositories/installation_cache_repo.dart';
import 'package:livelihood/repositories/installation_draft_repository.dart';
import 'package:livelihood/utils/envConfig.dart';
import 'package:livelihood/utils/submission_payload.dart';

/// BOM of a two-battery solution (Integrated Processing Custom), as the
/// backend sends it: the batteries and their racks under numbered keys.
const _twoBatteryBom = <String, dynamic>{
  'bom_battery_1_product':
      'Solar Battery-Flooded Tall Tubular Lead Acid-200-Ah-12V-c10',
  'bom_battery_1_make': 'selco',
  'bom_battery_1_capacity': 'Flooded Tall Tubular | 200 Ah | 12 V | C10',
  'bom_battery_1_quantity': 12,
  'bom_battery_2_product': 'Battery Rack-GI-Tubular GEL-4-batteries',
  'bom_battery_2_make': 'selco',
  'bom_battery_2_capacity': '4 batteries per rack',
  'bom_battery_2_quantity': 3,
  'bom_inverter_pcu_product': 'PCU-ITEM',
  'bom_inverter_pcu_make': 'selco',
  'bom_inverter_pcu_capacity': '5 kVA',
  'bom_inverter_pcu_quantity': 1,
  'bom_solar_panel_product': 'PANEL-ITEM',
  'bom_solar_panel_make': 'selco',
  'bom_solar_panel_capacity': '550 Wp',
  'bom_solar_panel_quantity': 2,
};

const _singleBatteryBom = <String, dynamic>{
  'bom_battery_product': 'BATTERY-ITEM',
  'bom_battery_make': 'selco',
  'bom_battery_capacity': '120 Ah',
  'bom_battery_quantity': 2,
  'bom_inverter_pcu_product': 'PCU-ITEM',
  'bom_inverter_pcu_make': 'selco',
  'bom_inverter_pcu_capacity': '5 kVA',
  'bom_inverter_pcu_quantity': 1,
  'bom_solar_panel_product': 'PANEL-ITEM',
  'bom_solar_panel_make': 'selco',
  'bom_solar_panel_capacity': '550 Wp',
  'bom_solar_panel_quantity': 1,
};

final _mdms = AssetRegistryMdmsResponse(
  assetRegistry: AssetRegistryModule(
    assetTypeSchema: [
      const AssetTypeData(
        id: 1,
        assetType: [
          AssetType(
            code: 'BATTERY',
            name: 'Battery',
            active: true,
            formFields: [
              AssetTypeFormField(types: ['Lead Acid', 'Lithium']),
            ],
          ),
          AssetType(code: 'INVERTER', name: 'Inverter', active: true),
          AssetType(code: 'PANEL', name: 'Panel', active: true),
        ],
      ),
    ],
    warrantyDurationSchema: [
      WarrantyData(
        id: 1,
        warrantyDuration: [
          for (final code in ['BATTERY', 'INVERTER', 'PANEL'])
            Warranty(
              active: true,
              duration: '5',
              format: 'Years',
              assetTypeCode: code,
            ),
        ],
      ),
    ],
  ),
);

ActivityFacilityWorkflow _workflow(
  Map<String, dynamic> bom, {
  String id = 'two-battery-facility',
}) =>
    ActivityFacilityWorkflow(
      activityFacility: ActivityFacility(
        id: id,
        facilityId: 'facility-1',
        solutionId: '202627PASF0000596',
        billOfMaterial: BillOfMaterial(
          id: 'solar-bom',
          name: 'Solar',
          additionalDetails: const {'componentType': 'SOLAR'},
          data: bom,
        ),
      ),
    );

InstallationDraftRepository _repository({
  List<Map<String, dynamic>> assets = const [],
  dynamic local,
}) =>
    InstallationDraftRepository(
      mdmsRepository: AssetMdmsRepository(initial: _mdms),
      bomSearch: (_) async => const [],
      assetSearch: (_) async => assets,
      localDraft: (_) async => local,
    );

SolarFileRef _photo(String name, {String? documentType}) => SolarFileRef(
      name: '$name.jpg',
      path: 'file-$name',
      remoteId: 'file-$name',
      kind: SolarFileKind.image,
      documentType: documentType,
      documentUid: 'DOC-$name',
    );

/// Completes every unit of every group, as the installer would.
void _fill(SolarInstallationDraft draft) {
  for (final type in draft.applicableTypes) {
    final asset = draft.assets[type]!..warrantyDuration = '5 Years';
    for (final indexed in asset.assets.indexed) {
      indexed.$2
        ..serialNumber = '${type.name.toUpperCase()}-${indexed.$1 + 1}'
        ..supportingPhoto = _photo('${type.name}-unit-${indexed.$1 + 1}')
        ..batteryType = type.isBattery ? 'Lead Acid' : '';
    }
    asset.images.add(_photo('${type.name}-group'));
  }
}

List<Map<String, dynamic>> _units(Map<String, dynamic> payload) =>
    ((payload['assets'] as List).single['children'] as List)
        .cast<Map<String, dynamic>>();

void main() {
  setUpAll(() async => envConfig.initialize());

  test(
      'two-battery BOM shows Battery 1 and Battery 2 prefilled from its '
      'numbered keys', () async {
    final repository = _repository();
    final draft = repository.createSolar(
        _workflow(_twoBatteryBom), SolarWorkflowMode.newReport);
    await repository.hydrateSolar(draft);

    expect(draft.applicableTypes, SolarAssetType.values);
    expect(draft.hasTwoBatteries, isTrue);

    final battery1 = draft.assets[SolarAssetType.battery]!;
    expect(draft.countFor(SolarAssetType.battery), 12);
    expect(battery1.assets, hasLength(12));
    expect(battery1.selectedBrandCode, 'selco');
    expect(
        battery1.totalCapacity, 'Flooded Tall Tubular | 200 Ah | 12 V | C10');
    expect(battery1.assets.first.itemCode,
        'Solar Battery-Flooded Tall Tubular Lead Acid-200-Ah-12V-c10');

    final battery2 = draft.assets[SolarAssetType.battery2]!;
    expect(draft.countFor(SolarAssetType.battery2), 3);
    expect(battery2.assets, hasLength(3));
    expect(battery2.totalCapacity, '4 batteries per rack');
    expect(battery2.assets.first.itemCode,
        'Battery Rack-GI-Tubular GEL-4-batteries');

    // Battery 2 is the same MDMS / Asset Registry type as Battery 1.
    expect(draft.assetTypeCodes[SolarAssetType.battery2], 'BATTERY');
    expect(battery2.typeOptions, ['Lead Acid', 'Lithium']);
    expect(draft.warrantiesFor(SolarAssetType.battery2), ['5 Years']);

    expect(draft.labelFor(SolarAssetType.battery), 'Battery 1');
    expect(draft.labelFor(SolarAssetType.battery2), 'Battery 2');
    expect(draft.pluralLabelFor(SolarAssetType.battery), 'Battery 1');
    expect(draft.pluralLabelFor(SolarAssetType.battery2), 'Battery 2');
    expect(draft.numberedBatteryUnitLabel(SolarAssetType.battery2, 3),
        'Battery 2 - 3');
    expect(draft.numberedBatteryUnitLabel(SolarAssetType.panel, 1), isNull);
  });

  test('changing a count writes it back to that group\'s numbered key', () {
    final draft = _repository()
        .createSolar(_workflow(_twoBatteryBom), SolarWorkflowMode.newReport);

    draft.setCount(SolarAssetType.battery, 11);
    draft.setCount(SolarAssetType.battery2, 4);

    expect(draft.mergedBom['bom_battery_1_quantity'], 11);
    expect(draft.mergedBom['bom_battery_2_quantity'], 4);
    expect(draft.mergedBom.containsKey('bom_battery_quantity'), isFalse);
    expect(draft.assets[SolarAssetType.battery2]!.assets, hasLength(4));
  });

  test('single-battery BOM keeps its labels, media types and payload', () {
    final draft = _repository()
        .createSolar(_workflow(_singleBatteryBom), SolarWorkflowMode.newReport);

    expect(draft.applicableTypes, [
      SolarAssetType.battery,
      SolarAssetType.inverter,
      SolarAssetType.panel,
    ]);
    expect(draft.hasTwoBatteries, isFalse);
    expect(draft.labelFor(SolarAssetType.battery), 'Battery');
    expect(draft.pluralLabelFor(SolarAssetType.battery), 'Batteries');
    expect(draft.numberedBatteryUnitLabel(SolarAssetType.battery, 1), isNull);

    draft.setCount(SolarAssetType.battery, 3);
    expect(draft.mergedBom['bom_battery_quantity'], 3);
    expect(draft.mergedBom.containsKey('bom_battery_1_quantity'), isFalse);

    _fill(draft);
    final payload = buildSolarSubmissionPayload(draft);
    final batteries =
        _units(payload).where((unit) => unit['assetTypeID'] == 'BATTERY');
    expect(batteries, hasLength(3));
    for (final unit in batteries) {
      expect(unit['name'], 'Battery');
      expect(unit['assetDetails'], isNot(contains(batteryGroupField)));
      expect(unit['assetDetails']['name'], 'Battery');
    }
    expect(
      (payload['workflowDocuments'] as List)
          .map((document) => document['documentType']),
      containsAll(['battery-image', 'inverter-image', 'panel-image']),
    );
  });

  test('payload tags each battery unit and photo with its group', () {
    final draft = _repository()
        .createSolar(_workflow(_twoBatteryBom), SolarWorkflowMode.newReport);
    _fill(draft);
    expect(draft.canSubmit, isFalse); // installation images still missing
    expect(draft.allAssetTypesComplete, isTrue);

    final payload = buildSolarSubmissionPayload(draft);
    final batteries = _units(payload)
        .where((unit) => unit['assetTypeID'] == 'BATTERY')
        .toList();
    expect(batteries, hasLength(15));

    final group1 = batteries.where(
        (unit) => unit['assetDetails'][batteryGroupField] == 'BATTERY_1');
    final group2 = batteries.where(
        (unit) => unit['assetDetails'][batteryGroupField] == 'BATTERY_2');
    expect(group1, hasLength(12));
    expect(group2, hasLength(3));
    expect(group1.map((unit) => unit['name']).toSet(), {'Battery 1'});
    expect(group2.map((unit) => unit['name']).toSet(), {'Battery 2'});
    expect(group2.first['assetDetails']['name'], 'Battery 2');
    expect(group2.first['assetDetails']['batteryType'], 'Lead Acid');
    expect(group2.first['assetDetails']['capacity'], '4 batteries per rack');
    expect(group2.first['itemCode'], 'Battery Rack-GI-Tubular GEL-4-batteries');

    final documentTypes = (payload['workflowDocuments'] as List)
        .map((document) => document['documentType'])
        .toList();
    expect(documentTypes, containsAll(['battery-image', 'battery-image-2']));

    // The submitted BOM keeps the backend's numbered keys only.
    final bom = payload['bom']['data'] as Map<String, dynamic>;
    expect(bom['bom_battery_1_quantity'], 12);
    expect(bom['bom_battery_2_quantity'], 3);
    expect(bom.containsKey('bom_battery_quantity'), isFalse);
  });

  test('photos taken on the Battery 2 screen use the battery-image-2 type', () {
    expect(SolarAssetType.battery2.mediaDocumentType(SolarFileKind.image),
        'battery-image-2');
    expect(SolarAssetType.battery2.mediaDocumentType(SolarFileKind.video),
        'battery-video-2');
    expect(SolarAssetType.battery.mediaDocumentType(SolarFileKind.image),
        'battery-image');
    expect(SolarAssetType.panel.mediaDocumentType(SolarFileKind.video),
        'panel-video');
  });

  for (final mode in [
    SolarWorkflowMode.pending,
    SolarWorkflowMode.resubmission,
    SolarWorkflowMode.approved,
  ]) {
    test(
        '${mode.name}: submitted units, photos and rejections go back to '
        'Battery 1 and Battery 2', () async {
      // Submit a complete two-battery report...
      final submitted = _repository()
          .createSolar(_workflow(_twoBatteryBom), SolarWorkflowMode.newReport);
      _fill(submitted);
      final payload = buildSolarSubmissionPayload(submitted);
      // ...and read it back the way the Asset Registry returns it.
      final solar =
          Map<String, dynamic>.from((payload['assets'] as List).single as Map)
            ..['assetId'] = 'solar-1';
      solar['children'] = [
        for (final indexed in _units(payload).indexed)
          {...indexed.$2, 'assetId': 'unit-${indexed.$1}'},
      ];

      final workflow = ActivityFacilityWorkflow.fromJson({
        'activityFacility': {
          'id': 'two-battery-facility',
          'facilityId': 'facility-1',
          'solutionId': '202627PASF0000596',
          'billOfMaterial': {
            'id': 'solar-bom',
            'name': 'Solar',
            'additionalDetails': {'componentType': 'SOLAR'},
            'data': _twoBatteryBom,
          },
        },
        'workflow': {
          'documents': [
            {'documentType': 'battery-image', 'fileStoreId': 'b1-photo'},
            {'documentType': 'battery-image-2', 'fileStoreId': 'b2-photo'},
          ],
        },
        'transactions': [
          {
            'transactionId': 'latest',
            'comments': [
              {
                'commentMessage':
                    '{"reasonCode":"SERIAL_MISMATCH","comment":"Recheck","sectionLabel":"BATTERY"}',
                'assetType': 'BATTERY',
              },
            ],
          },
        ],
      });
      final repository = _repository(assets: [solar]);
      final draft = repository.createSolar(workflow, mode);
      await repository.hydrateSolar(draft);

      expect(draft.applicableTypes, SolarAssetType.values);
      expect(draft.countFor(SolarAssetType.battery), 12);
      expect(draft.countFor(SolarAssetType.battery2), 3);
      final battery2 = draft.assets[SolarAssetType.battery2]!;
      expect(battery2.assets.map((unit) => unit.serialNumber),
          ['BATTERY2-1', 'BATTERY2-2', 'BATTERY2-3']);
      expect(battery2.assets.first.batteryType, 'Lead Acid');
      expect(battery2.assets.first.fields, isNot(contains(batteryGroupField)));
      expect(battery2.warrantyDuration, '5 Years');
      expect(draft.assets[SolarAssetType.battery]!.assets.first.serialNumber,
          'BATTERY-1');

      expect(battery2.images.map((file) => file.remoteId), ['b2-photo']);
      expect(
          draft.assets[SolarAssetType.battery]!.images
              .map((file) => file.remoteId),
          ['b1-photo']);

      // The reviewer has one Battery section, so its rejection applies to both.
      expect(draft.rejectionCommentsFor(SolarAssetType.battery), hasLength(1));
      expect(draft.rejectionCommentsFor(SolarAssetType.battery2), hasLength(1));
      expect(draft.otherRejectionComments, isEmpty);

      if (mode == SolarWorkflowMode.resubmission) {
        // Resubmitting updates the same Asset Registry units, still tagged.
        final resubmitted = buildSolarSubmissionPayload(draft);
        final byId = {
          for (final unit in _units(resubmitted)) unit['assetId']: unit,
        };
        expect(byId, hasLength(_units(payload).length));
        for (final original in solar['children'] as List) {
          final unit = byId[original['assetId']]!;
          expect(unit['assetDetails'][batteryGroupField],
              original['assetDetails'][batteryGroupField]);
          expect(unit['serialNumber'], original['serialNumber']);
        }
      }
    });
  }

  test('battery units submitted without a group marker stay in Battery 1',
      () async {
    final repository = _repository(assets: [
      {
        'assetId': 'solar-1',
        'assetTypeID': 'SOLAR',
        'children': [
          {
            'assetId': 'old-battery',
            'assetTypeID': 'BATTERY',
            'serialNumber': 'OLD-1',
            'assetDetails': {'capacity': '120 Ah', 'batteryType': 'Lead Acid'},
          },
        ],
      },
    ]);
    final draft = repository.createSolar(
        _workflow(_singleBatteryBom), SolarWorkflowMode.approved);
    await repository.hydrateSolar(draft);

    expect(draft.countFor(SolarAssetType.battery), 1);
    expect(draft.countFor(SolarAssetType.battery2), 0);
    expect(draft.applicableTypes, isNot(contains(SolarAssetType.battery2)));
    expect(draft.labelFor(SolarAssetType.battery), 'Battery');
  });

  test('a saved draft restores Battery 2 entries, photos and counts', () async {
    final directory = await Directory.systemTemp.createTemp('two-battery-');
    final isar = await Isar.open([CacheInstallationDataSchema],
        directory: directory.path, inspector: false);
    addTearDown(() async {
      await isar.close(deleteFromDisk: true);
      await directory.delete(recursive: true);
    });
    final repository = _repository();
    final draft = repository.createSolar(
        _workflow(_twoBatteryBom, id: 'two-battery-draft'),
        SolarWorkflowMode.newReport);
    _fill(draft);
    draft.setCount(SolarAssetType.battery2, 2);
    await repository.saveSolar(draft, requirePersistence: true);
    final saved = await installationCacheRepository.getJson(
        'solar-draft', draft.cacheKey);
    expect(saved, isA<Map>());

    final restoredRepository = _repository(local: saved);
    final restored = restoredRepository.createSolar(
        _workflow(_twoBatteryBom, id: 'two-battery-draft'),
        SolarWorkflowMode.newReport);
    await restoredRepository.hydrateSolar(restored);

    expect(restored.countFor(SolarAssetType.battery2), 2);
    expect(restored.mergedBom['bom_battery_2_quantity'], 2);
    final battery2 = restored.assets[SolarAssetType.battery2]!;
    expect(battery2.assets.map((unit) => unit.serialNumber),
        ['BATTERY2-1', 'BATTERY2-2']);
    expect(battery2.assets.first.batteryType, 'Lead Acid');
    expect(battery2.images.single.name, 'battery2-group.jpg');
    expect(restored.countFor(SolarAssetType.battery), 12);
  });
}
