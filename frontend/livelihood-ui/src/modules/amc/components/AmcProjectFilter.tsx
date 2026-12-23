import { translateOr, useBoundaryHierarchy, useTranslate } from "@/shared";
import { CategoryFilterPopover, Input, type FilterCategoryDef } from "@/ui";
import { Search } from "lucide-react";
import { buildGeographyOptions, pruneAmcGeographySelection } from "../utils/filter-options";

export interface AmcProjectFilterState {
  states: string[];
  districts: string[];
  blocks: string[];
}

export const EMPTY_AMC_PROJECT_FILTERS: AmcProjectFilterState = { states: [], districts: [], blocks: [] };

type Category = keyof AmcProjectFilterState;

interface AmcProjectFilterProps {
  filters: AmcProjectFilterState;
  onFilterChange: (filters: AmcProjectFilterState) => void;
  searchText: string;
  onSearchTextChange: (searchText: string) => void;
}

/** AMC Projects filter bar: State / District / Block (boundary codes) and a project name search. */
export function AmcProjectFilter({ filters, onFilterChange, searchText, onSearchTextChange }: Readonly<AmcProjectFilterProps>) {
  const { t } = useTranslate();
  const { data: hierarchy } = useBoundaryHierarchy();
  const options = buildGeographyOptions(hierarchy, { states: filters.states, districts: filters.districts }, (code) =>
    translateOr(t, `BOUNDARY_${code}`, code),
  );

  const categories: FilterCategoryDef[] = [
    { key: "states", label: translateOr(t, "CS_STATE", "State"), options: options.states },
    { key: "districts", label: translateOr(t, "CS_DISTRICT", "District"), options: options.districts },
    { key: "blocks", label: translateOr(t, "CS_BLOCK", "Block"), options: options.blocks },
  ];

  const hasActiveFilters =
    filters.states.length > 0 || filters.districts.length > 0 || filters.blocks.length > 0 || searchText.trim().length > 0;

  function toggle(categoryKey: string, code: string) {
    const key = categoryKey as Category;
    const current = filters[key];
    const nextCodes = current.includes(code) ? current.filter((value) => value !== code) : [...current, code];
    // Narrowing states/districts drops districts/blocks that no longer belong to them.
    onFilterChange(pruneAmcGeographySelection(hierarchy, { ...filters, [key]: nextCodes }));
  }

  function clearAll() {
    onFilterChange(EMPTY_AMC_PROJECT_FILTERS);
    onSearchTextChange("");
  }

  return (
    <div className="livelihood-card flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
      <CategoryFilterPopover
        categories={categories}
        selected={{ ...filters }}
        onToggle={toggle}
        onClearAll={clearAll}
        label={translateOr(t, "ES_AMC_FILTERS", "Filters")}
        hideClearAll
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchText}
            onChange={(event) => onSearchTextChange(event.target.value)}
            placeholder={translateOr(t, "ES_AMC_SEARCH_PROJECT", "Search project name")}
            aria-label={translateOr(t, "ES_AMC_SEARCH_PROJECT", "Search project name")}
            className="h-8 pl-9"
          />
        </div>
        <button type="button" disabled={!hasActiveFilters} onClick={clearAll} className="livelihood-link-button">
          {translateOr(t, "ES_IM_CLEAR_ALL_FILTERS", "clear all filters")}
        </button>
      </div>
    </div>
  );
}
