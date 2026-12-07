import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { ChevronRight } from "lucide-react";
import type { IllustratedIconName } from "@/assets/icons";
import { IllustratedIcon } from "@/components/ui/IllustratedIcon";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState, PageHeader, StatCard } from "@/components/design";
import { parseDay, todayKey } from "@/hooks/family/useFamilyReservations";
import { cn } from "@/lib/utils";
import { FestivalDashboardCard } from "@/components/festival/admin/FestivalDashboardCard";

const count = async (query: PromiseLike<{ count: number | null; error: unknown }>) => {
  const { count: c, error } = await query;
  if (error) throw error;
  return c ?? 0;
};

/** Indicateurs du tableau de bord : uniquement des comptages réels. */
const useAdminStats = () =>
  useQuery({
    queryKey: ["admin-dashboard-stats"],
    queryFn: async () => {
      const today = todayKey();
      const [wed, hol, children, families, waiting] = await Promise.all([
        count(
          supabase
            .from("wednesday_reservations")
            .select("id, available_wednesdays!wednesday_reservations_wednesday_id_fkey!inner(date)", { count: "exact", head: true })
            .eq("status", "confirmed")
            .gte("available_wednesdays.date", today),
        ),
        count(
          supabase
            .from("holiday_reservations")
            .select("id", { count: "exact", head: true })
            .eq("status", "confirmed")
            .gte("reservation_date", today),
        ),
        count(supabase.from("children").select("id", { count: "exact", head: true })),
        count(supabase.from("profiles").select("id", { count: "exact", head: true })),
        count(
          supabase
            .from("waitlist_entries")
            .select("id", { count: "exact", head: true })
            .eq("status", "waiting")
            .gte("date", today),
        ),
      ]);
      return { wed, hol, children, families, waiting };
    },
  });

/** Places du prochain mercredi, par groupe (fonctions SQL existantes). */
const useNextWednesday = () =>
  useQuery({
    queryKey: ["admin-next-wednesday"],
    queryFn: async () => {
      const { data: w, error } = await supabase
        .from("available_wednesdays")
        .select("id, date, max_participants_kindergarten, max_participants_primary")
        .gte("date", todayKey())
        .order("date")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!w) return null;
      const [k, p] = await Promise.all([
        supabase.rpc("check_wednesday_spots_remaining", { wednesday_id: w.id, child_school_class: "MS" }),
        supabase.rpc("check_wednesday_spots_remaining", { wednesday_id: w.id, child_school_class: "CP" }),
      ]);
      if (k.error) throw k.error;
      if (p.error) throw p.error;
      return {
        date: w.date,
        groups: [
          { label: "Maternelle", capacity: w.max_participants_kindergarten, left: k.data ?? 0 },
          { label: "Primaire", capacity: w.max_participants_primary, left: p.data ?? 0 },
        ],
      };
    },
  });

/** Prochaines inscriptions en liste d'attente. */
const useWaitingPreview = () =>
  useQuery({
    queryKey: ["waitlist", "admin-preview"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_waitlist", { p_include_past: false });
      if (error) throw error;
      return (data ?? []).filter((r) => r.status === "waiting").slice(0, 5);
    },
  });

const QUICK: { to: string; icon: IllustratedIconName; label: string }[] = [
  { to: "/admin/wednesdayreservations", icon: "wednesday", label: "Réservations mercredis" },
  { to: "/admin/holidayreservations", icon: "holidays", label: "Réservations vacances" },
  { to: "/admin/listeattente#ajout", icon: "waitlist", label: "Ajouter en liste d'attente" },
  { to: "/admin/spots/wednesday", icon: "capacity", label: "Places mercredis" },
  { to: "/admin/spots/holiday", icon: "capacity", label: "Places vacances" },
  { to: "/admin/festival", icon: "stage", label: "Festival — spectacles" },
  { to: "/admin/festival/reservations", icon: "ticket", label: "Festival — réservations" },
  { to: "/admin/festival/storage", icon: "storage", label: "Festival — stockage" },
  { to: "/admin/notifications", icon: "megaphone", label: "Notifications" },
  { to: "/admin/authorized-emails", icon: "email", label: "Emails autorisés" },
];

/** Titre de carte compact avec pictogramme et lien. */
const PanelTitle = ({ icon, title, link }: { icon: IllustratedIconName; title: string; link?: { to: string; label: string } }) => (
  <CardHeader className="flex-row items-center justify-between space-y-0 px-4 pb-2 pt-3.5 md:px-4 md:pt-3.5">
    <CardTitle className="flex items-center gap-2 text-[15px]">
      <IllustratedIcon name={icon} size={24} />
      {title}
    </CardTitle>
    {link && (
      <Button asChild variant="link" size="sm" className="px-0">
        <Link to={link.to}>{link.label}</Link>
      </Button>
    )}
  </CardHeader>
);

