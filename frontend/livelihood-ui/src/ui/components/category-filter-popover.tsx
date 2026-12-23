import { translateOr, useTranslate } from "@/shared";
import { useState } from "react";
import { FilterSplitTrigger } from "./filter-split-trigger";
import { SearchInput } from "./search-input";
import { Checkbox } from "./ui/checkbox";
import { FILTER_POPOVER_OFFSET, Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { ScrollArea } from "./ui/scroll-area";

export interface FilterOption {
  code: string;
  name: string;
}

export interface FilterCategoryDef {
  key: string;
  label: string;
  options: FilterOption[];
}

interface CategoryFilterPopoverProps {
  categories: FilterCategoryDef[];
  selected: Record<string, string[]>;
  onToggle: (categoryKey: string, code: string) => void;
  onClearAll: () => void;
  /** Trigger text; defaults to "Filter". */
  label?: string;
  /** Leave out the "clear all filters" link when the page shows its own next to a search box. */
  hideClearAll?: boolean;
  /** Shown instead of the option list, e.g. while the options are loading or failed to load. */
  optionsMessage?: { text: string; isError: boolean };
}

/**
 * A multi-category, checkbox-list filter popover — the pattern already used
 * by `FacilityFilterPanel`/`BoundaryFilterPanel`, factored out once it needed
 * a third and fourth home (Activity/Asset tabs) rather than being copied
 * again with only the category list changing.
 */
export function CategoryFilterPopover({
  categories,
  selected,
  onToggle,
  onClearAll,
  label,
  hideClearAll = false,
  optionsMessage,
}: CategoryFilterPopoverProps) {
  const { t } = useTranslate();
  const [open, setOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState(categories[0]?.key ?? "");
  const [categorySearch, setCategorySearch] = useState("");

  const activeOptions = categories.find((category) => category.key === activeCategory)?.options ?? [];
  const searchLower = categorySearch.trim().toLowerCase();
  const visibleOptions = activeOptions
    .filter((option) => (searchLower ? option.name.toLowerCase().includes(searchLower) : true))
    .slice()
    .sort((a, b) => {
      const aSelected = (selected[activeCategory] ?? []).includes(a.code);
      const bSelected = (selected[activeCategory] ?? []).includes(b.code);
      if (aSelected !== bSelected) return aSelected ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  const hasActiveFilters = Object.values(selected).some((codes) => codes.length > 0);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (nextOpen) setCategorySearch("");
        }}
      >
        <PopoverTrigger asChild>
          <FilterSplitTrigger label={label ?? translateOr(t, "CORE_COMMON_FILTER", "Filter")} open={open} />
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
                    <p className={optionsMessage.isError ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
                      {optionsMessage.text}
                    </p>
                  ) : visibleOptions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {translateOr(t, "ES_COMMON_NO_OPTIONS", "No options found")}
                    </p>
                  ) : (
                    visibleOptions.map((option) => (
                      <label
                        key={option.code}
                        className="flex cursor-pointer items-center gap-2 text-sm"
                      >
                        <Checkbox
                          checked={(selected[activeCategory] ?? []).includes(option.code)}
                          onCheckedChange={() => onToggle(activeCategory, option.code)}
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

      {hideClearAll ? null : (
        <button
          type="button"
          disabled={!hasActiveFilters}
          onClick={onClearAll}
          className="livelihood-link-button"
        >
          {translateOr(t, "ES_IM_CLEAR_ALL_FILTERS", "clear all filters")}
        </button>
      )}
    </div>
  );
}
