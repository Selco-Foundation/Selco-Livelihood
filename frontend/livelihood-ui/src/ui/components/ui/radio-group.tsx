import * as React from "react"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"

import { cn } from "@/ui/lib/utils"

function RadioGroup({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn("grid gap-3", className)}
      {...props}
    />
  )
}

// Figma Controls / Radio: 16px circle, white fill. Unselected = 1.5px Brand/primary border;
// selected = 4px Brand/primary border, so the white centre shows as the dot. Disabled uses
// Neutral_300 #D1D1D6 for the border in both states (no opacity).
function RadioGroupItem({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "aspect-square size-4 shrink-0 cursor-pointer rounded-full border-[1.5px] border-brand-primary bg-neutral-25 transition-[border-width,border-color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-brand-primary/20 data-[state=checked]:border-4 disabled:cursor-not-allowed disabled:border-ink-300 aria-invalid:border-destructive",
        className
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator data-slot="radio-group-indicator" />
    </RadioGroupPrimitive.Item>
  )
}

export { RadioGroup, RadioGroupItem }
