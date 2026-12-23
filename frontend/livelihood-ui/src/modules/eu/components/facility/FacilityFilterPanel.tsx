import { translateOr, useTranslate, type BoundaryHierarchy } from "@/shared";
import { Button, CategoryFilterPopover } from "@/ui";

import { cascadeByParent, boundaryDisplayName } from "../../utils/boundary";
import type { FacilitySearchFilters } from "../../types/facility";

type FilterCategory = "state" | "district" | "block" | "facility";

interface FacilityFilterPanelProps {
  boundaryData: BoundaryHierarchy | undefined;
  /** The boundary tree is still loading: say so instead of "No options found". */
  isBoundaryLoading?: boolean;
  /** The boundary tree failed to load. Ignored while an earlier tree is still cached. */
  isBoundaryError?: boolean;
  filters: FacilitySearchFilters;
  onFilterChange: (filters: FacilitySearchFilters) => void;
  onAddFacility: () => void;
  onBulkAdd: () => void;
}

export function FacilityFilterPanel({
  boundaryData,
  isBoundaryLoading = false,
  isBoundaryError = false,
  filters,
  onFilterChange,
  onAddFacility,
  onBulkAdd,
}: FacilityFilterPanelProps) {
  const { t } = useTranslate();

  const districtsForSelectedStates = cascadeByParent(boundaryData?.districts ?? [], filters.state);
  const blocksForSelectedDistricts = cascadeByParent(boundaryData?.blocks ?? [], filters.district);
  const facilitiesForSelectedBlocks = cascadeByParent(boundaryData?.facilities ?? [], filters.block);

  const categories: Array<{ key: FilterCategory; label: string; options: { code: string }[] }> = [
    { key: "state", label: translateOr(t, "CS_STATE", "State"), options: boundaryData?.states ?? [] },
    { key: "district", label: translateOr(t, "CS_DISTRICT", "District"), options: districtsForSelectedStates },
    { key: "block", label: translateOr(t, "CS_BLOCK", "Block"), options: blocksForSelectedDistricts },
    { key: "facility", label: translateOr(t, "CS_END_USER_SITE", "End User Site"), options: facilitiesForSelectedBlocks },
  ];

  function toggleOption(category: FilterCategory, code: string) {
    const current = filters[category];
    const nextCurrent = current.includes(code)
      ? current.filter((value) => value !== code)
      : [...current, code];

    const next: FacilitySearchFilters = { ...filters, [category]: nextCurrent };

    // Selecting/removing a parent boundary prunes any now-invalid children
    // so the filter state never holds a district/block/facility whose parent is no longer selected.
    if (category === "state") {
      const validDistricts = cascadeByParent(boundaryData?.districts ?? [], nextCurrent).map((d) => d.code);
      next.district = filters.district.filter((code) => validDistricts.includes(code));
      const validBlocks = cascadeByParent(boundaryData?.blocks ?? [], next.district).map((b) => b.code);
      next.block = filters.block.filter((code) => validBlocks.includes(code));
      const validFacilities = cascadeByParent(boundaryData?.facilities ?? [], next.block).map((f) => f.code);
      next.facility = filters.facility.filter((code) => validFacilities.includes(code));
    } else if (category === "district") {
      const validBlocks = cascadeByParent(boundaryData?.blocks ?? [], nextCurrent).map((b) => b.code);
      next.block = filters.block.filter((code) => validBlocks.includes(code));
      const validFacilities = cascadeByParent(boundaryData?.facilities ?? [], next.block).map((f) => f.code);
      next.facility = filters.facility.filter((code) => validFacilities.includes(code));
    } else if (category === "block") {
      const validFacilities = cascadeByParent(boundaryData?.facilities ?? [], nextCurrent).map((f) => f.code);
      next.facility = filters.facility.filter((code) => validFacilities.includes(code));
    }

    onFilterChange(next);
  }

  // Shown instead of the option list: still loading, or failed with nothing cached.
  let optionsMessage: { text: string; isError: boolean } | undefined;
  if (isBoundaryLoading) {
    optionsMessage = { text: translateOr(t, "CORE_COMMON_LOADING", "Loading..."), isError: false };
  } else if (isBoundaryError && !boundaryData) {
    optionsMessage = {
      text: translateOr(t, "CS_BOUNDARY_FILTER_FETCH_FAILED", "Could not load the filter options. Please refresh the page."),
      isError: true,
    };
  }

  const hasActiveFilters =
    filters.state.length > 0 ||
    filters.district.length > 0 ||
    filters.block.length > 0 ||
    filters.facility.length > 0;

  function clearAll() {
    onFilterChange({ state: [], district: [], block: [], facility: [] });
  }

  return (
    // Filter bar card as on the other list pages (Figma "Open filters": white card, 16px padding).
    <div className="livelihood-card flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <CategoryFilterPopover
          categories={categories.map((category) => ({
            key: category.key,
            label: category.label,
            options: category.options.map((option) => ({ code: option.code, name: boundaryDisplayName(option.code, t) })),
          }))}
          selected={{ ...filters }}
          onToggle={(category, code) => toggleOption(category as FilterCategory, code)}
          onClearAll={clearAll}
          optionsMessage={optionsMessage}
        />
      </div>

      <div className="flex items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={onAddFacility}>
          {translateOr(t, "ADD_END_USER_SITE", "Add End User Site")}
        </Button>
        <Button type="button" size="sm" onClick={onBulkAdd}>
          {translateOr(t, "BULK_ADD", "Bulk Add")}
        </Button>
      </div>
    </div>
  );
}

