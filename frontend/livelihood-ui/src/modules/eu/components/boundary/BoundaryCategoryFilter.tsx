import { useTranslate } from "@/shared";
import { CategoryFilterPopover } from "@/ui";
import { boundaryDisplayName } from "../../utils/boundary";

interface BoundaryCategoryFilterProps<K extends string> {
  /** Categories with boundary codes as options; their names come from the BOUNDARY_ localisation. */
  categories: Array<{ key: K; label: string; options: { code: string }[] }>;
  filters: Record<K, string[]>;
  onToggle: (category: K, code: string) => void;
  onClearAll: () => void;
  optionsMessage?: { text: string; isError: boolean };
}

/** The shared filter popover for boundary-code categories (End User Sites, Boundaries). */
export function BoundaryCategoryFilter<K extends string>({
  categories,
  filters,
  onToggle,
  onClearAll,
  optionsMessage,
}: Readonly<BoundaryCategoryFilterProps<K>>) {
  const { t } = useTranslate();
  return (
    <CategoryFilterPopover
      categories={categories.map((category) => ({
        key: category.key,
        label: category.label,
        options: category.options.map((option) => ({ code: option.code, name: boundaryDisplayName(option.code, t) })),
      }))}
      selected={{ ...filters }}
      onToggle={(category, code) => onToggle(category as K, code)}
      onClearAll={onClearAll}
      optionsMessage={optionsMessage}
    />
  );
}
