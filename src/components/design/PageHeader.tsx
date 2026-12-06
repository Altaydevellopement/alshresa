import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { IllustratedIconName } from "@/assets/icons";
import { IllustratedIcon } from "@/components/ui/IllustratedIcon";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /** Pictogramme illustré de la rubrique (à privilégier) */
  picto?: IllustratedIconName;
  /** Ancienne icône Lucide (compatibilité) */
  icon?: LucideIcon;
  /** Petit libellé au-dessus du titre (ex. « Réserver ») */
  eyebrow?: string;
  actions?: ReactNode;
  className?: string;
}

/**
 * En-tête standard des pages : pictogramme de la rubrique, titre, description et actions.
 * Taille du titre pilotée par la densité : 26 px (familles), 22 px (administration).
 */
export const PageHeader = ({ title, description, picto, icon: Icon, eyebrow, actions, className }: PageHeaderProps) => (
  <header className={cn("flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between", className)}>
    <div className="flex min-w-0 items-center gap-3">
      {picto ? (
        <IllustratedIcon name={picto} size={44} className="hidden sm:inline-flex" />
      ) : (
        Icon && (
          <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary-ink sm:flex" aria-hidden="true">
            <Icon className="h-5 w-5" strokeWidth={1.75} />
          </span>
        )
      )}
      <div className="min-w-0 space-y-0.5">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.06em] text-primary-ink">{eyebrow}</p>}
        <h1 className="text-[22px] font-extrabold leading-tight md:text-page-title">{title}</h1>
        {description && <div className="max-w-2xl text-[13px] text-foreground-secondary md:text-sm">{description}</div>}
      </div>
    </div>
    {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
  </header>
);
