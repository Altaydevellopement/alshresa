import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import type { IllustratedIconName } from "@/assets/icons";
import { IllustratedIcon } from "@/components/ui/IllustratedIcon";
import { cn } from "@/lib/utils";
import { TONES, type Tone } from "./tones";

interface ActivityCardProps {
  to: string;
  icon: IllustratedIconName;
  title: string;
  description?: ReactNode;
  /** Petite étiquette (public concerné, nombre…) */
  meta?: ReactNode;
  /** Libellé d'action affiché en bas de la carte */
  cta?: string;
  tone: Tone;
  /** « tile » : carte verticale à grand pictogramme ; « row » : raccourci horizontal */
  layout?: "tile" | "row";
  className?: string;
}

/**
 * Carte d'activité cliquable (toute la surface est un lien) : fond pastel propre
 * à l'activité, grand pictogramme illustré, forme décorative discrète.
 */
export const ActivityCard = ({ to, icon, title, description, meta, cta, tone, layout = "tile", className }: ActivityCardProps) => {
  const t = TONES[tone];
  if (layout === "row") {
    return (
      <Link
        to={to}
        className={cn(
          "group flex items-center gap-3.5 rounded-xl border border-border bg-card p-3.5 shadow-xs transition-[border-color,box-shadow,transform] duration-200 ease-soft",
          "hover:shadow-md motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          t.ring,
          className,
        )}
      >
        <span className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-xl", t.soft)} aria-hidden="true">
          <IllustratedIcon name={icon} size="lg" className="transition-transform duration-300 ease-soft motion-safe:group-hover:scale-110 motion-safe:group-hover:-rotate-3" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[15px] font-bold text-foreground">{title}</span>
          {description && <span className="block text-[13px] leading-snug text-muted-foreground">{description}</span>}
        </span>
        {meta && <span className="shrink-0">{meta}</span>}
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
      </Link>
    );
  }
  return (
    <Link
      to={to}
      className={cn(
        "group relative isolate flex min-h-[176px] flex-col overflow-hidden rounded-2xl border border-transparent p-5 transition-[box-shadow,transform,border-color] duration-200 ease-soft",
        "hover:shadow-pop motion-safe:hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        t.soft,
        className,
      )}
    >
      {/* Forme décorative : cercle vif dans le coin, sous le pictogramme */}
      <span
        className={cn(
          "absolute -right-8 -top-8 -z-10 h-28 w-28 rounded-full opacity-60 transition-transform duration-500 ease-soft motion-safe:group-hover:scale-110",
          t.vivid,
        )}
        aria-hidden="true"
      />
      <div className="flex items-start justify-between gap-3">
        <IllustratedIcon
          name={icon}
          size="xl"
          className="drop-shadow-[0_6px_10px_rgba(37,36,61,0.12)] transition-transform duration-300 ease-soft motion-safe:group-hover:-rotate-3 motion-safe:group-hover:scale-105"
        />
        {meta && <span className="mt-1">{meta}</span>}
      </div>
      <h3 className="mt-4 text-lg font-bold">{title}</h3>
      {description && <p className="mt-1 text-[13px] leading-relaxed text-foreground-secondary">{description}</p>}
      {cta && (
        <span className={cn("mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold", t.ink)}>
          {cta}
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
        </span>
      )}
    </Link>
  );
};
