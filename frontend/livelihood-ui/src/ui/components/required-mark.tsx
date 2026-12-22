import * as React from "react"

import { cn } from "@/ui/lib/utils"

/**
 * Red "*" after a required field's label. It sits right after the text ("Name*"), as in the
 * style guide: no leading space, and `Label` cancels its flex gap before it.
 */
function RequiredMark({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span data-slot="required-mark" className={cn("text-destructive", className)} {...props}>
      *
    </span>
  )
}

export { RequiredMark }
