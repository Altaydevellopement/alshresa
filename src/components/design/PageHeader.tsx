import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  /** Petit libellé au-dessus du titre (ex. « Réserver ») */
  eyebrow?: string;
  actions?: ReactNode;
  className?: string;
}

/** En-tête standard des pages : titre, description et actions. */
export const PageHeader = ({ title, description, icon: Icon, eyebrow, actions, className }: PageHeaderProps) => (
  <header className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
    <div className="flex items-start gap-3 min-w-0">
      {Icon && (
        <span className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary-ink" aria-hidden="true">
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </span>
      )}
      <div className="min-w-0 space-y-1">
        {eyebrow && <p className="text-xs font-semibold text-primary-ink">{eyebrow}</p>}
        <h1 className="text-xl md:text-2xl font-bold leading-tight">{title}</h1>
        {description && <div className="text-[13px] md:text-sm text-foreground-secondary max-w-2xl">{description}</div>}
      </div>
    </div>
    {actions && <div className="flex flex-wrap gap-2 shrink-0">{actions}</div>}
  </header>
);
