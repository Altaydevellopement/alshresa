import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/** Logo de l'application : les quatre personnages de l'Espace des 2 rives + nom. */
export const BrandMark = ({
  to = "/", subtitle, className, tone = "default",
}: { to?: string; subtitle?: string; className?: string; tone?: "default" | "admin" }) => (
  <Link to={to} className={cn("group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>
    <img
      src="/images/logo-mark.png"
      alt=""
      width={40}
      height={40}
      className="h-10 w-10 shrink-0 object-contain transition-transform duration-300 ease-soft motion-safe:group-hover:-rotate-6"
    />
    <span className="min-w-0 leading-tight">
      <span className="block truncate font-display text-[15px] font-extrabold tracking-tight text-foreground">Espace des 2 rives</span>
      <span
        className={cn(
          "mt-0.5 inline-block rounded-sm px-1.5 py-px text-[11px] font-semibold",
          tone === "admin" ? "bg-sun-soft text-sun-ink" : "bg-primary-subtle text-primary-ink",
        )}
      >
        {subtitle ?? "Réservations"}
      </span>
    </span>
  </Link>
);
