import { DevCredit } from "@/components/layout/DevCredit";
import { ReactNode } from "react";
import { CalendarCheck, Clock, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";

interface AuthLayoutProps {
  children: ReactNode;
  title: string;
  description?: string;
  subDescription?: string;
}

const POINTS = [
  { icon: CalendarCheck, text: "Réservez mercredis, vacances et Club Ado en quelques clics" },
  { icon: Clock, text: "Liste d'attente automatique quand une journée est complète" },
  { icon: ShieldCheck, text: "Vos données restent confidentielles et protégées" },
];

/** Écrans de connexion / inscription / mot de passe : panneau de marque + formulaire. */
export const AuthLayout = ({ children, title, description, subDescription }: AuthLayoutProps) => (
  <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[1.05fr_1fr]">
    <aside className="relative hidden border-r border-border bg-primary-subtle/50 lg:flex lg:flex-col lg:justify-between lg:p-10">
      <BrandMark to="/" subtitle="Centre social de Pîtres et du Manoir-sur-Seine" />
      <div className="max-w-md space-y-5">
        <h2 className="text-[28px] font-bold leading-tight">
          L'accueil de loisirs de vos enfants, simplement.
        </h2>
        <ul className="space-y-3">
          {POINTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-primary-ink" aria-hidden="true">
                <Icon className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <span className="pt-1 text-sm text-foreground-secondary">{text}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-[13px] text-muted-foreground">Espace des 2 Rives · 02 32 68 32 10</p>
    </aside>

    <main className="flex min-h-dvh flex-col px-4 py-6 sm:px-8 lg:min-h-0 lg:justify-center lg:py-12">
      <div className="lg:hidden">
        <BrandMark to="/" />
      </div>
      <div className="mx-auto my-auto w-full max-w-md py-6">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-7">
          <div className="mb-5 space-y-1">
            <h1 className="text-xl font-bold md:text-2xl">{title}</h1>
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
            {subDescription && <p className="text-sm text-muted-foreground">{subDescription}</p>}
          </div>
          {children}
        </div>
      </div>
      <DevCredit className="px-0" />
    </main>
  </div>
);
