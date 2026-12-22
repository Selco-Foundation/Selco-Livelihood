import * as React from "react"

import { cn } from "@/ui/lib/utils"

/**
 * Red "*" after a required field's label. It sits 2px after the text (UI/UX, 2026-12-22):
 * no space character, a 2px left margin; `Label` trims its flex gap to the same 2px.
 */
function RequiredMark({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span data-slot="required-mark" className={cn("ml-0.5 text-destructive", className)} {...props}>
      *
    </span>
  )
}

export { RequiredMark }
