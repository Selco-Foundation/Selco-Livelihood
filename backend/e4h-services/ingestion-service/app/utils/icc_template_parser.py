"""Parse and validate the IC Report template workbook the Project Manager fills in.

The workbook is served straight out of filestore, so its layout is the source ICC sheet's:
columns A-E are `Sl. No. | Product | Make | Capacity | Quantity`, and rows come in exactly
three kinds -- section headers, category rows, and line items. See SECTION_* below.

Nothing here keys off a fixed row number -- the parser walks column A and tracks which section
and category it is currently inside, so the header block growing a line or a spacer row moving
changes nothing.

That is not the same as the Project Manager being free to restructure the sheet, and since field
names arrived it no longer is. Every cell is named from MDMS **by position**, so inserting or
deleting a line item re-points every name after it. The served workbook is protected to make that
hard to do by accident (`icc_template_service.protect_input_cells`) and the upload rejects a
workbook whose categories no longer match the form (`bom_form_catalog.structural_errors`). This
module stays deliberately ignorant of both: it reports what the sheet says, and the caller decides
whether that is allowed.
"""
from typing import Any, Dict, List, NamedTuple, Optional, Tuple

from openpyxl.worksheet.worksheet import Worksheet

from app.core.logging import AppLogger

logger = AppLogger().get_logger()

# The only three section titles that appear across all 14 source sheets.
SECTION_SOLAR = "bill of material"
SECTION_MACHINE = "associated machines"
SECTION_TECHNICIAN = "system functionality parameters"

# The components that define the system. The technician app shows their Make read-only from this
# template and blocks submit without it, so the Project Manager must fill it here.
# "Charge Controller" is the DC Solutions' name for the Inverter / PCU slot. A batteryless
# Solution has no Battery row, so it is never checked for one.
MAKE_REQUIRED_CATEGORIES = frozenset({"Solar Panel", "Battery", "Inverter / PCU", "Charge Controller"})

# Column positions within the BOM sections, 1-based.
COL_SL_NO = 1
COL_PRODUCT = 2
COL_MAKE = 3
COL_CAPACITY = 4
COL_QUANTITY = 5

# Header block labels: the two values the Project Manager may set, and the Solution's own two.
LABEL_TENDER = "tender no"
LABEL_PURCHASE_ORDER = "purchase/work order no"
LABEL_BUNDLE_CODE = "bundle"
LABEL_SYSTEM_TYPE = "system type"

ANNOTATION_HEADERS = ("status", "error")
STATUS_PASSED = "PASSED"
STATUS_FAILED = "FAILED"


class LineItem(NamedTuple):
    """One parsed BOM row, with the sheet row it came from so errors can be annotated."""
    row: int
    section: str          # "solar" | "machine"
    category: str
    product: str
    make: str
    capacity: str
    quantity: Optional[Any]   # kept raw; validation decides whether it is acceptable
    sl_no: Optional[int] = None


class ParsedTemplate(NamedTuple):
    line_items: List[LineItem]
    tender_number: Optional[str]
    purchase_order_number: Optional[str]
    bundle_code: Optional[str]
    # Where the two Project-Manager-editable header values live, so the download can unlock
    # exactly those cells before protecting the sheet. Defaulted and trailing so existing
    # positional construction of this tuple keeps working.
    tender_row: Optional[int] = None
    purchase_order_row: Optional[int] = None
    # The SYSTEM FUNCTIONALITY PARAMETERS header, where the Project Manager's part of the sheet
    # ends. None when the sheet has no such section.
    technician_row: Optional[int] = None
    # The Solution's system type, under its Bundle / Item Code. The row is None in a template from
    # before it was added; the value is None when the Solution has no system type.
    system_type: Optional[str] = None
    system_type_row: Optional[int] = None


def _text(value: Any) -> str:
    return "" if value is None else str(value).strip()


def _is_section_header(label: str) -> Optional[str]:
    lowered = label.lower()
    if lowered.startswith(SECTION_SOLAR):
        return "solar"
    if lowered.startswith(SECTION_MACHINE):
        return "machine"
    if lowered.startswith(SECTION_TECHNICIAN):
        return "technician"
    return None


