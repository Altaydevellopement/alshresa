import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import type { IllustratedIconName } from "@/assets/icons";
import { IllustratedIcon } from "@/components/ui/IllustratedIcon";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { TONES, type Tone } from "./tones";

/** Anciens noms de tons (Coral Soft) conservés pour compatibilité */
type LegacyTone = "peach" | "sage" | "neutral";

interface StatCardProps {
  label: string;
  value: number | string | null | undefined;
  /** Périmètre de l'indicateur, toujours affiché (ex. « mercredis à venir ») */
  scope: string;
  /** Pictogramme illustré (à privilégier) */
  picto?: IllustratedIconName;
  /** Ancienne icône Lucide (compatibilité) */
  icon?: LucideIcon;
  tone?: Tone | LegacyTone;
  loading?: boolean;
  error?: boolean;
  href?: string;
}

const resolveTone = (tone: Tone | LegacyTone): Tone =>
  tone === "peach" ? "coral" : tone === "sage" ? "mint" : tone === "neutral" ? "azure" : tone;

/** Indicateur chiffré provenant de données réelles. Affiche « — » en cas d'erreur. */
export const StatCard = ({ label, value, scope, picto, icon: Icon, tone = "azure", loading, error, href }: StatCardProps) => {
  const t = TONES[resolveTone(tone)];
  const content = (
    <div className="flex items-start gap-3">
      <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-lg", t.soft)} aria-hidden="true">
        {picto ? <IllustratedIcon name={picto} size={30} /> : Icon && <Icon className={cn("h-5 w-5", t.ink)} strokeWidth={1.75} />}
      </span>
      <div className="min-w-0">
        <p className="text-[13px] font-medium leading-tight text-foreground-secondary">{label}</p>
        {loading ? (
          <Skeleton className="mt-1.5 h-7 w-14" />
        ) : (
          <p className="mt-0.5 font-display text-2xl font-extrabold tabular-nums text-foreground">
            {error || value === null || value === undefined ? "—" : value}
          </p>
        )}
        <p className="mt-0.5 text-xs text-muted-foreground">{error ? "Donnée indisponible" : scope}</p>
      </div>
    </div>
  );

  const className = "block rounded-xl border border-border bg-card p-3.5 shadow-xs";
  return href ? (
    <Link
      to={href}
      className={cn(className, "transition-[border-color,box-shadow] duration-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", t.ring)}
    >
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
};
