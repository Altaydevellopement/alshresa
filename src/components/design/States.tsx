import type { LucideIcon } from "lucide-react";
import { AlertTriangle, Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { IllustratedIconName } from "@/assets/icons";
import { IllustratedIcon } from "@/components/ui/IllustratedIcon";

interface EmptyStateProps {
  icon?: LucideIcon;
  /** Pictogramme illustré (remplace l'icône Lucide) */
  picto?: IllustratedIconName;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

/** Écran « aucune donnée » homogène. */
export const EmptyState = ({ icon: Icon = Inbox, picto, title, description, action, className, compact }: EmptyStateProps) => (
  <div className={cn("flex flex-col items-center justify-center text-center", compact ? "py-5 px-4" : "py-8 px-6", className)}>
    {picto ? (
      <IllustratedIcon name={picto} size={compact ? 40 : 56} className={cn("opacity-90", compact ? "mb-2" : "mb-3")} />
    ) : (
      <span className={cn("flex items-center justify-center rounded-lg bg-primary-subtle text-primary-ink", compact ? "h-9 w-9 mb-2.5" : "h-11 w-11 mb-3")} aria-hidden="true">
        <Icon className={compact ? "h-4 w-4" : "h-5 w-5"} strokeWidth={1.75} />
      </span>
    )}
    <p className="text-sm font-semibold text-foreground">{title}</p>
    {description && <div className="mt-1 max-w-md text-[13px] text-muted-foreground">{description}</div>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

interface ErrorStateProps {
  title?: string;
  description?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

/** Message d'erreur lisible avec action « Réessayer ». */
export const ErrorState = ({
  title = "Impossible de charger ces informations",
  description = "Vérifiez votre connexion puis réessayez. Si le problème persiste, contactez le secrétariat.",
  onRetry,
  retryLabel = "Réessayer",
  className,
}: ErrorStateProps) => (
  <div role="alert" className={cn("flex flex-col items-center text-center py-8 px-6", className)}>
    <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-destructive-soft text-destructive" aria-hidden="true">
      <AlertTriangle className="h-5 w-5" strokeWidth={1.75} />
    </span>
    <p className="text-sm font-semibold">{title}</p>
    <div className="mt-1 max-w-md text-[13px] text-muted-foreground">{description}</div>
    {onRetry && (
      <Button variant="outline" className="mt-4" onClick={onRetry}>
        {retryLabel}
      </Button>
    )}
  </div>
);

/** Squelette de chargement générique (liste ou bloc). */
export const LoadingState = ({ rows = 3, label = "Chargement…", className }: { rows?: number; label?: string; className?: string }) => (
  <div className={cn("space-y-3", className)} aria-busy="true" aria-live="polite">
    <span className="sr-only">{label}</span>
    {Array.from({ length: rows }).map((_, i) => (
      <Skeleton key={i} className="h-11 w-full rounded-lg" />
    ))}
  </div>
);

/** Chargement plein écran (vérification de session, droits…). */
export const FullPageLoader = ({ label = "Chargement…" }: { label?: string }) => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-muted-foreground" aria-busy="true" aria-live="polite">
    <span className="h-8 w-8 rounded-full border-[3px] border-primary-subtle border-t-primary animate-spin" aria-hidden="true" />
    <p className="text-sm">{label}</p>
  </div>
);
