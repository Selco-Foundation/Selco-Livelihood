import { Checkbox } from "@/ui";
import { useEffect, useRef, useState } from "react";

export const FILTER_BATCH_SIZE = 100;

/** The nearest ancestor that scrolls: the ScrollArea on desktop, the sheet body on mobile. */
const SCROLL_CONTAINER_SELECTOR = '[data-slot="scroll-area-viewport"], [data-filter-scroll]';

interface FilterOption {
  code: string;
  name: string;
}

interface BatchedFilterOptionsProps {
  /** Every matching option, sorted by name. */
  options: FilterOption[];
  selectedCodes: Set<string>;
  /** The note above the list, e.g. "Showing 100 of 1482"; none when it returns undefined. */
  getHint: (shown: number, total: number) => string | undefined;
  onToggle: (option: FilterOption) => void;
}

/**
 * Filter checkboxes drawn in batches: a national user can have thousands of end users, and drawing them
 * all at once freezes the page. Scrolling near the bottom adds the next batch.
 *
 * Give it a `key` that changes with the tab and the search text, so each starts from its first batch.
 */
export function BatchedFilterOptions({
  options,
  selectedCodes,
  getHint,
  onToggle,
}: Readonly<BatchedFilterOptionsProps>) {
  const listRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(FILTER_BATCH_SIZE);
  // Ticked options come first, as they were when the list opened. Moving a row to the top on the
  // click itself would shift the list under the user's pointer.
  const [pinnedCodes] = useState(selectedCodes);

  const ordered = pinnedCodes.size
    ? [
        ...options.filter((option) => pinnedCodes.has(option.code)),
        ...options.filter((option) => !pinnedCodes.has(option.code)),
      ]
    : options;
  const shown = ordered.slice(0, Math.max(limit, pinnedCodes.size));
  const hasMore = shown.length < ordered.length;

  useEffect(() => {
    const container = listRef.current?.closest(SCROLL_CONTAINER_SELECTOR);
    if (container) {
      container.scrollTop = 0;
    }
  }, []);

  useEffect(() => {
    const marker = loadMoreRef.current;
    if (!hasMore || !marker) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLimit(shown.length + FILTER_BATCH_SIZE);
        }
      },
      { root: marker.closest(SCROLL_CONTAINER_SELECTOR), rootMargin: "0px 0px 200px 0px" },
    );
    observer.observe(marker);
    return () => observer.disconnect();
  }, [hasMore, shown.length]);

  const hint = getHint(shown.length, ordered.length);

  return (
    <div ref={listRef} className="space-y-3">
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {shown.map((option) => (
        <label key={option.code} className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            checked={selectedCodes.has(option.code)}
            onCheckedChange={() => onToggle(option)}
          />
          {option.name}
        </label>
      ))}
      {hasMore ? <div ref={loadMoreRef} aria-hidden="true" className="h-px" /> : null}
    </div>
  );
}
