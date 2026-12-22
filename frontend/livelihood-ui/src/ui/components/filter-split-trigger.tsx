import * as React from "react"
import { ChevronDown, Filter, Loader2 } from "lucide-react"

import { cn } from "@/ui/lib/utils"

interface SplitTriggerProps extends React.ComponentProps<"button"> {
  /** Icon before the label; replaced by a spinner while `loading`. */
  icon?: React.ReactNode
  /** Visible text; leave out for an icon-only trigger (then pass aria-label). */
  label?: React.ReactNode
  /** Whether the menu / panel is open; turns the chevron. */
  open?: boolean
  /** Figma "Loading" state: spinner before the label, button disabled. */
  loading?: boolean
}

/**
 * One button drawn as the style guide's "Button / Secondary Split" (Small): 32px high, 6px radius,
 * 1px Brand/Primary border, icon + label | divider | chevron. As in Figma, hover and press fill only
 * the chevron segment (Primary_400 / Primary_700); disabled is Neutral_300; loading shows a spinner.
 * It opens one menu or panel, so it works as a PopoverTrigger / DropdownMenuTrigger / SheetTrigger
 * child.
 */
function SplitTrigger({
  icon,
  label,
  open = false,
  loading = false,
  disabled,
  className,
  type = "button",
  ...props
}: SplitTriggerProps) {
  return (
    <button
      type={type}
      data-slot="split-trigger"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "group inline-flex h-8 shrink-0 cursor-pointer items-stretch overflow-hidden rounded-md border border-brand-primary bg-neutral-25 text-sm font-semibold text-brand-primary outline-none",
        "focus-visible:ring-[3px] focus-visible:ring-brand-primary/20",
        "disabled:cursor-not-allowed disabled:border-neutral-300 disabled:text-neutral-300",
        className,
      )}
      {...props}
    >
      <span className="inline-flex items-center gap-2 px-3 [&_svg]:size-4">
        {loading ? <Loader2 aria-hidden="true" className="animate-spin" /> : icon}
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

/** The Filters button on list pages: a SplitTrigger with the filter icon. */
function FilterSplitTrigger(props: Omit<SplitTriggerProps, "icon">) {
  return <SplitTrigger icon={<Filter aria-hidden="true" />} {...props} />
}

export { FilterSplitTrigger, SplitTrigger }
