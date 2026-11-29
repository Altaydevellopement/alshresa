import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/** Logo de l'application : pictogramme + nom. */
export const BrandMark = ({ to = "/", subtitle, className }: { to?: string; subtitle?: string; className?: string }) => (
  <Link to={to} className={cn("flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>
    <img
      src="/images/flavicone2r.png"
      alt=""
      width={40}
      height={40}
      className="h-10 w-10 shrink-0 rounded-xl border border-border/70 bg-white object-contain shadow-sm"
    />
    <span className="leading-tight">
      <span className="block text-[15px] font-extrabold text-foreground">Espace des 2 Rives</span>
      <span className="block text-xs font-medium text-muted-foreground">{subtitle ?? "Réservations"}</span>
    </span>
  </Link>
);
