import 'activity_facility_workflow/activity_facility_workflow.dart';
import 'facility_report.dart';
import 'mdms/common_masters.dart';

/// [battery2] is the second battery group of a two-battery solution (BOM keys
/// `bom_battery_2_*`). It is the same MDMS asset type as [battery], so both
/// share warranties, battery types and the Asset Registry `assetTypeID`;
/// [SolarAssetTypeLabel.batteryGroup] tells their units apart.
enum SolarAssetType { battery, battery2, inverter, panel }

typedef SolarBomFields = ({
  List<String> product,
  List<String> make,
  List<String> capacity,
  List<String> quantity,
});

/// `assetDetails` key marking which battery group a unit belongs to. Written
/// only for two-battery solutions, so single-battery submissions are
/// unchanged and any unit without it is read back as [SolarAssetType.battery].
const batteryGroupField = 'batteryGroup';

extension SolarAssetTypeLabel on SolarAssetType {
  String get label => switch (this) {
        SolarAssetType.battery => 'Battery',
        SolarAssetType.battery2 => 'Battery 2',
        SolarAssetType.inverter => 'Inverter / PCU',
        SolarAssetType.panel => 'Solar Panel',
      };

  String get pluralLabel => switch (this) {
        SolarAssetType.battery => 'Batteries',
        SolarAssetType.battery2 => 'Battery 2',
        SolarAssetType.inverter => 'Inverter/PCUs',
        SolarAssetType.panel => 'Panels',
      };

  bool get isBattery =>
      this == SolarAssetType.battery || this == SolarAssetType.battery2;

  /// The type whose MDMS asset type (code, label, warranties, battery types)
  /// this type uses.
  SolarAssetType get mdmsType =>
      this == SolarAssetType.battery2 ? SolarAssetType.battery : this;

  /// Value of [batteryGroupField] for a battery group; null otherwise.
  String? get batteryGroup => switch (this) {
        SolarAssetType.battery => 'BATTERY_1',
        SolarAssetType.battery2 => 'BATTERY_2',
        _ => null,
      };

  /// Workflow `documentType` of this type's group photos and videos. Battery 2
  /// keeps the `battery-` prefix so the web reviewer, which groups media by
  /// the part before the first `-`, still shows it in its Battery section.
  String mediaDocumentType(SolarFileKind kind) {
    final suffix = kind == SolarFileKind.video ? 'video' : 'image';
    return this == SolarAssetType.battery2
        ? 'battery-$suffix-2'
        : '$name-$suffix';
  }

  SolarBomFields get bomFields => switch (this) {
        // Single-battery solutions use the unnumbered keys; two-battery
        // solutions number them, and their first battery is this group.
        SolarAssetType.battery => (
            product: const ['bom_battery_product', 'bom_battery_1_product'],
            make: const ['bom_battery_make', 'bom_battery_1_make'],
            capacity: const ['bom_battery_capacity', 'bom_battery_1_capacity'],
            quantity: const ['bom_battery_quantity', 'bom_battery_1_quantity'],
          ),
        SolarAssetType.battery2 => (
            product: const ['bom_battery_2_product'],
            make: const ['bom_battery_2_make'],
            capacity: const ['bom_battery_2_capacity'],
            quantity: const ['bom_battery_2_quantity'],
          ),
        SolarAssetType.inverter => (
            product: const [
              'bom_inverter_pcu_product',
              'bom_charge_controller_product',
            ],
            make: const [
              'bom_inverter_pcu_make',
              'bom_charge_controller_make',
            ],
            capacity: const [
              'bom_inverter_pcu_capacity',
              'bom_charge_controller_capacity',
            ],
            quantity: const [
              'bom_inverter_pcu_quantity',
              'bom_charge_controller_quantity',
            ],
          ),
        SolarAssetType.panel => (
            product: const ['bom_solar_panel_product'],
            make: const ['bom_solar_panel_make'],
            capacity: const ['bom_solar_panel_capacity'],
            quantity: const ['bom_solar_panel_quantity'],
          ),
      };

  String get bomQuantityField => bomFields.quantity.first;
  String get bomProductField => bomFields.product.first;
}

