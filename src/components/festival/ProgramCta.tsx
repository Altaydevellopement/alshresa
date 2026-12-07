import { Link } from "react-router-dom";
import { BookOpen, ChevronRight } from "lucide-react";
import { useFestivalProgramVisible } from "@/hooks/festival/useFestivalPublic";
import { cn } from "@/lib/utils";

/**
 * Bouton « Feuilleter le programme », centré et mis en avant sur les pages
 * Festival. Affiché seulement quand /festivalprogram est activée et contient
 * des pages. Un reflet traverse le bouton toutes les 6 s pendant que le livre
 * bascule (désactivé si l'utilisateur préfère réduire les animations).
 */
export const ProgramCta = ({ className }: { className?: string }) => {
  const { data: visible } = useFestivalProgramVisible();
  if (!visible) return null;

  return (
    <div className={cn("flex justify-center", className)}>
      <Link
        to="/festivalprogram"
        className={cn(
          "group relative inline-flex min-h-14 animate-fade-in items-center gap-3 overflow-hidden rounded-2xl py-2 pl-2 pr-4",
          "bg-gradient-to-r from-sun/75 to-apricot/75 text-foreground ring-1 ring-inset ring-apricot/50",
          "shadow-[0_8px_20px_-10px_hsl(var(--apricot))]",
          "transition-[transform,box-shadow] duration-160 ease-soft",
          "hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-10px_hsl(var(--apricot))] active:translate-y-0 active:scale-[0.98]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        )}
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/85 text-apricot-ink shadow-xs">
          <BookOpen className="h-5 w-5 motion-safe:animate-cta-book" aria-hidden="true" />
        </span>
        <span className="flex flex-col text-left leading-tight">
          <span className="font-display text-[15px] font-bold">Feuilleter le programme</span>
          <span className="text-[12px] font-medium text-foreground/75">Le programme papier, page par page</span>
        </span>
        <ChevronRight
          className="h-4 w-4 shrink-0 transition-transform duration-160 ease-soft group-hover:translate-x-0.5"
          aria-hidden="true"
        />
        {/* Reflet qui balaie le bouton */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-[40%] w-[30%] bg-gradient-to-r from-transparent via-white/60 to-transparent opacity-0 motion-safe:animate-cta-shine motion-safe:opacity-100"
        />
      </Link>
    </div>
  );
};
