import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type Tone = "coral" | "sage" | "peach" | "neutral";

const toneClasses: Record<Tone, string> = {
  coral: "bg-primary-subtle text-primary-ink",
  sage: "bg-primary-subtle text-primary-ink",
  peach: "bg-surface text-primary-ink",
  neutral: "bg-surface text-foreground-secondary",
};

interface StatCardProps {
  label: string;
  value: number | string | null | undefined;
  /** Périmètre de l'indicateur, toujours affiché (ex. « mercredis à venir ») */
  scope: string;
  icon: LucideIcon;
  tone?: Tone;
  loading?: boolean;
  error?: boolean;
  href?: string;
}

/** Indicateur chiffré provenant de données réelles. Affiche « — » en cas d'erreur. */
export const StatCard = ({ label, value, scope, icon: Icon, tone = "coral", loading, error, href }: StatCardProps) => {
  const content = (
    <div>
      <div className="flex items-center gap-3">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", toneClasses[tone])} aria-hidden="true">
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </span>
        <p className="text-[13px] font-medium text-foreground-secondary leading-tight">{label}</p>
      </div>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-16" />
      ) : (
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
          {error || value === null || value === undefined ? "—" : value}
        </p>
      )}
      <p className="mt-1 text-xs text-muted-foreground">{error ? "Donnée indisponible" : scope}</p>
    </div>
  );

  const className = "block rounded-xl border border-border bg-card p-4 shadow-sm";
  return href ? (
    <Link to={href} className={cn(className, "transition-colors hover:border-primary-light hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
};
