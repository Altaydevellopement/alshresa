import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/** Logo de l'application : pictogramme + nom. */
export const BrandMark = ({ to = "/", subtitle, className }: { to?: string; subtitle?: string; className?: string }) => (
  <Link to={to} className={cn("flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>
    <img
      src="/images/logo-mark.png"
      alt=""
      width={36}
      height={36}
      className="h-9 w-9 shrink-0 rounded-lg border border-border bg-white object-contain"
    />
    <span className="leading-tight">
      <span className="block text-sm font-bold text-foreground">Espace des 2 Rives</span>
      <span className="block text-xs text-muted-foreground">{subtitle ?? "Réservations"}</span>
    </span>
  </Link>
);
