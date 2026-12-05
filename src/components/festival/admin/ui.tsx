/** Petits composants compacts partagés par les pages Festival de l'administration. */
import { forwardRef, type ReactNode } from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Ban, Check, CheckCircle2, Archive, Clock, FileEdit, Minus, Lock, type LucideIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { SHOW_STATE_SHORT, type ShowState } from "@/lib/festival/format";
import { festivalImageUrl } from "@/lib/festival/storage";

/** Case à cocher 18 px (gère l'état intermédiaire). */
export const TableCheckbox = ({
  checked,
  onCheckedChange,
  label,
  disabled,
}: {
  checked: boolean | "indeterminate";
  onCheckedChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) => (
  <CheckboxPrimitive.Root
    checked={checked}
    disabled={disabled}
    onCheckedChange={(v) => onCheckedChange(v === true)}
    aria-label={label}
    className={cn(
      "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] border border-border-strong bg-card transition-colors",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:opacity-40",
      "data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground",
      "data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground",
    )}
  >
    <CheckboxPrimitive.Indicator>
      {checked === "indeterminate" ? <Minus className="h-3 w-3" strokeWidth={3} /> : <Check className="h-3 w-3" strokeWidth={3} />}
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
);

/** Bouton d'action de ligne 30 px avec infobulle. */
export const RowAction = forwardRef<
  HTMLButtonElement,
  { label: string; onClick?: () => void; children: ReactNode; tone?: "default" | "danger"; disabled?: boolean; className?: string }
>(({ label, onClick, children, tone = "default", disabled, className, ...rest }, ref) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <button
        ref={ref}
        type="button"
        onClick={onClick}
        aria-label={label}
        disabled={disabled}
        {...rest}
        className={cn(
          "inline-flex h-[30px] w-[30px] items-center justify-center rounded-md border bg-card transition-colors disabled:pointer-events-none disabled:opacity-40",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:h-4 [&_svg]:w-4",
          tone === "danger"
            ? "border-destructive/40 text-destructive hover:bg-destructive-soft"
            : "border-border text-foreground-secondary hover:border-primary-light hover:bg-hover hover:text-primary-ink",
          className,
        )}
      >
        {children}
      </button>
    </TooltipTrigger>
    <TooltipContent side="top" className="px-2 py-1 text-xs">{label}</TooltipContent>
  </Tooltip>
));
RowAction.displayName = "RowAction";

/** Classes des boutons compacts (30 px, coins 6 px) */
export const COMPACT_BTN = "h-[30px] rounded-md px-2.5 text-[13px] font-semibold md:h-[30px] md:px-2.5 [&_svg]:!size-3.5";

const STATE_STYLE: Record<ShowState, { cls: string; icon: LucideIcon }> = {
  open: { cls: "bg-success-soft text-success", icon: CheckCircle2 },
  full: { cls: "bg-destructive-soft text-destructive", icon: Ban },
  closed: { cls: "bg-surface text-foreground-secondary", icon: Lock },
  cancelled: { cls: "bg-warning-soft text-warning", icon: Ban },
  past: { cls: "bg-surface text-foreground-secondary", icon: Clock },
  draft: { cls: "bg-info-soft text-info", icon: FileEdit },
  archived: { cls: "bg-surface text-muted-foreground", icon: Archive },
};

export const ShowStateBadge = ({ state, label }: { state: ShowState; label?: string }) => {
  const { cls, icon: Icon } = STATE_STYLE[state];
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-semibold", cls)}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {label ?? SHOW_STATE_SHORT[state]}
    </span>
  );
};

/** Miniature compacte d'une affiche (ou emplacement vide). */
export const Thumb = ({ path, alt, size = 36 }: { path: string | null; alt: string; size?: number }) => {
  const url = festivalImageUrl(path);
  return url ? (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      decoding="async"
      style={{ width: size, height: size }}
      className="shrink-0 rounded-[4px] border border-border/70 bg-surface object-cover"
    />
  ) : (
    <span
      style={{ width: size, height: size }}
      className="inline-block shrink-0 rounded-[4px] border border-dashed border-border-strong bg-surface/60"
      aria-hidden="true"
    />
  );
};

/** Jauge de remplissage compacte : 12 / 80 */
export const FillGauge = ({ booked, capacity }: { booked: number; capacity: number }) => {
  const pct = capacity > 0 ? Math.min(100, Math.round((booked / capacity) * 100)) : 100;
  return (
    <div className="min-w-[72px] max-w-[96px]">
      <div className="text-[12px] tabular-nums">
        <span className="font-semibold text-foreground">{booked}</span>
        <span className="text-muted-foreground"> / {capacity}</span>
      </div>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface" aria-hidden="true">
        <div
          className={cn("h-full rounded-full", pct >= 100 ? "bg-destructive" : pct >= 80 ? "bg-warning" : "bg-primary")}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

/** Compteur compact (pastille) */
export const CountPill = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex h-[30px] items-center rounded-md bg-primary-subtle px-2.5 text-[13px] font-semibold tabular-nums text-primary-ink" aria-live="polite">
    {children}
  </span>
);
