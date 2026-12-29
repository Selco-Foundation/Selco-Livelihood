import type { FieldType, FieldTypeGroup, SectorListName } from "../../types/assessment-form";

type Text = readonly [key: string, fallback: string];

/** Labels of the type picker's groups; which types sit in each comes from MDMS (`assessment.FieldType.group`). */
export const FIELD_TYPE_GROUP_LABELS: readonly { group: FieldTypeGroup; label: Text }[] = [
  { group: "TEXT", label: ["ES_PM_ASSESSMENT_TYPE_GROUP_TEXT", "Text"] },
  { group: "NUMBERS", label: ["ES_PM_ASSESSMENT_TYPE_GROUP_NUMBERS", "Numbers"] },
  { group: "CHOICES", label: ["ES_PM_ASSESSMENT_TYPE_GROUP_CHOICES", "Choices"] },
  { group: "MORE", label: ["ES_PM_ASSESSMENT_TYPE_GROUP_MORE", "Photos and more"] },
];

/** English fallbacks of the type labels (MDMS gives the label keys). */
export const FIELD_TYPE_LABELS: Record<FieldType, Text> = {
  auto: ["ES_PM_ASSESSMENT_TYPE_AUTO", "Auto-filled"],
  text: ["ES_PM_ASSESSMENT_TYPE_TEXT", "Short text"],
  longtext: ["ES_PM_ASSESSMENT_TYPE_LONGTEXT", "Long text"],
  number: ["ES_PM_ASSESSMENT_TYPE_NUMBER", "Number"],
  numunit: ["ES_PM_ASSESSMENT_TYPE_NUMUNIT", "Number + unit"],
  qty: ["ES_PM_ASSESSMENT_TYPE_QTY", "Quantity per period"],
  dims: ["ES_PM_ASSESSMENT_TYPE_DIMS", "Length × width"],
  single: ["ES_PM_ASSESSMENT_TYPE_SINGLE", "Single choice"],
  multi: ["ES_PM_ASSESSMENT_TYPE_MULTI", "Multi-select"],
  dropdown: ["ES_PM_ASSESSMENT_TYPE_DROPDOWN", "Dropdown"],
  grouped: ["ES_PM_ASSESSMENT_TYPE_GROUPED", "Grouped tap-to-select"],
  picture: ["ES_PM_ASSESSMENT_TYPE_PICTURE", "Picture choice"],
  yesno: ["ES_PM_ASSESSMENT_TYPE_YESNO", "Yes / No + note"],
  photodet: ["ES_PM_ASSESSMENT_TYPE_PHOTODET", "Photo + details"],
  photo: ["ES_PM_ASSESSMENT_TYPE_PHOTO", "Photos (tagged)"],
  slots: ["ES_PM_ASSESSMENT_TYPE_SLOTS", "Time slots"],
  equip: ["ES_PM_ASSESSMENT_TYPE_EQUIP", "Equipment list"],
};

/** English fallbacks of the option source labels (MDMS `assessment.OptionSource` gives the label keys). */
export const SECTOR_LIST_TEXT: Record<SectorListName, Text> = {
  VALUE_CHAIN: ["ES_PM_ASSESSMENT_LIST_VALUE_CHAIN", "What they grow, rear or make, grouped by value chain (follows the sector)"],
  SCALE_UNITS: ["ES_PM_ASSESSMENT_LIST_SCALE_UNITS", "Scale units of the sector (acres, animals, machines…)"],
  OUTPUT_UNITS: ["ES_PM_ASSESSMENT_LIST_OUTPUT_UNITS", "Output units of the sector (kg, litres…)"],
  RECOMMENDED_SOLUTIONS: ["ES_PM_ASSESSMENT_LIST_SOLUTIONS", "Recommended solutions of the sector"],
  SELECTED_ITEMS: ["ES_PM_ASSESSMENT_LIST_SELECTED_ITEMS", "The items picked in B1b"],
};

/** Largest picture kept in the browser store (decision 5: images stay in the browser for now). */
export const MAX_IMAGE_BYTES = 1024 * 1024;
