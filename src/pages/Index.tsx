import { DevCredit } from "@/components/layout/DevCredit";
import { Link } from "react-router-dom";
import { ArrowRight, LayoutDashboard, Mail, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/ui/navbar";
import { IllustratedIcon } from "@/components/ui/IllustratedIcon";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { ActivityCard } from "@/components/design";
import { HeroVisual } from "@/components/home/HeroVisual";
import { PUBLIC_ACTIVITIES } from "@/components/layout/publicNav";
import { useNavbarData } from "@/components/ui/nav/hooks/useNavbarData";
import { useFestivalVisible } from "@/hooks/festival/useFestivalPublic";
import { cn } from "@/lib/utils";

const activity = (key: (typeof PUBLIC_ACTIVITIES)[number]["key"]) => PUBLIC_ACTIVITIES.find((a) => a.key === key)!;

const STEPS = [
  { icon: "account", title: "Créez votre compte", text: "Avec l'adresse email communiquée lors de votre inscription à l'Espace des 2 rives.", tone: "bg-azure-soft" },
  { icon: "children", title: "Ajoutez vos enfants", text: "Leur classe détermine les activités et les groupes proposés.", tone: "bg-mint-soft" },
  { icon: "booking", title: "Réservez vos journées", text: "Mercredis, vacances ou Club Ado, avec ou sans repas, en quelques clics.", tone: "bg-azure-soft" },
] as const;

const Index = () => {
  const { isAuthenticated } = useNavbarData();
  const { data: festivalVisible } = useFestivalVisible();
  // Visiteurs : les cartes d'activités mènent à la connexion
  const bookHref = (href: string) => (isAuthenticated ? href : "/login");
  const wed = activity("wednesday");
  const hol = activity("holidays");
  const teen = activity("teen");
  const fest = activity("festival");

  return (
    <div className="min-h-dvh bg-background">
      <Navbar />

      {/* Bandeau d'accueil */}
      <section className="relative overflow-hidden bg-card">
        <span className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-primary-subtle" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 pb-12 pt-8 md:px-8 md:pt-12 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-16">
          <div className="max-w-xl">
            {/* Pastille masquée sur smartphone */}
            <p className="hidden items-center gap-2 rounded-full border border-primary-light/60 bg-card px-3 py-1 text-[12px] font-semibold text-primary-ink shadow-xs sm:inline-flex">
              <img src="/images/logo-mark.png" alt="" width={20} height={20} className="h-5 w-5" />
              <span>Centre social intercommunal</span>
            </p>
            <h1 className="font-extrabold sm:mt-4 sm:text-5xl sm:leading-[1.06] lg:text-[54px]">
              {/* Smartphone : pas de titre visible, gardé pour les lecteurs d'écran */}
              <span className="sr-only sm:hidden">Réservations en ligne de l'Espace des 2 rives</span>
              <span className="hidden sm:inline">
                Les loisirs de vos enfants,{" "}
                <span className="relative inline-block whitespace-nowrap text-primary">
                  en quelques clics
                  <svg
                    viewBox="0 0 300 16"
                    preserveAspectRatio="none"
                    className="absolute -bottom-2 left-0 h-3 w-full text-sun"
                    aria-hidden="true"
                  >
                    <path d="M3 11C60 4 140 2 297 8" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
                  </svg>
                </span>
              </span>
            </h1>
            {/* Smartphone : texte justifié, taille ajustée à l'écran pour tenir sur 4 lignes */}
            <p className="text-justify text-[length:clamp(13px,3.6vw,15px)] leading-relaxed text-foreground-secondary sm:mt-5 sm:text-left sm:text-base md:text-lg">
              Bienvenue sur la plateforme de réservation de l'<strong className="font-semibold text-foreground">Espace des 2 rives</strong>,
              votre partenaire de confiance pour l'épanouissement de vos enfants : mercredis, vacances scolaires, Club Ado et Festival.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              {isAuthenticated ? (
                <Button asChild size="xl" className="sm:min-w-[240px]">
                  <Link to="/dashboard">
                    <LayoutDashboard aria-hidden="true" />
                    Accéder à mon espace
                  </Link>
                </Button>
              ) : (
                <>
                  <Button asChild size="xl" className="sm:min-w-[200px]">
                    <Link to="/login">
                      Se connecter
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button asChild size="xl" variant="accent" className="sm:min-w-[200px]">
                    <Link to="/register">Créer un compte</Link>
                  </Button>
                </>
              )}
            </div>

            {festivalVisible && (
              <Link
                to="/festival"
                className="group mt-4 flex items-center gap-3 rounded-xl border border-coral/50 bg-coral-soft px-3.5 py-2.5 transition-[box-shadow,transform] duration-200 ease-soft hover:shadow-md motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-md"
              >
                <IllustratedIcon name="ticket" size={36} />
                {/* Téléphone : « Festival » puis l'invitation sur une deuxième ligne */}
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block font-display text-[15px] font-extrabold text-foreground">Festival</span>
                  <span className="block text-[13px] text-coral-ink">Réserver des places pour les spectacles</span>
                </span>
                <ArrowRight className="h-4 w-4 text-coral-ink transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            )}
            <div className="mt-4">
              <InstallAppButton size="sm" />
            </div>
          </div>

          {/* Smartphone : logo et bâtiment en haut de page */}
          <HeroVisual className="order-first sm:order-none" />
        </div>
      </section>

      {/* Activités : grille Bento, une identité de couleur par activité */}
      <section className="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16" aria-labelledby="activites-title">
        <div className="mb-7 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-coral-ink">Nos activités</p>
            <h2 id="activites-title" className="mt-1 text-2xl font-extrabold md:text-[32px]">Toute l'année, de la maternelle au collège</h2>
          </div>
          <p className="max-w-sm text-sm text-foreground-secondary">
            Un programme riche en activités éducatives, sportives et créatives, encadré par une équipe d'animateurs qualifiés.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-[auto_auto]">
          {/* Grande carte : vacances scolaires */}
          <article className="relative isolate flex flex-col overflow-hidden rounded-2xl bg-sun-soft p-6 sm:col-span-2 lg:row-span-2 lg:p-8">
            <span className="absolute -right-10 -top-10 -z-10 h-48 w-48 rounded-full bg-sun/70" aria-hidden="true" />
            <span className="absolute -bottom-16 right-24 -z-10 h-32 w-32 rounded-full bg-mint/70" aria-hidden="true" />
            <IllustratedIcon name={hol.icon} size={88} className="drop-shadow-[0_8px_14px_rgba(37,36,61,0.12)]" />
            <h3 className="mt-5 text-2xl font-extrabold">{hol.label}</h3>
            <p className="mt-1 inline-flex w-fit rounded-sm bg-card/80 px-2 py-0.5 text-xs font-semibold text-sun-ink">{hol.audience}</p>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-foreground-secondary">
              Stages cuisine, arts plastiques, multisports, parc de jeux et sorties : chaque période a son programme.
              Réservez à la journée, avec ou sans repas.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Au programme">
              {[
                { label: "Stages créatifs", dot: "bg-coral" },
                { label: "Multisports", dot: "bg-mint-ink" },
                { label: "Sorties", dot: "bg-azure-ink" },
                { label: "Parc de jeux", dot: "bg-apricot" },
                { label: "Repas sur place", dot: "bg-sun-ink" },
              ].map((chip) => (
                <li key={chip.label} className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-[13px] font-semibold text-foreground shadow-xs">
                  <span className={cn("h-2 w-2 rounded-full", chip.dot)} aria-hidden="true" />
                  {chip.label}
                </li>
              ))}
            </ul>
            <div className="mt-auto flex flex-wrap gap-2 pt-6">
              <Button asChild>
                <Link to={bookHref(hol.href)}>
                  Réserver les vacances
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/holiday-program">Voir le programme</Link>
              </Button>
            </div>
          </article>

          <ActivityCard to={bookHref(wed.href)} icon={wed.icon} tone="azure" title={wed.label} description={wed.description} cta={wed.audience} />
          <ActivityCard to={bookHref(teen.href)} icon={teen.icon} tone="mint" title={teen.label} description={teen.description} cta={teen.audience} />
          {festivalVisible ? (
            <ActivityCard to={fest.href} icon={fest.icon} tone="coral" title={fest.label} description={fest.description} cta="Voir les spectacles" />
          ) : (
            <ActivityCard to="/terms-of-operation" icon="document" tone="coral" title="Règlement" description="Inscriptions, horaires et fonctionnement de l'accueil" cta="Consulter" />
          )}
          <ActivityCard to="/prices" icon="prices" tone="apricot" title="Tarifs" description="Simulez votre tarif selon votre quotient familial" cta="Simuler" />
        </div>
      </section>

      {/* Comment ça marche */}
      <section className="bg-card py-12 md:py-16" aria-labelledby="etapes-title">
        <div className="mx-auto max-w-6xl px-4 md:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-mint-ink">Comment ça marche</p>
          <h2 id="etapes-title" className="mt-1 text-2xl font-extrabold md:text-[32px]">Trois étapes pour réserver</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="relative rounded-2xl border border-border bg-background p-5">
                <span className="absolute right-4 top-4 font-display text-4xl font-extrabold text-border-strong" aria-hidden="true">
                  {i + 1}
                </span>
                <span className={cn("flex h-16 w-16 items-center justify-center rounded-2xl", step.tone)} aria-hidden="true">
                  <IllustratedIcon name={step.icon} size={44} />
                </span>
                <h3 className="mt-4 text-lg font-bold">
                  <span className="sr-only">Étape {i + 1} : </span>
                  {step.title}
                </h3>
                <p className="mt-1 text-sm text-foreground-secondary">{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex items-start gap-3 rounded-2xl bg-apricot-soft p-4 md:items-center md:p-5">
            <IllustratedIcon name="waitlist" size={44} />
            <p className="text-sm text-foreground">
              <strong className="font-semibold">Journée complète ?</strong> Inscrivez votre enfant en liste d'attente : dès qu'une place se
              libère, elle lui est attribuée automatiquement et vous êtes prévenu dans votre espace.
            </p>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section className="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16" aria-labelledby="contact-title">
        <div className="relative isolate overflow-hidden rounded-2xl bg-azure-soft px-6 py-8 text-foreground md:px-10 md:py-10">
          {/* Formes pastel décoratives, plus petites sur mobile pour laisser respirer le texte */}
          <span className="absolute -right-10 -top-10 -z-10 h-24 w-24 rounded-full bg-mint sm:-right-12 sm:-top-12 sm:h-44 sm:w-44" aria-hidden="true" />
          <span className="absolute -bottom-20 right-32 -z-10 h-36 w-36 rounded-full bg-coral" aria-hidden="true" />
          <span className="absolute -bottom-6 left-1/2 -z-10 h-16 w-16 rotate-12 rounded-2xl bg-sun" aria-hidden="true" />
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-lg">
              <h2 id="contact-title" className="pr-10 text-2xl font-extrabold text-foreground sm:pr-0 md:text-3xl">Une question ? L'accueil vous répond.</h2>
              <p className="mt-2 text-[15px] text-foreground-secondary">
                Inscriptions, adresse email autorisée, liste d'attente : le secrétariat de l'Espace des 2 rives vous accompagne.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row md:flex-col lg:flex-row">
              <Button asChild size="lg" variant="outline" className="border-transparent bg-card hover:bg-primary-subtle">
                <a href="mailto:accueil@e2rives.fr">
                  <Mail aria-hidden="true" />
                  accueil@e2rives.fr
                </a>
              </Button>
              <Button asChild size="lg" variant="accent">
                <a href="tel:+33232683210" className="whitespace-nowrap">
                  <Phone aria-hidden="true" />
                  02 32 68 32 10
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-6 text-center text-sm text-muted-foreground md:flex-row md:justify-between md:px-8 md:text-left">
          <div className="flex items-center gap-3">
            <img src="/images/logo-mark.png" alt="" width={36} height={36} className="h-9 w-9" />
            <p className="flex flex-col leading-tight">
              <span className="font-display font-bold text-foreground">Espace des 2 rives</span>
              <span>Centre social intercommunal</span>
            </p>
          </div>
          <nav className="flex flex-wrap justify-center gap-x-5 gap-y-2" aria-label="Liens légaux">
            <Link to="/holiday-program" className="hover:text-foreground">Programme</Link>
            <Link to="/prices" className="hover:text-foreground">Tarifs</Link>
            <Link to="/terms-of-operation" className="hover:text-foreground">Règlement</Link>
            <Link to="/terms-of-service" className="hover:text-foreground">CGU</Link>
          </nav>
        </div>
        <div className="border-t border-border">
          <DevCredit className="mx-auto max-w-6xl md:px-8" />
        </div>
      </footer>
    </div>
  );
};

export default Index;
