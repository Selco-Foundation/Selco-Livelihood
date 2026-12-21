import * as React from "react"
import { ChevronDown, Filter } from "lucide-react"

import { cn } from "@/ui/lib/utils"

interface FilterSplitTriggerProps extends React.ComponentProps<"button"> {
  /** Visible text; leave out for the icon-only mobile trigger (then pass aria-label). */
  label?: React.ReactNode
  /** Whether the filter panel is open; turns the chevron. */
  open?: boolean
}

/**
 * The Filters button, drawn as the style guide's "Button / Secondary Split" (Small): 32px high,
 * 6px radius, 1px Brand/Primary border, label | divider | chevron. As in Figma, hover and press
 * fill only the chevron segment (Primary_400 / Primary_700). It is one button that opens the
 * filter panel, so it works as a PopoverTrigger / SheetTrigger child.
 */
function FilterSplitTrigger({ label, open = false, className, type = "button", ...props }: FilterSplitTriggerProps) {
  return (
    <button
      type={type}
      data-slot="filter-split-trigger"
      className={cn(
        "group inline-flex h-8 shrink-0 cursor-pointer items-stretch overflow-hidden rounded-md border border-brand-primary bg-neutral-25 text-sm font-semibold text-brand-primary outline-none",
        "focus-visible:ring-[3px] focus-visible:ring-brand-primary/20",
        "disabled:cursor-not-allowed disabled:border-neutral-300 disabled:text-neutral-300",
        className,
      )}
      {...props}
    >
      <span className="inline-flex items-center gap-2 px-3">
        <Filter aria-hidden="true" className="size-4" />
        {label}
      </span>
      <span
        aria-hidden="true"
        className="inline-flex items-center border-l border-neutral-400 px-2 transition-colors group-hover:border-primary-700 group-hover:bg-primary-400 group-hover:text-neutral-25 group-active:border-primary-800 group-active:bg-primary-700 group-disabled:border-neutral-300 group-disabled:bg-transparent group-disabled:text-neutral-300"
      >
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </span>
    </button>
  )
}

export { FilterSplitTrigger }