const AdminDashboard = () => {
  const stats = useAdminStats();
  const next = useNextWednesday();
  const waiting = useWaitingPreview();
  const s = stats.data;

  return (
    <div className="space-y-5">
      <PageHeader
        picto="dashboard"
        eyebrow="Administration"
        title="Tableau de bord"
        description={<span className="capitalize-first inline-block">{`Situation au ${format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}.`}</span>}
      />

      <section aria-label="Indicateurs" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Mercredis réservés" value={s?.wed} scope="Confirmées, à partir d'aujourd'hui" picto="wednesday" tone="azure" loading={stats.isLoading} error={stats.isError} href="/admin/wednesdayreservations" />
        <StatCard label="Journées vacances réservées" value={s?.hol} scope="Vacances + Club Ado, à venir" picto="holidays" tone="sun" loading={stats.isLoading} error={stats.isError} href="/admin/holidayreservations" />
        <StatCard label="En liste d'attente" value={s?.waiting} scope="Inscriptions actives, dates à venir" picto="waitlist" tone="apricot" loading={stats.isLoading} error={stats.isError} href="/admin/listeattente" />
        <StatCard label="Enfants inscrits" value={s?.children} scope="Fiches enfants enregistrées" picto="children" tone="mint" loading={stats.isLoading} error={stats.isError} href="/admin/children" />
        <StatCard label="Familles" value={s?.families} scope="Comptes parents créés" picto="families" tone="coral" loading={stats.isLoading} error={stats.isError} href="/admin/profiles" />
      </section>

      <div className="grid gap-4 lg:grid-cols-3 lg:items-start">
        <Card>
          <PanelTitle icon="capacity" title="Prochain mercredi" link={{ to: "/admin/spots/wednesday", label: "Détail" }} />
          <CardContent className="px-4 pb-4 md:px-4 md:pb-4">
            {next.isLoading ? (
              <LoadingState rows={2} />
            ) : next.isError ? (
              <ErrorState onRetry={() => next.refetch()} />
            ) : !next.data ? (
              <EmptyState compact picto="wednesday" title="Aucun mercredi programmé" />
            ) : (
              <div className="space-y-3.5">
                <p className="text-[13px] font-semibold capitalize-first">{format(parseDay(next.data.date), "EEEE d MMMM yyyy", { locale: fr })}</p>
                {next.data.groups.map((g) => {
                  const used = Math.max(g.capacity - g.left, 0);
                  const pct = g.capacity > 0 ? Math.round((used / g.capacity) * 100) : 0;
                  return (
                    <div key={g.label}>
                      <div className="mb-1 flex justify-between text-[13px]">
                        <span className="font-semibold">{g.label}</span>
                        <span className="text-muted-foreground tabular-nums">
                          {g.left} place{g.left > 1 ? "s" : ""} libre{g.left > 1 ? "s" : ""} / {g.capacity}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuemin={0} aria-valuemax={g.capacity} aria-valuenow={used} aria-label={`${g.label} : ${used} réservées sur ${g.capacity}`}>
                        <div className={cn("h-full rounded-full", pct >= 100 ? "bg-destructive" : pct >= 80 ? "bg-sun" : "bg-mint-ink")} style={{ width: `${Math.min(pct, 100)}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <PanelTitle icon="waitlist" title="Liste d'attente" link={{ to: "/admin/listeattente", label: "Gérer" }} />
          <CardContent className="px-4 pb-4 md:px-4 md:pb-4">
            {waiting.isLoading ? (
              <LoadingState rows={3} />
            ) : waiting.isError ? (
              <ErrorState onRetry={() => waiting.refetch()} />
            ) : (waiting.data ?? []).length === 0 ? (
              <EmptyState compact picto="waitlist" title="Aucune inscription en attente" />
            ) : (
              <ul className="divide-y divide-border text-[13px]">
                {waiting.data!.map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{w.child_first_name} {w.child_last_name}</span>
                      <span className="block text-xs capitalize-first text-muted-foreground">
                        {format(parseDay(w.date), "EEE d MMM", { locale: fr })} · {w.kind === "wednesday" ? "Mercredi" : "Vacances"}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-sm bg-apricot-soft px-1.5 py-0.5 text-xs font-bold text-apricot-ink">n° {w.position}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <PanelTitle icon="clipboard" title="Accès rapides" />
          <CardContent className="px-2 pb-2 md:px-2 md:pb-2">
            <ul className="grid grid-cols-1 gap-px sm:grid-cols-2 lg:grid-cols-1">
              {QUICK.map(({ to, icon, label }) => (
                <li key={to}>
                  <Link
                    to={to}
                    className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] font-semibold text-foreground hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <IllustratedIcon name={icon} size={22} className="transition-transform duration-200 ease-soft motion-safe:group-hover:scale-110" />
                    {label}
                    <ChevronRight className="ml-auto h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <FestivalDashboardCard />
    </div>
  );
};

export default AdminDashboard;
