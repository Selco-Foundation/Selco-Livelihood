import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { Card } from "./ui/card";

/**
 * Icon circle colours from the Figma Overview tiles (Livelihood Handoff > End User > Overview):
 * 48px circle, no border, 1.5px icon stroke. blue = Total Tickets (#EBF4FA / #3291D1),
 * yellow = Nearing SLA (#FFFBD7 / #F79009), green = Resolved (#E1FFEA / #1A6B2F).
 */
const TONE_CLASSES = {
  blue: "bg-info text-info-foreground",
  yellow: "bg-warning text-warning-foreground",
  green: "bg-success text-success-foreground",
} as const;

export type StatTileTone = keyof typeof TONE_CLASSES;

export interface StatTileProps {
  icon: ReactNode;
  /** Icon circle colour; defaults to green. */
  tone?: StatTileTone;
  iconClassName?: string;
  label: string;
  value: string | number;
  link?: string;
}

export function StatTile({ icon, tone = "green", iconClassName, label, value, link }: StatTileProps) {
  const card = (
    <Card className="livelihood-card h-full min-w-0 flex-1 flex-col items-center gap-2 border-border px-3 py-4 text-center shadow-default lg:w-84 lg:flex-none lg:flex-row lg:items-center lg:gap-3 lg:px-4 lg:py-5 lg:text-left">
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full lg:size-12 [&>svg]:stroke-[1.5]",
          TONE_CLASSES[tone],
          iconClassName,
        )}
      >
        {icon}
      </div>
      <div>
        <p className="text-xs leading-4 font-normal text-ink-600 lg:text-base lg:leading-6">
          {label}
        </p>
        <p className="text-xl leading-7 font-normal text-ink-950 lg:text-2xl lg:leading-9">
          {value}
        </p>
      </div>
    </Card>
  );

  if (!link) {
    return card;
  }

  return (
    <Link
      to={link}
      className="block min-w-0 flex-1 transition-opacity hover:opacity-90 lg:w-84 lg:flex-none"
    >
      {card}
    </Link>
  );
}
