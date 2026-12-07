import { cn } from "@/lib/utils";

/**
 * Composition du bandeau d'accueil : aquarelle du bâtiment dans un cadre arrondi,
 * formes géométriques colorées et logo qui flotte doucement.
 * Purement décoratif pour les lecteurs d'écran, sauf l'image (texte alternatif).
 */
export const HeroVisual = ({ className }: { className?: string }) => (
  <div className={cn("relative mx-auto w-full max-w-[560px] px-3 pb-6 pt-4 sm:px-6", className)}>
    {/* Formes décoratives */}
    <span className="absolute -right-1 top-0 h-28 w-28 rounded-full bg-sun sm:h-36 sm:w-36" aria-hidden="true" />
    <span className="absolute -left-1 bottom-2 h-24 w-24 rounded-[28px] bg-mint rotate-12 sm:h-28 sm:w-28" aria-hidden="true" />
    <span className="absolute -bottom-1 right-10 h-14 w-28 rounded-t-full bg-coral sm:right-16" aria-hidden="true" />
    <span className="bg-dots absolute -left-2 top-8 h-28 w-28 rounded-2xl" aria-hidden="true" />

    {/* Aquarelle du bâtiment */}
    <div className="relative overflow-hidden rounded-[28px] border-[6px] border-card bg-card shadow-lg -rotate-1">
      <picture>
        <source srcSet="/images/accueil-aquarelle.webp" type="image/webp" />
        <img
          src="/images/accueil-aquarelle.jpg"
          alt="Aquarelle du bâtiment de l'Espace des 2 rives"
          width={1672}
          height={941}
          className="aspect-[4/3] w-full object-cover object-[12%_center]"
          {...{ fetchpriority: "high" }}
        />
      </picture>
    </div>

    {/* Logo animé : seul élément en mouvement (transform uniquement, coupé si mouvement réduit) */}
    <img
      src="/images/logo-mark.png"
      alt=""
      width={80}
      height={80}
      className="absolute right-6 top-2 h-16 w-16 rounded-full border-4 border-card bg-card object-contain p-1 shadow-md motion-safe:animate-logo-bob sm:right-10 sm:h-20 sm:w-20"
    />
  </div>
);
