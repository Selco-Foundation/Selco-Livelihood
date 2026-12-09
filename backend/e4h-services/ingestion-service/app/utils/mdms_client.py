import logging
from typing import List, Dict, Any, Optional, Tuple

import requests

from app.core.tenant import LIVELIHOOD_TENANT_ID
from app.schemas.request_info import RequestInfo
from app.schemas.vendor_ingestion_shema_response import IngestionSchemaResponse, MDMS, MDMSDataSource


# The BOM form masters sit on the IC template upload path, which a Project Manager is waiting on.
# Bounded so a hung MDMS surfaces as a clear failure rather than a stalled request.
MDMS_REQUEST_TIMEOUT_SECONDS = 30

# MDMS v2 returns only `mdms.default.limit` records (100 on prod) when a search carries no limit, newest first,
# and says nothing about the rest. Every list is therefore read page by page.
MDMS_PAGE_SIZE = 500
MDMS_MAX_PAGES = 200  # safety stop: 200 x 500 records is far beyond any master

logger = logging.getLogger(__name__)


def get_nested_value(data: Dict[str, Any], path: str) -> Any:
    """Resolve a dotted path (optionally prefixed with '$.') against a dict."""
    if not path:
        return ""
    normalized = path[2:] if path.startswith("$.") else path
    cur: Any = data
    for part in normalized.split("."):
        if isinstance(cur, dict) and part in cur:
            cur = cur[part]
        else:
            return ""
    return "" if cur is None else cur


# Some live MDMS schema definitions lock mdmsSource down to exactly
# {path, master, module, filterType} (additionalProperties: false), so mode/
# displayField/nestedField can't always be stored as real properties. When
# they're absent, fall back to a convention encoded in the existing fields:
# filterType carries the mode (DIRECT_ONE_OF | NESTED_ONE_OF, else "resolve"),
# and a nested master's array field is its name with a trailing "Schema"
# stripped (e.g. master "SystemSchema" -> data.System[]).
_FILTER_TYPE_MODE_MAP = {"DIRECT_ONE_OF": "direct", "NESTED_ONE_OF": "nested"}