/// Solar asset types the installer must record for [bom]. The battery groups
/// are the only optional ones: a solution without batteries has no battery
/// columns in its BOM at all, and only a two-battery solution has the
/// `bom_battery_2_*` ones. A battery field that is present — even with a zero
/// quantity, which the backend sometimes sends by mistake — still requires
/// that group. [alsoInclude] keeps types that already hold recorded data
/// (submitted assets, a saved draft) visible.
List<SolarAssetType> solarTypesRequiredByBom(
  Map<String, dynamic> bom, {
  Iterable<SolarAssetType> alsoInclude = const [],
}) {
  bool inBom(SolarAssetType type) {
    final fields = type.bomFields;
    return [
      ...fields.product,
      ...fields.make,
      ...fields.capacity,
      ...fields.quantity,
    ].any(bom.containsKey);
  }

  return [
    for (final type in SolarAssetType.values)
      if (!type.isBattery || inBom(type) || alsoInclude.contains(type)) type,
  ];
}

enum SolarWorkflowMode { newReport, pending, resubmission, approved }

enum SolarFileKind { image, video, pdf }

class SolarFileRef {
  const SolarFileRef({
    required this.name,
    required this.path,
    required this.kind,
    this.displayTitle,
    this.remoteId,
    this.mimeType,
    this.documentType,
    this.localPath,
    this.id,
    this.documentUid,
    this.status = 'ACTIVE',
    this.additionalDetails,
    this.geoLocation,
  });

  final String name;
  final String path;
  final SolarFileKind kind;
  final String? displayTitle;
  final String? remoteId;
  final String? mimeType;
  final String? documentType;
  final String? localPath;
  final String? id;
  final String? documentUid;
  final String status;
  final Map<String, dynamic>? additionalDetails;
  final Map<String, dynamic>? geoLocation;

  bool get isRemote => remoteId?.isNotEmpty == true || path.startsWith('http');
  String get viewerTitle =>
      displayTitle?.trim().isNotEmpty == true ? displayTitle!.trim() : name;

  bool get hasValidLocation {
    final latitude = geoLocation?['latitude']?.toString().trim();
    final longitude = geoLocation?['longitude']?.toString().trim();
    return latitude?.isNotEmpty == true &&
        longitude?.isNotEmpty == true &&
        double.tryParse(latitude!) != null &&
        double.tryParse(longitude!) != null;
  }

  bool get isValidForSubmission => isRemote || hasValidLocation;
  bool get hasCompleteNewDocumentMetadata =>
      isRemote || (hasValidLocation && documentUid?.trim().isNotEmpty == true);

  SolarFileRef copyWith({
    String? displayTitle,
    String? localPath,
    String? documentType,
    String? documentUid,
    Map<String, dynamic>? geoLocation,
    String? id,
  }) =>
      SolarFileRef(
        name: name,
        path: path,
        kind: kind,
        displayTitle: displayTitle ?? this.displayTitle,
        remoteId: remoteId,
        mimeType: mimeType,
        documentType: documentType ?? this.documentType,
        localPath: localPath ?? this.localPath,
        id: id ?? this.id,
        documentUid: documentUid ?? this.documentUid,
        status: status,
        additionalDetails: additionalDetails,
        geoLocation: geoLocation ?? this.geoLocation,
      );

  Map<String, dynamic> toJson() => {
        'name': name,
        'path': path,
        'kind': kind.name,
        if (displayTitle != null) 'displayTitle': displayTitle,
        if (remoteId != null) 'remoteId': remoteId,
        if (mimeType != null) 'mimeType': mimeType,
        if (documentType != null) 'documentType': documentType,
        if (localPath != null) 'localPath': localPath,
        if (id != null) 'id': id,
        if (documentUid != null) 'documentUid': documentUid,
        'status': status,
        if (additionalDetails != null) 'additionalDetails': additionalDetails,
        if (geoLocation != null) 'geoLocation': geoLocation,
      };

  factory SolarFileRef.fromJson(Map<String, dynamic> json) => SolarFileRef(
        name: (json['name'] ?? '').toString(),
        path: (json['path'] ?? json['fileStoreId'] ?? json['fileStore'] ?? '')
            .toString(),
        kind: SolarFileKind.values.firstWhere(
          (value) => value.name == json['kind'],
          orElse: () => _kindFromName((json['name'] ?? '').toString()),
        ),
        displayTitle: json['displayTitle']?.toString(),
        remoteId: json['remoteId']?.toString() ??
            json['fileStoreId']?.toString() ??
            json['fileStore']?.toString(),
        mimeType: json['mimeType']?.toString(),
        documentType: json['documentType']?.toString(),
        localPath: json['localPath']?.toString(),
        id: json['id']?.toString(),
        documentUid: json['documentUid']?.toString(),
        status: json['status']?.toString() ?? 'ACTIVE',
        additionalDetails: json['additionalDetails'] is Map
            ? Map<String, dynamic>.from(json['additionalDetails'] as Map)
            : null,
        geoLocation: json['geoLocation'] is Map
            ? Map<String, dynamic>.from(json['geoLocation'] as Map)
            : null,
      );