def parse_worksheet(sheet: Worksheet) -> ParsedTemplate:
    """Walk the sheet top to bottom and pull out the two BOM sections.

    Row classification, in order of precedence:
      * column A matches a known section title -> switch section
      * column A is an integer -> a line item
      * column A is a non-empty string and column B is empty -> a category row
      * anything else -> ignored (the header block, blank spacers, notes)

    A line item is recognised on its Sl. No. alone, deliberately not on having a Product too.
    Requiring the Product would mean a Project Manager who cleared that cell had the whole
    row silently dropped from the stored template -- 39 line items quietly becoming 38, and
    the sheet still coming back PASSED. Keying on Sl. No. turns that into the "Product is
    required" row error it should be. Verified against all 14 source sheets: inside the BOM
    sections every integer Sl. No. already carries a product, so nothing is reclassified.

    Parsing stops at the SYSTEM FUNCTIONALITY PARAMETERS section: everything below it is the
    Field Technician's on-site readings, which the Project Manager does not fill.
    """
    line_items: List[LineItem] = []
    tender_number = purchase_order_number = bundle_code = None
    tender_row = purchase_order_row = technician_row = None
    system_type = system_type_row = None
    section: Optional[str] = None
    category = ""

    for row in sheet.iter_rows(min_row=1, max_row=sheet.max_row):
        label = _text(row[COL_SL_NO - 1].value) if len(row) >= COL_SL_NO else ""
        second = row[COL_PRODUCT - 1].value if len(row) >= COL_PRODUCT else None

        # The header block sits above the first section, and its values live in column B.
        if section is None and label:
            lowered = label.lower()
            if lowered.startswith(LABEL_TENDER):
                tender_number = _text(second) or None
                tender_row = row[0].row
            elif lowered.startswith(LABEL_PURCHASE_ORDER):
                purchase_order_number = _text(second) or None
                purchase_order_row = row[0].row
            elif LABEL_BUNDLE_CODE in lowered:
                bundle_code = _text(second) or None
            elif lowered.startswith(LABEL_SYSTEM_TYPE):
                system_type = _text(second) or None
                system_type_row = row[0].row

        if label:
            found = _is_section_header(label)
            if found == "technician":
                technician_row = row[0].row
                break
            if found:
                section, category = found, ""
                continue

        if section is None:
            continue

        raw_sl_no = row[COL_SL_NO - 1].value
        if isinstance(raw_sl_no, int) and not isinstance(raw_sl_no, bool):
            line_items.append(LineItem(
                row=row[0].row,
                section=section,
                category=category,
                product=_text(second),
                make=_text(row[COL_MAKE - 1].value) if len(row) >= COL_MAKE else "",
                capacity=_text(row[COL_CAPACITY - 1].value) if len(row) >= COL_CAPACITY else "",
                quantity=row[COL_QUANTITY - 1].value if len(row) >= COL_QUANTITY else None,
                sl_no=raw_sl_no,
            ))
        elif label and not _text(second):
            category = label

    logger.info(
        f"Parsed template sheet {sheet.title!r}: {sum(1 for i in line_items if i.section == 'solar')} "
        f"solar and {sum(1 for i in line_items if i.section == 'machine')} machine line items")
    return ParsedTemplate(line_items, tender_number, purchase_order_number, bundle_code,
                          tender_row, purchase_order_row, technician_row,
                          system_type, system_type_row)


def _validate_quantity(raw: Any) -> Optional[str]:
    """Blank is allowed by design -- the source sheet says quantities that depend on string
    configuration, cable run length or site layout are for the installing engineer to fill in
    on site. Anything present, though, has to be a positive whole number."""
    if raw is None or _text(raw) == "":
        return None
    if isinstance(raw, bool):
        return "Quantity must be a whole number"
    if isinstance(raw, int):
        return None if raw > 0 else "Quantity must be greater than zero"
    if isinstance(raw, float):
        if not raw.is_integer():
            return "Quantity must be a whole number"
        return None if raw > 0 else "Quantity must be greater than zero"
    try:
        value = float(_text(raw))
    except ValueError:
        return "Quantity must be a whole number"
    if not value.is_integer():
        return "Quantity must be a whole number"
    return None if value > 0 else "Quantity must be greater than zero"


def validate_line_items(parsed: ParsedTemplate) -> Tuple[Dict[int, List[str]], List[str]]:
    """Returns (errors keyed by sheet row, sheet-level errors).

    Sheet-level problems have no row to annotate, so the caller turns those into a 400 rather
    than a workbook.
    """
    row_errors: Dict[int, List[str]] = {}
    sheet_errors: List[str] = []

    def add(row: int, message: str) -> None:
        row_errors.setdefault(row, []).append(message)

    for item in parsed.line_items:
        if not item.product:
            add(item.row, "Product is required")
        quantity_error = _validate_quantity(item.quantity)
        if quantity_error:
            add(item.row, quantity_error)
        if (item.section == "solar"
                and item.category in MAKE_REQUIRED_CATEGORIES
                and not item.make):
            add(item.row, f"Make is required for {item.category}")
        # A line item with no category above it means rows were inserted before the first
        # category header, which would silently lose the item's grouping.
        if item.section == "solar" and not item.category:
            add(item.row, "This line item is not under any category")

    if not any(item.section == "solar" for item in parsed.line_items):
        sheet_errors.append(
            "The Bill Of Material (For Solar System) section has no line items. "
            "Every Solution in this programme is a solar installation.")

    return row_errors, sheet_errors


