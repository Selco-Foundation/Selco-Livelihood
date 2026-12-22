import * as React from "react"
import { Search } from "lucide-react"

import { cn } from "@/ui/lib/utils"

import { Input } from "./ui/input"

interface SearchInputProps extends React.ComponentProps<typeof Input> {
  /** Classes for the wrapper (e.g. margins); `className` goes to the input. */
  containerClassName?: string
}

/**
 * Style guide "Search bar" (Style Guidelines > Inputs): 32px high, 4px radius, padding 6px 12px,
 * a 16px magnifier on the left with a 4px gap before the text. States come from `.livelihood-field`.
 */
function SearchInput({ className, containerClassName, ...props }: SearchInputProps) {
  return (
    <div data-slot="search-input" className={cn("relative", containerClassName)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 stroke-[1.5] text-muted-foreground"
      />
      <Input className={cn("h-8 py-1.5 pr-3 pl-8", className)} {...props} />
    </div>
  )
}

export { SearchInput }
