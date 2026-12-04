import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Baby, Bell, Calendar, CalendarCheck, ChevronRight, Clock, Palmtree, Users, Info,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EmptyState, ErrorState, InitialsAvatar, LoadingState, StatusBadge } from "@/components/design";
import { useFamilyProfile } from "@/components/layout/useFamilyProfile";
import { useNotifications } from "@/hooks/notifications/useNotifications";
import {
  parseDay, todayKey, useFamilyChildren, useFamilyReservations, type FamilyReservation,
} from "@/hooks/family/useFamilyReservations";
import { cn } from "@/lib/utils";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { PushToggle } from "@/components/pwa/PushToggle";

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

const MAX_DAYS = 8;

/** Prochaines journées réservées d'un enfant (ou de toute la famille) */
const UpcomingCard = ({ title, items, childName }: { title: string; items: FamilyReservation[]; childName?: string }) => (
  <Card>
    <CardHeader className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1 space-y-0">
      <CardTitle className="flex min-w-0 items-center gap-2">
        {childName ? (
          <InitialsAvatar name={childName} className="h-7 w-7 text-[11px]" />
        ) : (
          <CalendarCheck className="h-4 w-4 text-primary-ink" strokeWidth={1.75} aria-hidden="true" />
        )}
        <span className="truncate">{title}</span>
      </CardTitle>
      <span className="rounded-md bg-primary-subtle px-1.5 text-xs font-semibold leading-5 text-primary-ink">
        {items.length} journée{items.length > 1 ? "s" : ""}
      </span>
    </CardHeader>
    <CardContent>
      <ul className="divide-y divide-border text-[13px] [&>li]:py-2 [&>li:first-child]:pt-0 [&>li:last-child]:pb-0">
        {items.slice(0, MAX_DAYS).map((r) => (
          <li key={`${r.kind}-${r.id}`} className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              {/* Journées du mercredi en rouge pour les distinguer des vacances */}
              <span className={cn("block font-semibold capitalize-first", r.kind === "wednesday" ? "text-destructive" : "text-foreground")}>{fmtDay(r.date)}</span>
              <span className={cn("block text-xs", r.kind === "wednesday" ? "text-destructive" : "text-muted-foreground")}>
                {r.kind === "wednesday" ? "Mercredi" : r.periodName ? `Vacances · ${r.periodName}` : "Vacances"}
              </span>
            </span>
            {(r.earlyDropoff || r.withoutMeal) && (
              <span className="flex shrink-0 flex-wrap justify-end gap-1">
                {r.earlyDropoff && (
                  <span className="rounded-md bg-primary-subtle px-1.5 py-px text-[11px] font-medium text-primary-ink">Avant 8h30</span>
                )}
                {r.withoutMeal && (
                  <span className="rounded-md bg-surface px-1.5 py-px text-[11px] font-medium text-foreground-secondary">Sans repas</span>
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

      <PushToggle variant="banner" />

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

      {/* Prochaines réservations : un panneau par enfant s'il y en a plusieurs */}
      <section aria-labelledby="upcoming-title" className="space-y-2.5">
        <h2 id="upcoming-title" className="text-base font-semibold">Prochaines réservations</h2>
        {reservations.isLoading ? (
          <LoadingState rows={2} />
        ) : reservations.isError ? (
          <Card><ErrorState onRetry={() => reservations.refetch()} /></Card>
        ) : groups.length === 0 ? (
          <Card>
            <EmptyState
              compact
              icon={CalendarCheck}
              title="Aucune journée réservée à venir"
              description="Vos prochaines journées réservées apparaîtront ici."
            />
          </Card>
        ) : groups.length === 1 ? (
          <UpcomingCard title={groups[0].name} childName={groups[0].name} items={groups[0].items} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {groups.map((g) => (
              <UpcomingCard key={g.id} title={g.name} childName={g.name} items={g.items} />
            ))}
          </div>
        )}
      </section>

      <div className={cn("grid gap-4 md:grid-cols-2", waiting.length > 0 && "xl:grid-cols-3")}>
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

        {/* Liste d'attente : affichée seulement si un enfant y est inscrit */}
        {waiting.length > 0 && (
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
            </CardContent>
          </Card>
        )}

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

      </div>
    </div>
  );
};

export default Dashboard;
