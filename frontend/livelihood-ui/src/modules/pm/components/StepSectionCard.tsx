import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface StepSectionCardProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  children: ReactNode;
}

export function StepSectionCard({ icon: Icon, title, description, children }: Readonly<StepSectionCardProps>) {
  return (
    <section className="livelihood-card p-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="livelihood-icon-circle">
          <Icon />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-foreground">{title}</h2>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}
