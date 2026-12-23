import { translateOr, useTranslate, type BoundaryHierarchy } from "@/shared";
import { Button, CategoryFilterPopover } from "@/ui";

import { boundaryDisplayName, cascadeByParent } from "../../utils/boundary";
import type { BoundarySearchFilters } from "../../types/boundary";

type FilterCategory = "state" | "district" | "block";

interface BoundaryFilterPanelProps {
  boundaryData: BoundaryHierarchy | undefined;
  filters: BoundarySearchFilters;
  onFilterChange: (filters: BoundarySearchFilters) => void;
  onAddBoundary: () => void;
  onBulkAdd: () => void;
}

export function BoundaryFilterPanel({
  boundaryData,
  filters,
  onFilterChange,
  onAddBoundary,
  onBulkAdd,
}: BoundaryFilterPanelProps) {
  const { t } = useTranslate();

  const districtsForSelectedStates = cascadeByParent(boundaryData?.districts ?? [], filters.state);
  const blocksForSelectedDistricts = cascadeByParent(boundaryData?.blocks ?? [], filters.district);

  const categories: Array<{ key: FilterCategory; label: string; options: { code: string }[] }> = [
    { key: "state", label: translateOr(t, "CS_STATE", "State"), options: boundaryData?.states ?? [] },
    { key: "district", label: translateOr(t, "CS_DISTRICT", "District"), options: districtsForSelectedStates },
    { key: "block", label: translateOr(t, "CS_BLOCK", "Block"), options: blocksForSelectedDistricts },
  ];

  function toggleOption(category: FilterCategory, code: string) {
    const current = filters[category];
    const nextCurrent = current.includes(code)
      ? current.filter((value) => value !== code)
      : [...current, code];

    const next: BoundarySearchFilters = { ...filters, [category]: nextCurrent };

    // Selecting/removing a parent boundary prunes any now-invalid children
    // so the filter state never holds a district/block whose parent is no longer selected.
    if (category === "state") {
      const validDistricts = cascadeByParent(boundaryData?.districts ?? [], nextCurrent).map((d) => d.code);
      next.district = filters.district.filter((code) => validDistricts.includes(code));
      const validBlocks = cascadeByParent(boundaryData?.blocks ?? [], next.district).map((b) => b.code);
      next.block = filters.block.filter((code) => validBlocks.includes(code));
    } else if (category === "district") {
      const validBlocks = cascadeByParent(boundaryData?.blocks ?? [], nextCurrent).map((b) => b.code);
      next.block = filters.block.filter((code) => validBlocks.includes(code));
    }

    onFilterChange(next);
  }

  const hasActiveFilters =
    filters.state.length > 0 || filters.district.length > 0 || filters.block.length > 0;

  function clearAll() {
    onFilterChange({ state: [], district: [], block: [] });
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
        />
      </div>

      <div className="flex items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={onAddBoundary}>
          {translateOr(t, "FA_ADD_BOUNDARY", "Add Boundary")}
        </Button>
        <Button type="button" size="sm" onClick={onBulkAdd}>
          {translateOr(t, "BULK_ADD", "Bulk Add")}
        </Button>
      </div>
    </div>
  );
}
