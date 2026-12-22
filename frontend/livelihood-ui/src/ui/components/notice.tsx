import type { ComponentProps } from "react";
import { CircleX, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/ui/lib/utils";

/*
 * Style guide "Alert" (Style Guidelines > Navigation > Alert): radius 4, 1px border, padding 12/16,
 * gap 12, 24px icon with a 1.5 stroke, text 14/21 Regular Neutral_950. The guide draws the warning
 * one (#FFF4E0, border #FFB04A, icon #F79009). The info one uses the guide's info Toast colours
 * (#EBF4FA, icon #25648E) with the lighter info blue #3291D1 as its border, the same way the
 * warning border is a lighter shade of its icon colour. The error one uses the guide's error Toast
 * colours (#FFE8E6, icon #D92D20) with a #D92D20 border, the same red as the Input Field error state.
 */
const VARIANTS = {
  warning: { box: "border-alert-warning-border bg-alert-warning", icon: "text-warning-foreground", Icon: TriangleAlert },
  info: { box: "border-info-foreground bg-info", icon: "text-info-strong", Icon: Info },
  error: { box: "border-destructive bg-alert-error", icon: "text-destructive", Icon: CircleX },
} as const;

export type NoticeVariant = keyof typeof VARIANTS;

type NoticeProps = ComponentProps<"div"> & {
  readonly variant?: NoticeVariant;
  /** Render as <output> (implicit status role) instead of a <div>. */
  readonly asOutput?: boolean;
};

export function Notice({ variant = "warning", asOutput = false, className, children, ...props }: NoticeProps) {
  const { box, icon, Icon } = VARIANTS[variant];
  const classes = cn(
    "flex items-start gap-3 rounded-[4px] border px-4 py-3 text-sm text-ink-950",
    box,
    className,
  );
  const content = (
    <>
      <Icon className={cn("size-6 shrink-0 stroke-[1.5]", icon)} aria-hidden="true" />
      <div className="min-w-0 flex-1 self-center">{children}</div>
    </>
  );
  if (asOutput) {
    return (
      <output data-slot="notice" className={classes} {...(props as ComponentProps<"output">)}>
        {content}
      </output>
    );
  }
  return (
    <div data-slot="notice" className={classes} {...props}>
      {content}
    </div>
  );
}
