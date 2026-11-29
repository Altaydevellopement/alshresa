import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Baby, Bell, Calendar, ChevronRight, Clock, Palmtree, Users, Info,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EmptyState, ErrorState, InitialsAvatar, LoadingState, StatusBadge } from "@/components/design";
import { useFamilyProfile } from "@/components/layout/useFamilyProfile";
import { useNotifications } from "@/hooks/notifications/useNotifications";
import {
  parseDay, useFamilyChildren, useUpcomingPeriods,
} from "@/hooks/family/useFamilyReservations";
import { cn } from "@/lib/utils";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";

const fmtDay = (day: string) => format(parseDay(day), "EEEE d MMMM", { locale: fr });

const QuickAction = ({
  to, icon: Icon, title, description, tone,
}: { to: string; icon: typeof Calendar; title: string; description: string; tone: "coral" | "sage" | "peach" }) => (
  <Link
    to={to}
    className={cn(
      "group flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-sm transition-colors",
      "hover:border-primary-light hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    )}
  >
    <span
      className={cn(
        // Petite icône sur vert sauge pastel (même traitement pour les trois accès)
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary-ink",
        tone === "peach" && "bg-primary-subtle",
      )}
      aria-hidden="true"
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-semibold text-foreground">{title}</span>
      <span className="block text-[13px] text-muted-foreground">{description}</span>
    </span>
    <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
  </Link>
);

const Dashboard = () => {
  const profile = useFamilyProfile();
  const children = useFamilyChildren();
  const periods = useUpcomingPeriods();
  const { notifications, unreadCount, isLoading: notifLoading } = useNotifications(true);
  const waitlist = useQuery({
    queryKey: ["waitlist", "mine"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_waitlist", { p_include_past: false });
      if (error) throw error;
      return data;
    },
  });

  const waiting = (waitlist.data ?? []).filter((w) => w.status === "waiting");
  const firstName = profile.data?.first_name;
  const canWednesday = !profile.data?.hide_wednesday_access;
  const bookingClosed = profile.data?.is_closed;
  const bookingNotOpen = profile.data?.is_waiting;

  return (
    <div className="space-y-5">
      {/* Bienvenue */}
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-primary-subtle/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6 md:py-5">
        <div className="max-w-2xl">
          <p className="text-[13px] font-semibold text-primary-ink capitalize-first">{format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}</p>
          <h1 className="mt-0.5 text-xl md:text-2xl font-bold text-foreground">
            {!profile.isLoading && firstName ? `Bonjour ${firstName}` : "Bonjour"}
          </h1>
          <p className="mt-1 text-sm text-foreground-secondary">
            Retrouvez ici vos enfants, vos inscriptions en liste d'attente et les informations du centre.
          </p>
        </div>
        <InstallAppButton size="sm" className="self-start sm:self-auto" />
      </section>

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

      {/* Accès rapides */}
      <section aria-labelledby="quick-title" className="space-y-2.5">
        <h2 id="quick-title" className="text-base font-semibold">Réserver</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {canWednesday && (
            <QuickAction to="/wednesday-reservations" icon={Calendar} tone="coral" title="Mercredis" description="Maternelle et primaire" />
          )}
          <QuickAction to="/holiday-reservations" icon={Palmtree} tone="sage" title="Vacances scolaires" description="Maternelle et primaire" />
          <QuickAction to="/teenholiday-reservations" icon={Users} tone="peach" title="Club Ado" description="Collégiens (et CM2 l'été selon la période)" />
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Enfants */}
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1 space-y-0">
            <CardTitle className="flex items-center gap-2">
              <Baby className="h-4 w-4 text-primary-ink" strokeWidth={1.75} aria-hidden="true" />
              Mes enfants
            </CardTitle>
            <Button asChild variant="link" size="sm" className="px-0">
              <Link to="/children">Gérer</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {children.isLoading ? (
              <LoadingState rows={2} />
            ) : children.isError ? (
              <ErrorState onRetry={() => children.refetch()} />
            ) : (children.data ?? []).length === 0 ? (
              <EmptyState
                compact
                icon={Baby}
                title="Aucun enfant enregistré"
                description="Ajoutez vos enfants pour pouvoir réserver."
                action={
                  <Button asChild size="sm">
                    <Link to="/children">Ajouter un enfant</Link>
                  </Button>
                }
              />
            ) : (
              <ul className="space-y-2">
                {children.data!.map((c) => (
                  <li key={c.id} className="flex items-center gap-3">
                    <InitialsAvatar name={`${c.first_name} ${c.last_name}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{c.first_name} {c.last_name}</p>
                      <p className="text-xs text-muted-foreground">Classe : {c.school_class}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Liste d'attente */}
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1 space-y-0">
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary-ink" strokeWidth={1.75} aria-hidden="true" />
              Liste d'attente
            </CardTitle>
            <Button asChild variant="link" size="sm" className="px-0">
              <Link to="/waitlist">Voir</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {waitlist.isLoading ? (
              <LoadingState rows={2} />
            ) : waitlist.isError ? (
              <ErrorState onRetry={() => waitlist.refetch()} />
            ) : waiting.length === 0 ? (
              <EmptyState
                compact
                icon={Clock}
                title="Aucune inscription en attente"
                description="Si un jour est complet, vous pourrez y inscrire votre enfant au moment de réserver."
              />
            ) : (
              <ul className="space-y-2">
                {waiting.slice(0, 4).map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="min-w-0">
                      <span className="block font-semibold truncate">{w.child_first_name}</span>
                      <span className="block text-muted-foreground capitalize-first">{fmtDay(w.date)}</span>
                    </span>
                    <StatusBadge status="waiting" label={`Position ${w.position}`} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1 space-y-0">
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary-ink" strokeWidth={1.75} aria-hidden="true" />
              Notifications
              {unreadCount > 0 && <span className="rounded-md bg-primary px-1.5 text-xs font-semibold leading-5 text-primary-foreground">{unreadCount}</span>}
            </CardTitle>
            <Button asChild variant="link" size="sm" className="px-0">
              <Link to="/notifications">Tout voir</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {notifLoading ? (
              <LoadingState rows={2} />
            ) : notifications.length === 0 ? (
              <EmptyState compact icon={Bell} title="Aucune notification" description="Les messages importants du centre apparaîtront ici." />
            ) : (
              <ul className="space-y-2">
                {notifications.slice(0, 3).map((n) => (
                  <li key={n.id} className={cn("rounded-lg border px-3 py-2 text-[13px]", !n.read_at ? "border-primary-light/60 bg-primary-subtle/50" : "border-border bg-surface/60")}>
                    <p className="font-semibold">{n.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: fr })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Périodes */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palmtree className="h-4 w-4 text-primary-ink" strokeWidth={1.75} aria-hidden="true" />
              Périodes de réservation
            </CardTitle>
          </CardHeader>
          <CardContent>
            {periods.isLoading ? (
              <LoadingState rows={2} />
            ) : periods.isError ? (
              <ErrorState onRetry={() => periods.refetch()} />
            ) : (
              <ul className="divide-y divide-border text-[13px] [&>li]:py-2 [&>li:first-child]:pt-0 [&>li:last-child]:pb-0">
                {canWednesday && (
                  <li className="flex items-center justify-between gap-2">
                    <span>
                      <span className="block font-semibold">Mercredis</span>
                      <span className="block text-muted-foreground">
                        {periods.data!.wednesdayCount > 0
                          ? `Prochain : ${fmtDay(periods.data!.nextWednesday!)}`
                          : "Aucun mercredi programmé"}
                      </span>
                    </span>
                    <StatusBadge
                      status={periods.data!.wednesdayCount > 0 ? "confirmed" : "closed"}
                      label={periods.data!.wednesdayCount > 0 ? `${periods.data!.wednesdayCount} ouverts` : "Aucun"}
                    />
                  </li>
                )}
                {periods.data!.periods.length === 0 ? (
                  <li className="text-muted-foreground">Aucune période de vacances programmée.</li>
                ) : (
                  periods.data!.periods.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block font-semibold truncate">{p.name}</span>
                        <span className="block text-muted-foreground">
                          du {format(parseDay(p.start_date), "d MMM", { locale: fr })} au {format(parseDay(p.end_date), "d MMM yyyy", { locale: fr })}
                        </span>
                      </span>
                      {bookingClosed || bookingNotOpen ? (
                        <StatusBadge status="closed" label={bookingNotOpen ? "Bientôt" : "Clôturé"} />
                      ) : (
                        <StatusBadge status="confirmed" label="Ouvert" />
                      )}
                    </li>
                  ))
                )}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