def to_sections(parsed: ParsedTemplate) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Build the (machine_section, solar_section) arrays that get stored as JSONB.

    Sl. No. is renumbered 1..N per section rather than carried over from the sheet, so the
    stored numbering is always contiguous even after the Project Manager inserts or deletes
    rows. For the machine section this is load-bearing: Vendor Assignment turns entry N into
    the MACHINE asset with component_sequence N, so position and slNo must agree.
    """
    machine_section: List[Dict[str, Any]] = []
    solar_section: List[Dict[str, Any]] = []

    for item in parsed.line_items:
        target = machine_section if item.section == "machine" else solar_section
        entry: Dict[str, Any] = {
            "slNo": len(target) + 1,
            "product": item.product,
            "capacity": item.capacity,
        }
        # Omitted rather than stored as empty so a blank cell reads as "for the technician to
        # fill" downstream, which is what the source sheet's own note says it means.
        if item.make:
            entry["make"] = item.make
        quantity = _normalise_quantity(item.quantity)
        if quantity is not None:
            entry["quantity"] = quantity
        if item.section == "solar":
            entry["category"] = item.category
        target.append(entry)

    return machine_section, solar_section


def _normalise_quantity(raw: Any) -> Optional[int]:
    if raw is None or _text(raw) == "":
        return None
    try:
        return int(float(_text(raw)))
    except ValueError:
        return None


def _annotation_columns(sheet: Worksheet) -> Tuple[int, int]:
    """Where to put the status/error columns.

    Reuses the pair already on the sheet when there is one. The Project Manager's normal loop
    is validate, fix the flagged rows in the returned workbook, re-upload -- so without this
    every round would append another status/error pair and a sheet would end up with three or
    four of them.

    Otherwise they go after the widest column actually used, discovered per sheet rather than
    fixed at F/G: the technician's section lower down reaches column I on some sheets, and a
    hardcoded position would overwrite real content.
    """
    for column in range(1, sheet.max_column + 1):
        if _text(sheet.cell(row=1, column=column).value).lower() == ANNOTATION_HEADERS[0]:
            return column, column + 1
    status_col = sheet.max_column + 1
    return status_col, status_col + 1


def read_only_errors(uploaded: ParsedTemplate, blank: ParsedTemplate) -> Dict[int, List[str]]:
    """Row errors for line items whose read-only cells -- Sl. No. and Product -- differ from the
    blank template's.

    The Project Manager fills only Make, Capacity and Quantity. The served sheet locks the rest,
    but protection is two clicks to remove, and a changed Product would flow straight into the
    stored template and from there into every asset's bill of material. Items are matched by
    position, the same way field names are assigned, so the caller must have rejected a
    different item count first (`strict=True` raises ValueError otherwise).
    """
    row_errors: Dict[int, List[str]] = {}
    for item, original in zip(uploaded.line_items, blank.line_items, strict=True):
        if item.sl_no != original.sl_no:
            row_errors.setdefault(item.row, []).append(
                f"Sl. No. can't be changed - it must be {original.sl_no}. Download the template again.")
        if _comparable(item.product) != _comparable(original.product):
            row_errors.setdefault(item.row, []).append(
                f"Product can't be changed - it must be '{original.product}'. "
                f"Download the template again.")
    return row_errors


def system_type_error(uploaded: ParsedTemplate, blank: ParsedTemplate) -> Optional[str]:
    """Why the uploaded System Type is not acceptable, or None.

    It is read-only, like the Product. A workbook downloaded before the row existed has nothing to
    compare and is accepted; what gets stored is the blank template's value either way.
    """
    if uploaded.system_type_row is None or blank.system_type_row is None:
        return None
    if _comparable(uploaded.system_type or "") == _comparable(blank.system_type or ""):
        return None
    expected = f"it must be '{blank.system_type}'" if blank.system_type else "it must be blank"
    return f"System Type can't be changed - {expected}. Download the template again."


def _comparable(value: str) -> str:
    """Whitespace-insensitive, so a cell Excel re-wrapped still matches."""
    return " ".join(value.split())


def annotate_worksheet(sheet: Worksheet, parsed: ParsedTemplate,
                       row_errors: Dict[int, List[str]]) -> int:
    """Write status/error columns against each line-item row and return the failure count."""
    status_col, error_col = _annotation_columns(sheet)
    sheet.cell(row=1, column=status_col, value=ANNOTATION_HEADERS[0])
    sheet.cell(row=1, column=error_col, value=ANNOTATION_HEADERS[1])

    failed = 0
    for item in parsed.line_items:
        messages = row_errors.get(item.row)
        if messages:
            failed += 1
            sheet.cell(row=item.row, column=status_col, value=STATUS_FAILED)
            sheet.cell(row=item.row, column=error_col, value="; ".join(dict.fromkeys(messages)))
        else:
            sheet.cell(row=item.row, column=status_col, value=STATUS_PASSED)
            sheet.cell(row=item.row, column=error_col, value="")
    return failed


def first_data_sheet(workbook) -> Worksheet:
    """The template has one solution sheet, but a Project Manager may have added their own.
    Pick the sheet that actually holds a BOM section rather than assuming a position or a name
    -- the name is the Solution's, and Excel truncates it at 31 characters."""
    for name in workbook.sheetnames:
        sheet = workbook[name]
        for row in sheet.iter_rows(min_row=1, max_row=min(sheet.max_row, 60)):
            label = _text(row[0].value) if row else ""
            if label and _is_section_header(label) in ("solar", "machine"):
                return sheet
    raise ValueError(
        "No Bill Of Material section found in the uploaded workbook. "
        "Please upload the template downloaded for this Solution.")
