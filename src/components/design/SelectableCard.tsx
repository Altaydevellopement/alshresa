import { CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TONES, toneFor } from "./tones";

interface SelectableCardProps {
  selected: boolean;
  onSelect: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/** Carte cliquable à choix unique (enfant, période…). Bouton à bascule (aria-pressed), utilisable au clavier. */
export const SelectableCard = ({ selected, onSelect, title, subtitle, icon, disabled, className }: SelectableCardProps) => (
  <button
    type="button"
    aria-pressed={selected}
    disabled={disabled}
    onClick={onSelect}
    className={cn(
      "group relative flex w-full items-center gap-3 rounded-lg border bg-card px-3.5 py-3 text-left transition-[color,background-color,border-color,transform] duration-150 ease-soft motion-safe:active:scale-[0.98]",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      selected ? "border-primary bg-selected shadow-[inset_0_0_0_1px_hsl(var(--primary))]" : "border-border hover:border-primary-light hover:bg-hover",
      disabled && "cursor-not-allowed opacity-50",
      className,
    )}
  >
    {icon && <span className="shrink-0">{icon}</span>}
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-semibold text-foreground truncate">{title}</span>
      {subtitle && <span className="block text-[13px] text-muted-foreground">{subtitle}</span>}
    </span>
    <CheckCircle2
      className={cn("h-5 w-5 shrink-0 transition-[opacity,transform] duration-180 ease-soft", selected ? "scale-100 text-primary opacity-100" : "scale-[0.85] opacity-0")}
      aria-hidden="true"
    />
  </button>
);

/** Pastille d'initiales colorée (avatar enfant / parent) : chaque nom garde sa couleur. */
export const InitialsAvatar = ({ name, className }: { name: string; className?: string }) => {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  const tone = TONES[toneFor(name)];
  return (
    <span
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold text-foreground ring-2 ring-card",
        tone.vivid,
        className,
      )}
      aria-hidden="true"
    >
      {initials || "?"}
    </span>
  );
};
