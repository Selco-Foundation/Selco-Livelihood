import * as React from "react"
import { Switch as SwitchPrimitive } from "radix-ui"

import { cn } from "@/ui/lib/utils"

// Style guide "Switch" (Style Guidelines > Controls): one size, 29x16 track (Neutral_300 off,
// Brand/Primary on), 12px white thumb 2px from the edge, faded when disabled. `size` is kept so
// existing callers compile; both values render the guide size.
function Switch({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: "sm" | "default"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer group/switch inline-flex h-4 w-[29px] shrink-0 items-center rounded-full p-0.5 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-brand-primary/20 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-brand-primary data-[state=unchecked]:bg-neutral-300",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none block size-3 rounded-full bg-neutral-25 ring-0 transition-transform data-[state=checked]:translate-x-[13px] data-[state=unchecked]:translate-x-0"
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