def resolve_mdms_dropdown_values(
    mdms_source: Optional[MDMSDataSource], raw_records: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    """Turn raw MDMS records into deduplicated [{"display":, "value":}, ...] dropdown
    options, honoring mdmsSource.mode ('resolve' default | 'direct' | 'nested')."""
    if not raw_records:
        return []

    mode = (mdms_source.mode if mdms_source else None) or _FILTER_TYPE_MODE_MAP.get(
        mdms_source.filterType if mdms_source else None, "resolve"
    )
    display_field = (mdms_source.displayField if mdms_source else None) or "name"
    path = mdms_source.path if mdms_source else None

    records = raw_records
    if mode == "nested":
        master = mdms_source.master if mdms_source else None
        nested_field = (mdms_source.nestedField if mdms_source else None) or (
            master[: -len("Schema")] if master and master.endswith("Schema") else master
        )
        flattened: List[Dict[str, Any]] = []
        for record in raw_records:
            items = record.get(nested_field) if nested_field else None
            if isinstance(items, list):
                flattened.extend(item for item in items if isinstance(item, dict))
        records = flattened
        mode = "resolve"  # the nested array's items are plain {code, name, ...} records

    options: List[Dict[str, Any]] = []
    seen = set()
    for record in records:
        if mode == "direct":
            value = get_nested_value(record, path or "code")
            display = value
        else:
            display = record.get(display_field)
            value = get_nested_value(record, path or "code")

        if display in (None, "") or value in (None, ""):
            continue
        key = (display, value)
        if key in seen:
            continue
        seen.add(key)
        options.append({"display": display, "value": value})

    return options


class MDMSClient:
    def __init__(self, mdms_url: str):
        self.mdms_url = mdms_url

    @staticmethod
    def _is_active_mdms_entry(mdms: MDMS) -> bool:
        if mdms.data is None:
            return True
        data = mdms.data.model_dump()
        if "active" in data:
            return data["active"] is True
        return True

    def _search_all(self, request_info: RequestInfo, criteria: Dict[str, Any], strict: bool = False,
                    timeout: Optional[int] = None) -> Tuple[Dict[str, Any], List[Dict[str, Any]]]:
        """MDMS v2 `_search` read page by page until a page comes back empty.

        Returns (body of the first response, every record of every page in MDMS order, i.e. newest first).
        Pages are followed until an empty one, not until a short one, so a server that caps the page size
        below MDMS_PAGE_SIZE still yields everything. A record id seen twice (a row that moved across a
        page boundary) is kept once. With strict=False a non-200 answer is returned as it came, as before;
        with strict=True it raises.
        """
        url = f"{self.mdms_url}/egov-mdms-service/v2/_search"
        first: Optional[Dict[str, Any]] = None
        records: List[Dict[str, Any]] = []
        seen_ids = set()
        offset = 0
        for _ in range(MDMS_MAX_PAGES):
            kwargs: Dict[str, Any] = {
                "headers": {"Accept": "application/json, text/plain, */*"},
                "json": {"RequestInfo": {"authToken": request_info.auth_token},
                         "MdmsCriteria": {**criteria, "limit": MDMS_PAGE_SIZE, "offset": offset}},
            }
            if timeout is not None:
                kwargs["timeout"] = timeout
            response = requests.post(url, **kwargs)
            if strict:
                response.raise_for_status()
            body = response.json()
            if first is None:
                first = body
            if response.status_code != 200:
                break
            page = body.get("mdms") or []
            if not page:
                break
            fresh = 0
            for record in page:
                record_id = record.get("id")
                if record_id is not None:
                    if record_id in seen_ids:
                        continue
                    seen_ids.add(record_id)
                records.append(record)
                fresh += 1
            if fresh == 0:
                break
            offset += len(page)
        else:
            logger.warning("MDMS %s: stopped after %d pages (%d records)", criteria.get("schemaCode"), MDMS_MAX_PAGES, len(records))
        if offset > MDMS_PAGE_SIZE:
            logger.info("MDMS %s: %d records read over several pages", criteria.get("schemaCode"), len(records))
        return first if first is not None else {}, records

    def fetch_schema(self, request_info: RequestInfo, schema_code: str) -> 'IngestionSchemaResponse':
        body, records = self._search_all(request_info, {"tenantId": LIVELIHOOD_TENANT_ID, "schemaCode": schema_code})
        if records:
            body = {**body, "mdms": records}
        return IngestionSchemaResponse.model_validate(body)

    # Optionally, keep convenience methods for clarity
    def fetch_vendor_schema(self, request_info: RequestInfo) -> 'IngestionSchemaResponse':
        return self.fetch_schema(request_info, "data-ingestion.VendorIngestionSchema")

    def fetch_facility_schema(self, request_info: RequestInfo) -> 'IngestionSchemaResponse':
        return self.fetch_schema(request_info, "data-ingestion.FacilityIngestionSchema")

    def fetch_boundary_schema(self, request_info: RequestInfo) -> 'IngestionSchemaResponse':
        return self.fetch_schema(request_info, "data-ingestion.BoundaryIngestionSchema")

    def fetch_facility_selection_schema(self, request_info: RequestInfo) -> 'IngestionSchemaResponse':
        return self.fetch_schema(request_info, "data-ingestion.FacilitySelectionSchema")

    def fetch_installation_solutions(self, request_info: RequestInfo) -> List[Dict[str, Any]]:
        """Fetch every active Installation.Solution row as a plain dict
        ({code, name, sectorName, sunshineHrsMin, sunshineHrsMax}). An inactive Solution can carry
        the same name as an active one, and the sheet's names are mapped back to codes, so it must
        not get in here."""
        records = self.fetch_mdms_records(request_info, "Installation.Solution")
        return [record["data"] for record in records if record.get("data")]

    def fetch_mdms_records(self, request_info: RequestInfo, schema_code: str,
                           unique_identifiers: Optional[List[str]] = None) -> List[Dict[str, Any]]:
        """Raw MDMS v2 records as plain dicts, optionally narrowed to specific identifiers.

        Deliberately not routed through IngestionSchemaResponse: the BOM form masters are
        arbitrarily nested `pages[].properties[]` documents rather than the flat column
        definitions that model describes, and validating them against it would drop the very
        fields we need. Raises on a non-200 so the caller can fail the upload rather than
        silently name nothing -- see bom_form_catalog.

        `uniqueIdentifiers` matters for size, not just tidiness: the unfiltered
        livelihood.BOMFormSchema response is ~620 KB, a single solution's two forms ~48 KB.
        """
        criteria: Dict[str, Any] = {
            "tenantId": LIVELIHOOD_TENANT_ID,
            "schemaCode": schema_code,
        }
        if unique_identifiers:
            criteria["uniqueIdentifiers"] = list(unique_identifiers)

        _, records = self._search_all(request_info, criteria, strict=True, timeout=MDMS_REQUEST_TIMEOUT_SECONDS)
        # isActive lives on the v2 envelope; `data.active` is the older per-record convention and
        # both are used across these masters, so honour whichever the record carries.
        return [record for record in records
                if record.get("isActive", True)
                and (record.get("data") or {}).get("active", True)]

    def fetch_schema_column_definitions(self, request_info: RequestInfo, schema_code: str) -> IngestionSchemaResponse:
        body, records = self._search_all(request_info, {"tenantId": LIVELIHOOD_TENANT_ID, "schemaCode": schema_code})
        if records:
            body = {**body, "mdms": records}
        parsed = IngestionSchemaResponse.model_validate(body)
        if parsed.mdms:
            parsed.mdms = [mdms for mdms in parsed.mdms if self._is_active_mdms_entry(mdms)]
        return parsed

    def get_column_definitions_with_metadata(self, request_info: RequestInfo, schema_code: str) -> List[Dict[str, Any]]:
        response = self.fetch_schema_column_definitions(request_info, schema_code)

        if not response.mdms or not response.mdms[0].data:
            return []

        result = []
        columns = response.mdms[0].data.columns or []

        for col in columns:
            column_info = {
                "name": col.name,
                "type": col.type,
                "required": col.required,
                "pattern": col.pattern,
                "mdms_values": [],
                "mdms_options": [],
                "code": col.code
            }

            if col.mdmsSource:
                dependent_schema_code = f"{col.mdmsSource.module}.{col.mdmsSource.master}"
                mdms_response = self.fetch_schema_column_definitions(request_info, dependent_schema_code)
                if mdms_response.mdms:
                    column_info["mdms_values"] = [mdms.data.model_dump() for mdms in mdms_response.mdms if mdms.data]
                    column_info["mdms_options"] = resolve_mdms_dropdown_values(col.mdmsSource, column_info["mdms_values"])

            result.append(column_info)

        return result


    def get_column_definitions_and_row_constraints_with_metadata(self, request_info: RequestInfo, schema_code: str) -> Dict[str, Any]:
        response = self.fetch_schema_column_definitions(request_info, schema_code)

        if not response.mdms or not response.mdms[0].data:
            return {}

        result = {}
        columns = response.mdms[0].data.columns or []
        row_constraints = response.mdms[0].data.rowConstraints or []
        result["row_constraints"] = row_constraints
        column_list = []

        for col in columns:
            column_info = {
                "name": col.name,
                "type": col.type,
                "required": col.required,
                "pattern": col.pattern,
                "mdms_values": [],
                "mdms_options": [],
                "code": col.code
            }

            if col.mdmsSource:
                dependent_schema_code = f"{col.mdmsSource.module}.{col.mdmsSource.master}"
                mdms_response = self.fetch_schema_column_definitions(request_info, dependent_schema_code)
                if mdms_response.mdms:
                    column_info["mdms_values"] = [mdms.data.model_dump() for mdms in mdms_response.mdms if mdms.data]
                    column_info["mdms_options"] = resolve_mdms_dropdown_values(col.mdmsSource, column_info["mdms_values"])

            column_list.append(column_info)
        result["column_list"] = column_list
        return result

    def get_tenant_mapping(self, request_info: RequestInfo, tenant_ids: List[str]) -> Dict:
        all_tenant_data = {}

        for tenant_id in tenant_ids:
            search_url = f"{self.mdms_url}/egov-mdms-service/v1/_search"
            search_payload = {
                "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
                "MdmsCriteria": {
                    "tenantId": tenant_id,
                    "moduleDetails": [
                        {
                            "moduleName": "tenant",
                            "masterDetails": [
                                {
                                    "name": "tenants"
                                }
                            ]
                        }
                    ]
                }
            }
            response = requests.post(search_url, json=search_payload)
            if response.status_code in [200, 201, 202]:
                data = response.json()
                tenants = data.get("MdmsRes", {}).get("tenant", {}).get("tenants", [])
                all_tenant_data.update(
                    {t["code"]: t for t in tenants if t.get("code") and t["code"] not in all_tenant_data})

        return all_tenant_data