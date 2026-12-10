import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { addDays, format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { ArrowRight, Info } from "lucide-react";
import { useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { IllustratedIcon, type IllustratedIconName } from "@/components/ui/IllustratedIcon";
import { ActivityCard, EmptyState, ErrorState, InitialsAvatar, LoadingState, StatusBadge } from "@/components/design";
import { useFamilyProfile } from "@/components/layout/useFamilyProfile";
import { useNotifications } from "@/hooks/notifications/useNotifications";
import {
  parseDay, todayKey, useFamilyChildren, useFamilyReservations, type FamilyReservation,
} from "@/hooks/family/useFamilyReservations";
import { useFestivalVisible } from "@/hooks/festival/useFestivalPublic";
import { cn } from "@/lib/utils";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { PushToggle } from "@/components/pwa/PushToggle";
import { AddChildDialog } from "@/components/profile/dialogs/AddChildDialog";
import { CancelWednesdayButton } from "@/components/reservations/cancel/CancelWednesdayButton";

const fmtDay = (day: string) => format(parseDay(day), "EEEE d MMMM", { locale: fr });
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** Titre de carte avec pictogramme de la rubrique et lien d'action. */
const CardHeading = ({ icon, title, action, extra }: { icon: IllustratedIconName; title: string; action?: { to: string; label: string }; extra?: ReactNode }) => (
  <CardHeader className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1 space-y-0 pb-3">
    <CardTitle className="flex min-w-0 items-center gap-2.5">
      <IllustratedIcon name={icon} size="md" />
      <span className="truncate">{title}</span>
      {extra}
    </CardTitle>
    {action && (
      <Button asChild variant="link" size="sm" className="px-0">
        <Link to={action.to}>{action.label}</Link>
      </Button>
    )}
  </CardHeader>
);

/** Pastille de date (jour + mois). Mercredis en rouge pour les distinguer des vacances. */
const DayChip = ({ day, kind }: { day: string; kind: FamilyReservation["kind"] }) => {
  const d = parseDay(day);
  return (
    <span
      className={cn(
        "flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg leading-none",
        kind === "wednesday" ? "bg-coral-soft text-destructive" : "bg-sun-soft text-sun-ink",
      )}
      aria-hidden="true"
    >
      <span className="font-display text-base font-extrabold">{format(d, "d")}</span>
      <span className="mt-0.5 text-[10px] font-bold uppercase">{format(d, "MMM", { locale: fr }).replace(".", "")}</span>
    </span>
  );
};

const MAX_DAYS = 8;

/** Prochaines journées réservées d'un enfant */
const UpcomingCard = ({ childName, items }: { childName: string; items: FamilyReservation[] }) => (
  <Card>
    <CardHeader className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1 space-y-0 pb-3">
      <CardTitle className="flex min-w-0 items-center gap-2.5">
        <InitialsAvatar name={childName} className="h-8 w-8" />
        <span className="truncate">{childName}</span>
      </CardTitle>
      <span className="rounded-sm bg-primary-subtle px-2 text-xs font-semibold leading-6 text-primary-ink">
        {plural(items.length, "journée")}
      </span>
    </CardHeader>
    <CardContent>
      <ul className="divide-y divide-border">
        {items.slice(0, MAX_DAYS).map((r) => (
          <li key={`${r.kind}-${r.id}`} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
            <DayChip day={r.date} kind={r.kind} />
            <span className="min-w-0 flex-1 text-[13px]">
              {/* Journées du mercredi en rouge pour les distinguer des vacances */}
              <span className={cn("block font-semibold capitalize-first", r.kind === "wednesday" ? "text-destructive" : "text-foreground")}>{fmtDay(r.date)}</span>
              <span className={cn("block text-xs", r.kind === "wednesday" ? "text-destructive" : "text-muted-foreground")}>
                {r.kind === "wednesday" ? "Mercredi" : r.periodName ? `Vacances · ${r.periodName}` : "Vacances"}
              </span>
            </span>
            {r.kind === "wednesday" && (
              <CancelWednesdayButton reservationId={r.id} day={r.date} childFirstName={childName.split(" ")[0]} showDeadline={false} className="order-last" />
            )}
            {(r.earlyDropoff || r.withoutMeal) && (
              <span className="flex shrink-0 flex-wrap justify-end gap-1">
                {r.earlyDropoff && (
                  <span className="rounded-sm bg-azure-soft px-1.5 py-px text-[11px] font-semibold text-azure-ink">Avant 8h30</span>
                )}
                {r.withoutMeal && (
                  <span className="rounded-sm bg-surface px-1.5 py-px text-[11px] font-semibold text-foreground-secondary">Sans repas</span>
                )}
              </span>
            )}
          </li>
        ))}
      </ul>
      {items.length > MAX_DAYS && (
        <p className="mt-2 text-xs text-muted-foreground">
          … et {items.length - MAX_DAYS} autre{items.length - MAX_DAYS > 1 ? "s" : ""} journée{items.length - MAX_DAYS > 1 ? "s" : ""}
        </p>
      )}
    </CardContent>
  </Card>
);

const Dashboard = () => {
  const profile = useFamilyProfile();
  const children = useFamilyChildren();
  const reservations = useFamilyReservations();
  const { notifications, unreadCount, isLoading: notifLoading } = useNotifications(true);
  const { data: festivalVisible } = useFestivalVisible();
  const waitlist = useQuery({
    queryKey: ["waitlist", "mine"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_waitlist", { p_include_past: false });
      if (error) throw error;
      return data;
    },
  });

  const waiting = (waitlist.data ?? []).filter((w) => w.status === "waiting");

  // Journées à venir (hors annulées), regroupées par enfant
  const today = todayKey();
  const upcoming = (reservations.data ?? []).filter((r) => r.date >= today && r.status !== "cancelled");
  const byChild = new Map<string, { id: string; name: string; items: FamilyReservation[] }>();
  for (const r of upcoming) {
    const g = byChild.get(r.childId) ?? { id: r.childId, name: r.childName, items: [] };
    g.items.push(r);
    byChild.set(r.childId, g);
  }
  const groups = [...byChild.values()];
  const next = upcoming[0];
  const firstName = profile.data?.first_name;
  const canWednesday = !profile.data?.hide_wednesday_access;
  const canRdv = !profile.data?.hide_rdv_access;
  const bookingClosed = profile.data?.is_closed;
  const bookingNotOpen = profile.data?.is_waiting;
  const childCount = children.data?.length ?? 0;
  // Premier passage : aucun enfant enregistré → on propose d'abord de les ajouter
  const noChildrenYet = children.isSuccess && childCount === 0;
  const [addChildOpen, setAddChildOpen] = useState(false);

  // Semaine à venir (aujourd'hui + 6 jours) avec le type des journées réservées
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(parseDay(today), i);
    const key = format(date, "yyyy-MM-dd");
    return { date, key, kinds: new Set(upcoming.filter((r) => r.date === key).map((r) => r.kind)) };
  });

  // Activités à réserver : chacune garde son pictogramme et sa couleur
  const activities = [
    canWednesday && { to: "/wednesday-reservations", icon: "wednesday", tone: "azure", title: "Réserver un mercredi", description: "Maternelle et élémentaire", cta: "Choisir les dates" },
    { to: "/holiday-reservations", icon: "holidays", tone: "sun", title: "Réserver les vacances", description: "Maternelle et élémentaire", cta: "Choisir une période" },
    { to: "/teenholiday-reservations", icon: "club-ado", tone: "mint", title: "Réserver le Club Ado", description: "Collégiens (et CM2 l'été selon la période)", cta: "Voir les dates" },
    festivalVisible && { to: "/festival-reservations", icon: "festival", tone: "coral", title: "Découvrir le Festival", description: "Spectacles à réserver pour toute la famille", cta: "Voir le programme" },
  ].filter(Boolean) as Array<{ to: string; icon: IllustratedIconName; tone: "azure" | "sun" | "mint" | "coral"; title: string; description: string; cta: string }>;

  // Raccourcis « ma famille »
  const shortcuts = [
    { to: "/children", icon: "children", tone: "mint", title: "Gérer mes enfants", description: childCount ? plural(childCount, "enfant") + " enregistré" + (childCount > 1 ? "s" : "") : "Ajouter un enfant" },
    { to: "#prochaines-reservations", icon: "booking", tone: "azure", title: "Mes réservations", description: upcoming.length ? plural(upcoming.length, "journée") + " à venir" : "Aucune journée à venir" },
    { to: "/waitlist", icon: "waitlist", tone: "apricot", title: "Ma liste d'attente", description: waiting.length ? plural(waiting.length, "inscription") + " en cours" : "Aucune inscription" },
    canRdv && { to: "/rdv", icon: "appointment", tone: "mint", title: "Prendre rendez-vous", description: "Inscription pour l'année scolaire" },
  ].filter(Boolean) as Array<{ to: string; icon: IllustratedIconName; tone: "mint" | "azure" | "apricot"; title: string; description: string }>;

  return (
    <div className="space-y-6">
      {(bookingClosed || bookingNotOpen) && (
        <Alert variant="info">
          <Info className="h-4 w-4" />
          <AlertDescription>
            {bookingNotOpen
              ? "Les inscriptions aux vacances ne sont pas encore ouvertes pour votre compte. Vous serez informé(e) par email dès leur lancement."
              : "Les inscriptions aux vacances sont actuellement clôturées. Vous serez informé(e) par email de la prochaine ouverture."}
          </AlertDescription>
        </Alert>
      )}

      {/* Bento : accueil + activités à réserver */}
      <section className="grid gap-4 lg:grid-cols-12" aria-labelledby="welcome-title">
        <div className="relative isolate flex flex-col overflow-hidden rounded-2xl bg-apricot-soft p-5 text-foreground md:p-6 lg:col-span-5">
          {/* Formes pastel décoratives, plus petites sur mobile pour laisser respirer le texte */}
          <span className="absolute -right-10 -top-10 -z-10 h-24 w-24 rounded-full bg-sun md:-right-12 md:-top-12 md:h-36 md:w-36" aria-hidden="true" />
          <span className="absolute -bottom-10 -left-10 -z-10 h-28 w-28 rounded-full bg-azure" aria-hidden="true" />
          <span className="absolute -bottom-7 right-1/3 -z-10 h-14 w-14 rotate-12 rounded-xl bg-mint" aria-hidden="true" />
          <p className="text-[13px] font-semibold text-foreground-secondary capitalize-first">{format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}</p>
          <h1 id="welcome-title" className="mt-1 pr-16 text-[28px] font-extrabold text-foreground md:text-[32px]">
            {!profile.isLoading && firstName ? `Bonjour ${firstName}` : "Bonjour"}
          </h1>
          <p className="mt-1 max-w-sm text-sm text-foreground-secondary">
            Retrouvez ici vos enfants, vos réservations, votre liste d'attente et les informations du centre.
          </p>

          {/* Prochaine journée réservée */}
          <div className="mt-5 rounded-xl bg-card p-3.5 text-foreground shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">Prochaine journée</p>
            {reservations.isLoading ? (
              <LoadingState rows={1} className="mt-2" />
            ) : next ? (
              <div className="mt-2 flex items-center gap-3">
                <DayChip day={next.date} kind={next.kind} />
                <div className="min-w-0 text-[13px]">
                  <p className={cn("font-bold capitalize-first", next.kind === "wednesday" ? "text-destructive" : "text-foreground")}>{fmtDay(next.date)}</p>
                  <p className="truncate text-muted-foreground">
                    {next.childName} · {next.kind === "wednesday" ? "Mercredi" : next.periodName ?? "Vacances"}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-1.5 flex items-center justify-between gap-3 text-[13px]">
                <span className="text-foreground-secondary">Aucune journée réservée à venir.</span>
                <Link to="/holiday-reservations" className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary-ink hover:underline">
                  Réserver <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>

          {/* Les 7 prochains jours : pastille sur les journées réservées */}
          <div className="mt-4">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-foreground-secondary">Les 7 prochains jours</p>
            <ol className="grid grid-cols-7 gap-1.5">
              {week.map((d) => (
                <li
                  key={d.key}
                  className={cn(
                    "flex flex-col items-center rounded-lg py-1.5 leading-tight",
                    d.kinds.size > 0 ? "bg-card text-foreground shadow-xs ring-1 ring-primary-pastel-hover" : "bg-card/50 text-foreground-secondary",
                  )}
                >
                  <span className="text-[10px] font-semibold uppercase">{format(d.date, "EEE", { locale: fr }).replace(".", "")}</span>
                  <span className="font-display text-[15px] font-extrabold">{format(d.date, "d")}</span>
                  <span className="mt-0.5 flex h-1.5 gap-0.5" aria-hidden="true">
                    {d.kinds.has("wednesday") && <span className="h-1.5 w-1.5 rounded-full bg-destructive" />}
                    {d.kinds.has("holiday") && <span className="h-1.5 w-1.5 rounded-full bg-sun" />}
                  </span>
                  {d.kinds.size > 0 && <span className="sr-only">journée réservée</span>}
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-auto flex flex-wrap items-center gap-2 pt-4 text-xs font-semibold">
            <span className="rounded-full bg-card/80 px-2.5 py-1">{plural(upcoming.length, "journée")} à venir</span>
            <span className="rounded-full bg-card/80 px-2.5 py-1">{plural(childCount, "enfant")}</span>
            {waiting.length > 0 && <span className="rounded-full bg-card/80 px-2.5 py-1">{waiting.length} en liste d'attente</span>}
            <InstallAppButton size="sm" variant="outline" className="ml-auto border-transparent bg-card hover:bg-primary-subtle" />
          </div>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-7">
          {noChildrenYet && (
            <div className="flex flex-col gap-3 rounded-2xl border-2 border-dashed border-mint bg-mint-soft p-4 sm:flex-row sm:items-center md:p-5">
              <IllustratedIcon name="children" size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold text-foreground">Commencez par ajouter vos enfants</p>
                <p className="text-[13px] text-foreground-secondary">
                  Leurs fiches (nom, prénom, classe) sont nécessaires pour réserver un mercredi, des vacances ou le Club Ado.
                </p>
              </div>
              <Button size="lg" className="shrink-0" onClick={() => setAddChildOpen(true)}>
                Ajouter mes enfants
              </Button>
            </div>
          )}
          <h2 className="sr-only">Réserver</h2>
          <div className="grid flex-1 gap-4 sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2">
            {activities.map((a) => (
              <ActivityCard key={a.to} to={a.to} icon={a.icon} tone={a.tone} title={a.title} description={a.description} cta={a.cta} className="min-h-[164px]" />
            ))}
          </div>
        </div>
      </section>

      <PushToggle variant="banner" />

      {/* Raccourcis ma famille */}
      <section aria-labelledby="shortcuts-title">
        <h2 id="shortcuts-title" className="sr-only">Ma famille</h2>
        <div className={cn("grid gap-3 sm:grid-cols-2", shortcuts.length === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3")}>
          {shortcuts.map((s) =>
            s.to.startsWith("#") ? (
              <a
                key={s.to}
                href={s.to}
                className="group flex items-center gap-3.5 rounded-xl border border-border bg-card p-3.5 shadow-xs transition-[border-color,box-shadow,transform] duration-200 ease-soft hover:border-azure hover:shadow-md motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-azure-soft" aria-hidden="true">
                  <IllustratedIcon name={s.icon} size="lg" className="transition-transform duration-300 ease-soft motion-safe:group-hover:-rotate-3 motion-safe:group-hover:scale-110" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[15px] font-bold text-foreground">{s.title}</span>
                  <span className="block text-[13px] text-muted-foreground">{s.description}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 rotate-90 text-muted-foreground transition-transform group-hover:text-primary" aria-hidden="true" />
              </a>
            ) : (
              <ActivityCard key={s.to} to={s.to} icon={s.icon} tone={s.tone} title={s.title} description={s.description} layout="row" />
            ),
          )}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Prochaines réservations : un panneau par enfant */}
        <section id="prochaines-reservations" aria-labelledby="upcoming-title" className="scroll-mt-20 space-y-3 lg:col-span-8">
          <h2 id="upcoming-title" className="flex items-center gap-2 text-lg font-bold">
            <IllustratedIcon name="booking" size="md" />
            Prochaines réservations
          </h2>
          {reservations.isLoading ? (
            <LoadingState rows={2} />
          ) : reservations.isError ? (
            <Card><ErrorState onRetry={() => reservations.refetch()} /></Card>
          ) : groups.length === 0 ? (
            <Card>
              <EmptyState
                picto="booking"
                title="Aucune journée réservée à venir"
                description="Vos prochaines journées réservées apparaîtront ici."
              />
            </Card>
          ) : (
            <div className={cn("grid gap-4", groups.length > 1 && "md:grid-cols-2")}>
              {groups.map((g) => (
                <UpcomingCard key={g.id} childName={g.name} items={g.items} />
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-4 lg:col-span-4" aria-label="Ma famille">
          {/* Enfants */}
          <Card>
            <CardHeading icon="children" title="Mes enfants" action={{ to: "/children", label: "Gérer" }} />
            <CardContent>
              {children.isLoading ? (
                <LoadingState rows={2} />
              ) : children.isError ? (
                <ErrorState onRetry={() => children.refetch()} />
              ) : (children.data ?? []).length === 0 ? (
                <EmptyState
                  compact
                  picto="children"
                  title="Aucun enfant enregistré"
                  description="Ajoutez vos enfants pour pouvoir réserver."
                  action={
                    <Button asChild size="sm">
                      <Link to="/children">Ajouter un enfant</Link>
                    </Button>
                  }
                />
              ) : (
                <ul className="space-y-2.5">
                  {children.data!.map((c) => (
                    <li key={c.id} className="flex items-center gap-3">
                      <InitialsAvatar name={`${c.first_name} ${c.last_name}`} className="h-9 w-9" />
                      <p className="min-w-0 flex-1 truncate text-sm font-semibold">{c.first_name} {c.last_name}</p>
                      <span className="shrink-0 rounded-sm bg-surface px-1.5 py-px text-xs font-semibold text-foreground-secondary">{c.school_class}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Liste d'attente : affichée seulement si un enfant y est inscrit */}
          {waiting.length > 0 && (
            <Card>
              <CardHeading icon="waitlist" title="Liste d'attente" action={{ to: "/waitlist", label: "Voir" }} />
              <CardContent>
                <ul className="space-y-2">
                  {waiting.slice(0, 4).map((w) => (
                    <li key={w.id} className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{w.child_first_name}</span>
                        <span className="block capitalize-first text-muted-foreground">{fmtDay(w.date)}</span>
                      </span>
                      <StatusBadge status="waiting" label={`Position ${w.position}`} />
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Notifications */}
          <Card>
            <CardHeading
              icon="notifications"
              title="Notifications"
              action={{ to: "/notifications", label: "Tout voir" }}
              extra={unreadCount > 0 ? <span className="rounded-full bg-coral px-1.5 text-xs font-bold leading-5 text-foreground">{unreadCount}</span> : undefined}
            />
            <CardContent>
              {notifLoading ? (
                <LoadingState rows={2} />
              ) : notifications.length === 0 ? (
                <EmptyState compact picto="notifications" title="Aucune notification" description="Les messages importants du centre apparaîtront ici." />
              ) : (
                <ul className="space-y-2">
                  {notifications.slice(0, 3).map((n) => (
                    <li
                      key={n.id}
                      className={cn("relative rounded-lg border px-3 py-2 text-[13px]", !n.read_at ? "border-sun bg-sun-soft" : "border-border bg-surface/60")}
                    >
                      <p className="font-semibold">{n.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: fr })}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
      <AddChildDialog
        isOpen={addChildOpen}
        onOpenChange={setAddChildOpen}
        onSuccess={() => {
          setAddChildOpen(false);
          children.refetch();
        }}
      />
    </div>
  );
};

export default Dashboard;
