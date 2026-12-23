import { translateOr, useTranslate, type BoundaryHierarchy } from "@/shared";
import { Button, Checkbox, FILTER_POPOVER_OFFSET, Popover, PopoverContent, PopoverTrigger, ScrollArea, SearchInput, FilterSplitTrigger, cn } from "@/ui";

import { useState } from "react";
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
  const [open, setOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<FilterCategory>("state");
  const [categorySearch, setCategorySearch] = useState("");

  const districtsForSelectedStates = cascadeByParent(boundaryData?.districts ?? [], filters.state);
  const blocksForSelectedDistricts = cascadeByParent(boundaryData?.blocks ?? [], filters.district);
  const facilitiesForSelectedBlocks = cascadeByParent(boundaryData?.facilities ?? [], filters.block);

  const categories: Array<{ key: FilterCategory; label: string; options: { code: string }[] }> = [
    { key: "state", label: translateOr(t, "CS_STATE", "State"), options: boundaryData?.states ?? [] },
    { key: "district", label: translateOr(t, "CS_DISTRICT", "District"), options: districtsForSelectedStates },
    { key: "block", label: translateOr(t, "CS_BLOCK", "Block"), options: blocksForSelectedDistricts },
    { key: "facility", label: translateOr(t, "CS_END_USER_SITE", "End User Site"), options: facilitiesForSelectedBlocks },
  ];

  const activeOptions = categories.find((category) => category.key === activeCategory)?.options ?? [];
  const searchLower = categorySearch.trim().toLowerCase();
  const visibleOptions = activeOptions
    .map((option) => ({ code: option.code, name: boundaryDisplayName(option.code, t) }))
    .filter((option) => (searchLower ? option.name.toLowerCase().includes(searchLower) : true))
    .sort((a, b) => {
      const aSelected = filters[activeCategory].includes(a.code);
      const bSelected = filters[activeCategory].includes(b.code);
      if (aSelected !== bSelected) return aSelected ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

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

  // Shown instead of the option list: still loading, failed with nothing cached, or no matches.
  let optionsMessage: { text: string; isError: boolean } | undefined;
  if (isBoundaryLoading) {
    optionsMessage = { text: translateOr(t, "CORE_COMMON_LOADING", "Loading..."), isError: false };
  } else if (isBoundaryError && !boundaryData) {
    optionsMessage = {
      text: translateOr(t, "CS_BOUNDARY_FILTER_FETCH_FAILED", "Could not load the filter options. Please refresh the page."),
      isError: true,
    };
  } else if (visibleOptions.length === 0) {
    optionsMessage = { text: translateOr(t, "ES_COMMON_NO_OPTIONS", "No options found"), isError: false };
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
        <Popover
          open={open}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            if (nextOpen) setCategorySearch("");
          }}
        >
          <PopoverTrigger asChild>
            <FilterSplitTrigger label={translateOr(t, "CORE_COMMON_FILTER", "Filter")} open={open} />
          </PopoverTrigger>
          <PopoverContent align="start" sideOffset={FILTER_POPOVER_OFFSET} className="w-auto rounded-lg p-0">
            <div className="flex">
              <div className="livelihood-filter-tabs w-36">
                {categories.map((category) => (
                  <button
                    key={category.key}
                    type="button"
                    onClick={() => {
                      setActiveCategory(category.key);
                      setCategorySearch("");
                    }}
                    className="livelihood-filter-tab"
                    data-active={activeCategory === category.key}
                  >
                    {category.label}
                  </button>
                ))}
              </div>
              <div className="w-64 shrink-0 space-y-4 p-4">
                <SearchInput
                  value={categorySearch}
                  onChange={(event) => setCategorySearch(event.target.value)}
                  placeholder={translateOr(t, "ES_COMMON_SEARCH", "Search")}
                />
                <ScrollArea className="h-56 pr-3">
                  <div className="space-y-3">
                    {optionsMessage ? (
                      <p className={cn("text-sm", optionsMessage.isError ? "text-destructive" : "text-muted-foreground")}>
                        {optionsMessage.text}
                      </p>
                    ) : (
                      visibleOptions.map((option) => (
                        <label
                          key={option.code}
                          className="flex cursor-pointer items-center gap-2 text-sm"
                        >
                          <Checkbox
                            checked={filters[activeCategory].includes(option.code)}
                            onCheckedChange={() => toggleOption(activeCategory, option.code)}
                          />
                          {option.name}
                        </label>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </div>
            </div>
          </PopoverContent>
        </Popover>

        <button
          type="button"
          disabled={!hasActiveFilters}
          onClick={clearAll}
          className="livelihood-link-button"
        >
          {translateOr(t, "ES_IM_CLEAR_ALL_FILTERS", "clear all filters")}
        </button>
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