  static SolarFileKind _kindFromName(String name) {
    final lower = name.toLowerCase();
    if (lower.endsWith('.pdf')) return SolarFileKind.pdf;
    if (lower.endsWith('.mp4') ||
        lower.endsWith('.mov') ||
        lower.endsWith('.m4v')) {
      return SolarFileKind.video;
    }
    return SolarFileKind.image;
  }
}

class SolarAssetEntry {
  SolarAssetEntry({
    this.assetId,
    this.itemCode,
    this.serialNumber = '',
    this.capacity = '',
    this.batteryType = '',
    this.supportingPhoto,
    this.fields = const {},
  });

  String? assetId;
  String? itemCode;
  String serialNumber;
  String capacity;
  String batteryType;
  SolarFileRef? supportingPhoto;
  Map<String, dynamic> fields;

  bool get isComplete =>
      serialNumber.trim().isNotEmpty &&
      itemCode?.trim().isNotEmpty == true &&
      capacity.trim().isNotEmpty &&
      supportingPhoto?.hasCompleteNewDocumentMetadata == true;
}

class SolarAssetDraft {
  SolarAssetDraft({required this.type});

  final SolarAssetType type;
  String system = '';
  String totalCapacity = '';
  String capacityUnit = '';
  String warrantyDuration = '';
  final List<SolarAssetEntry> assets = [];
  final List<SolarFileRef> images = [];
  final List<SolarFileRef> videos = [];
  String? selectedBrandCode;
  final Map<String, List<String>> formOptions = {};
  final List<String> typeOptions = [];

  bool get detailsComplete =>
      warrantyDuration.isNotEmpty &&
      selectedBrandCode?.trim().isNotEmpty == true &&
      totalCapacity.trim().isNotEmpty;

  bool entryComplete(SolarAssetEntry entry) =>
      entry.isComplete &&
      (!type.isBattery || typeOptions.contains(entry.batteryType));

  bool get isComplete =>
      detailsComplete &&
      assets.isNotEmpty &&
      assets.every(entryComplete) &&
      images.isNotEmpty &&
      images.every((file) => file.hasCompleteNewDocumentMetadata) &&
      videos.every((file) => file.hasCompleteNewDocumentMetadata);
}

class SolarInstallationDraft {
  SolarInstallationDraft({
    required this.workflow,
    required this.mode,
  }) : assets = {
          for (final type in SolarAssetType.values)
            type: SolarAssetDraft(type: type),
        };

  final ActivityFacilityWorkflow workflow;
  final SolarWorkflowMode mode;
  final Map<SolarAssetType, int> counts = {
    for (final type in SolarAssetType.values) type: 0,
  };
  final Map<SolarAssetType, SolarAssetDraft> assets;
  final List<SolarFileRef> completionReportFiles = [];
  List<InstallationImageRequirement> installationRequirements = const [];
  final Map<String, List<SolarFileRef>> installationMedia = {};
  static const installationImagesSection = 'installation-images';
  final Set<String> submittedSections = {};

  static String? trackedFormSection(String name) {
    final normalized = name.trim().toLowerCase();
    return normalized.endsWith('_solar') || normalized.endsWith('_system')
        ? normalized
        : null;
  }

  bool isSectionSubmitted(String section) =>
      submittedSections.contains(section.trim().toLowerCase());

  String? get installationSystemType =>
      mergedBom['system_type']?.toString().trim().toUpperCase();

  String? systemCode;
  String? solutionId;

