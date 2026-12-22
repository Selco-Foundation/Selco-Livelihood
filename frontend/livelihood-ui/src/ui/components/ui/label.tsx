import * as React from "react"
import { Label as LabelPrimitive } from "radix-ui"

import { cn } from "@/ui/lib/utils"

function Label({
  className,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-sm font-medium select-none [&>[data-slot=required-mark]]:-ml-1.5 group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:text-ink-400 peer-disabled:cursor-not-allowed peer-disabled:text-ink-400",
        className
      )}
      {...props}
    />
  )
}

export { Label }
