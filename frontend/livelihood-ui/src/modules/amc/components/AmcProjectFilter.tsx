import { translateOr, useBoundaryHierarchy, useTranslate } from "@/shared";
import {
  Checkbox,
  FILTER_POPOVER_OFFSET,
  FilterSplitTrigger,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  SearchInput,
} from "@/ui";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { buildGeographyOptions, pruneAmcGeography } from "../utils/filter-options";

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
  const [open, setOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<Category>("states");
  const [categorySearch, setCategorySearch] = useState("");

  const options = useMemo(
    () =>
      buildGeographyOptions(hierarchy, { states: filters.states, districts: filters.districts }, (code) =>
        translateOr(t, `BOUNDARY_${code}`, code),
      ),
    [hierarchy, filters.states, filters.districts, t],
  );

  const categories: Array<{ key: Category; label: string }> = [
    { key: "states", label: translateOr(t, "CS_STATE", "State") },
    { key: "districts", label: translateOr(t, "CS_DISTRICT", "District") },
    { key: "blocks", label: translateOr(t, "CS_BLOCK", "Block") },
  ];

  const selected = filters[activeCategory];
  const query = categorySearch.trim().toLowerCase();
  const visibleOptions = options[activeCategory]
    .filter((option) => option.name.toLowerCase().includes(query))
    .sort((a, b) => Number(selected.includes(b.code)) - Number(selected.includes(a.code)));
  const hasActiveFilters =
    filters.states.length > 0 || filters.districts.length > 0 || filters.blocks.length > 0 || searchText.trim().length > 0;

  function toggle(code: string) {
    const nextCodes = selected.includes(code) ? selected.filter((value) => value !== code) : [...selected, code];
    const next = { ...filters, [activeCategory]: nextCodes };
    // Narrowing states/districts drops districts/blocks that no longer belong to them.
    const nextOptions = buildGeographyOptions(hierarchy, { states: next.states, districts: next.districts }, (value) => value);
    onFilterChange(pruneAmcGeography(next, nextOptions));
  }

  return (
    <div className="livelihood-card flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) setCategorySearch("");
        }}
      >
        <PopoverTrigger asChild>
          <FilterSplitTrigger label={translateOr(t, "ES_AMC_FILTERS", "Filters")} open={open} />
        </PopoverTrigger>
        <PopoverContent align="start" sideOffset={FILTER_POPOVER_OFFSET} className="w-auto rounded-lg p-0">
          <div className="flex">
            <div className="livelihood-filter-tabs w-40">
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
                  {visibleOptions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {translateOr(t, "ES_COMMON_NO_OPTIONS", "No options found")}
                    </p>
                  ) : (
                    visibleOptions.map((option) => (
                      <label key={option.code} className="flex cursor-pointer items-center gap-2 text-sm">
                        <Checkbox checked={selected.includes(option.code)} onCheckedChange={() => toggle(option.code)} />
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
        <button
          type="button"
          disabled={!hasActiveFilters}
          onClick={() => {
            onFilterChange(EMPTY_AMC_PROJECT_FILTERS);
            onSearchTextChange("");
          }}
          className="livelihood-link-button"
        >
          {translateOr(t, "ES_IM_CLEAR_ALL_FILTERS", "clear all filters")}
        </button>
      </div>
    </div>
  );
}