  /// MDMS `Installation.Solution` name for [solutionId]; display only.
  String? solutionName;
  String get solutionDisplayName => solutionName ?? solutionId ?? '';
  String? remoteBomId;
  String? solarAssetId;
  String? remoteBomName;
  String? invoiceNumber;
  Map<String, dynamic> remoteBomAdditionalDetails = const {};
  List<SolarAssetType> applicableTypes = SolarAssetType.values;
  final Set<SolarAssetType> _userSelectedCounts = {};
  final Map<SolarAssetType, String> assetTypeCodes = {};
  final Map<SolarAssetType, String> assetTypeLabels = {};
  final Map<SolarAssetType, List<String>> brandOptions = {};
  final Map<SolarAssetType, List<String>> warrantyOptions = {};
  final List<String> bomFormNames = [];
  final Map<String, Map<String, dynamic>> dynamicFormAnswers = {};
  final Map<String, dynamic> mergedBom = {};
  // Display-only sibling data; never included in saveSolar or submission.
  final Map<String, dynamic> associatedMachineValues = {};
  Future<void>? associatedMachinesLoading;
  bool associatedMachinesAvailable = false;
  bool associatedMachinesFailed = false;
  final List<Map<String, dynamic>> backendDocuments = [];
  final List<WorkflowComment> rejectionComments = [];

  List<WorkflowComment> rejectionCommentsFor(SolarAssetType type) {
    final code = (assetTypeCodes[type] ?? type.name).trim().toUpperCase();
    return rejectionComments
        .where((comment) =>
            comment.assetType?.trim().toUpperCase() == code ||
            comment.assetType?.trim().toUpperCase() == type.name.toUpperCase())
        .toList();
  }

  List<WorkflowComment> installationRejectionComments(String code) {
    final expected = 'INSTALLATION_IMAGE_${code.trim().toUpperCase()}';
    return rejectionComments
        .where((comment) => comment.assetType?.trim().toUpperCase() == expected)
        .toList();
  }

  List<WorkflowComment> get otherRejectionComments => rejectionComments.where(
        (comment) {
          final type = comment.assetType?.trim().toUpperCase() ?? '';
          final isAsset = SolarAssetType.values.any((assetType) {
            final code =
                (assetTypeCodes[assetType] ?? assetType.name).toUpperCase();
            return type == code || type == assetType.name.toUpperCase();
          });
          return !isAsset;
        },
      ).toList();

  String get cacheKey => workflow.activityFacilityCacheKey;
  String get facilityName => workflow.facilityTitle;

  /// Whether this solution has a second battery group; then the two groups
  /// are named "Battery 1" and "Battery 2" everywhere.
  bool get hasTwoBatteries => applicableTypes.contains(SolarAssetType.battery2);

  String labelFor(SolarAssetType type) {
    if (type == SolarAssetType.battery2) return 'Battery 2';
    if (type == SolarAssetType.battery && hasTwoBatteries) return 'Battery 1';
    return type == SolarAssetType.inverter
        ? type.label
        : (assetTypeLabels[type] ?? type.label);
  }

  /// Heading of a group's count row ("Batteries", or "Battery 1" when the
  /// solution has two battery groups).
  String pluralLabelFor(SolarAssetType type) =>
      type.isBattery && hasTwoBatteries ? labelFor(type) : type.pluralLabel;

  /// Title of unit [number] (1-based) of a battery group whose name already
  /// carries a number, e.g. "Battery 2 - 3"; null when the screen's usual
  /// "<name> <number>" title is unambiguous.
  String? numberedBatteryUnitLabel(SolarAssetType type, int number) =>
      type.isBattery && hasTwoBatteries ? '${labelFor(type)} - $number' : null;
  List<String> warrantiesFor(SolarAssetType type) =>
      warrantyOptions[type] ?? const [];
  List<String> brandsFor(SolarAssetType type) => brandOptions[type] ?? const [];

  int countFor(SolarAssetType type) => counts[type] ?? 0;
  bool hasUserSelectedCount(SolarAssetType type) =>
      _userSelectedCounts.contains(type);

  void setCount(SolarAssetType type, int count) {
    if (count <= 0) {
      if (countFor(type) == 0) {
        counts[type] = 0;
        assets[type]!.assets.clear();
      }
      return;
    }
    counts[type] = count;
    _userSelectedCounts.add(type);
    reconcileEntries(type);
    syncCountToBom(type);
  }

  void seedCountFromBom(SolarAssetType type, int count) {
    if (hasUserSelectedCount(type)) {
      syncCountToBom(type);
      return;
    }
    counts[type] = count > 0 ? count : 0;
    reconcileEntries(type);
  }

  void syncCountToBom(SolarAssetType type) {
    final fieldName = _quantityFieldForWrite(type);
    final count = countFor(type);
    mergedBom[fieldName] = count;
    for (final answers in dynamicFormAnswers.values) {
      if (answers.containsKey(fieldName)) answers[fieldName] = count;
    }
  }

