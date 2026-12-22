import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface FormSectionCardProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  divider?: boolean;
  children: ReactNode;
}

export function FormSectionCard({
  icon: Icon,
  title,
  description,
  divider,
  children,
}: FormSectionCardProps) {
  const alignmentClass = description ? "items-start" : "items-center";

  return (
    <section className="livelihood-card p-6">
      <div className={divider ? `flex ${alignmentClass} gap-3` : `mb-6 flex ${alignmentClass} gap-3`}>
        <div className="livelihood-icon-circle">
          <Icon />
        </div>
        <div>
          <h2 className="livelihood-section-title">{title}</h2>
          {description ? (
            <p className="livelihood-section-description">{description}</p>
          ) : null}
        </div>
      </div>
      {divider ? <hr className="my-4 border-t border-border" /> : null}
      {children}
    </section>
  );
}
