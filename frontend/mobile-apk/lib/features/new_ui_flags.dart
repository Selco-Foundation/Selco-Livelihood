/// True while the backend APIs the new UI needs (centre list, summary
/// counts, report download) are missing. Every fake is marked
/// `// DUMMY-BACKEND:` and listed in NEW_UI_DUMMY_BACKEND.md.
/// Override with --dart-define=NEW_UI_DUMMY_BACKEND=false.
const kNewUiDummyBackend = bool.fromEnvironment('NEW_UI_DUMMY_BACKEND', defaultValue: true);

/// Project filters (Installations filter sheet, Download Reports "Select
/// Project"). Hidden until the business confirms vendors should see project
/// names. Turn on with --dart-define=NEW_UI_PROJECT_FILTER=true.
const kShowProjectFilter = bool.fromEnvironment('NEW_UI_PROJECT_FILTER', defaultValue: false);

/// The installation card shows a centre's assets as tabs (one status per
/// asset). The stacked layout is built too but stays off until the designer
/// picks one. Turn on with --dart-define=NEW_UI_STACKED_CARD=true.
const kStackedCentreCard = bool.fromEnvironment('NEW_UI_STACKED_CARD', defaultValue: false);