  void syncCountsToBom() {
    for (final type in applicableTypes) {
      syncCountToBom(type);
    }
  }

  /// Keeps the selected count and its editable unit slots in lockstep.
  /// Cached drafts created by older app versions can contain a count without
  /// the corresponding entry maps; padding those slots prevents an otherwise
  /// empty Add New Asset page while preserving every entry that does exist.
  void reconcileEntries(SolarAssetType type) {
    final selectedCount = countFor(type);
    final asset = assets[type]!;
    final entries = asset.assets;
    final batteryType = entries.isEmpty ? '' : entries.first.batteryType;
    final product = resolvedBomText(type.bomFields.product);
    while (entries.length < selectedCount) {
      entries.add(SolarAssetEntry(
        itemCode: product.isEmpty ? null : product,
        capacity: asset.totalCapacity,
        batteryType: type.isBattery ? batteryType : '',
      ));
    }
    if (entries.length > selectedCount) {
      entries.removeRange(selectedCount, entries.length);
    }
  }

  void resetCount(SolarAssetType type) {
    counts[type] = 0;
    _userSelectedCounts.remove(type);
    assets[type]!.assets.clear();
  }

  bool completeFor(SolarAssetType type) {
    final count = countFor(type);
    if (count == 0) return false;
    return warrantiesFor(type).contains(assets[type]!.warrantyDuration) &&
        assets[type]!.assets.length == count &&
        assets[type]!.isComplete;
  }

  bool get allCountsEntered =>
      applicableTypes.every((type) => countFor(type) > 0);
  bool get allAssetTypesComplete => applicableTypes.every(completeFor);

  bool isInstallationImageComplete(InstallationImageRequirement requirement) {
    final files = installationMedia[requirement.code] ?? const <SolarFileRef>[];
    if (!requirement.isRequired && files.isEmpty) return true;
    return files.length >= requirement.requiredCount &&
        files.every((file) => file.hasCompleteNewDocumentMetadata);
  }

  bool get installationImagesComplete =>
      installationRequirements.isNotEmpty &&
      installationRequirements.every(isInstallationImageComplete);
  bool get canSubmit =>
      allAssetTypesComplete &&
      installationImagesComplete &&
      completionReportFiles
          .every((file) => file.hasCompleteNewDocumentMetadata);
  bool get allDocumentsMetadataComplete => [
        ...completionReportFiles,
        for (final files in installationMedia.values) ...files,
        for (final asset in assets.values) ...[
          ...asset.images,
          ...asset.videos,
          for (final entry in asset.assets)
            if (entry.supportingPhoto != null) entry.supportingPhoto!,
        ],
      ].every((file) => file.hasCompleteNewDocumentMetadata);
  bool get isReadOnly =>
      mode == SolarWorkflowMode.pending || mode == SolarWorkflowMode.approved;

  String resolvedBomText(Iterable<String> fields) {
    for (final field in fields) {
      final value = (mergedBom[field] ?? '').toString().trim();
      if (value.isNotEmpty) return value;
    }
    return '';
  }

  int resolvedBomQuantity(Iterable<String> fields) {
    for (final field in fields) {
      final value = _positiveWholeNumber(mergedBom[field]);
      if (value != null) return value;
    }
    return 0;
  }

  String _quantityFieldForWrite(SolarAssetType type) {
    final fields = type.bomFields;
    final primary = fields.quantity.first;
    final fallback = fields.quantity.length > 1 ? fields.quantity[1] : null;
    if (_positiveWholeNumber(mergedBom[primary]) != null) return primary;
    if (fallback != null && _positiveWholeNumber(mergedBom[fallback]) != null) {
      return fallback;
    }
    if (mergedBom.containsKey(primary)) return primary;
    if (fallback != null && mergedBom.containsKey(fallback)) return fallback;

    final primaryFamily = [
      fields.product.first,
      fields.make.first,
      fields.capacity.first,
    ];
    if (primaryFamily.any(mergedBom.containsKey)) return primary;
    if (fallback != null) {
      final fallbackFamily = [
        fields.product[1],
        fields.make[1],
        fields.capacity[1],
      ];
      if (fallbackFamily.any(mergedBom.containsKey)) return fallback;
    }
    return primary;
  }

  int? _positiveWholeNumber(dynamic value) {
    final parsed = value is num ? value : num.tryParse('$value');
    if (parsed == null || parsed <= 0 || parsed != parsed.truncate()) {
      return null;
    }
    return parsed.toInt();
  }
}
