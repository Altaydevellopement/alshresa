import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { IllustratedIcon } from "@/components/ui/IllustratedIcon";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState } from "@/components/design";
import { fetchAdminShows, festivalKeys } from "@/lib/festival/api";
import { asShowState, formatShowDateShort } from "@/lib/festival/format";
import { FillGauge, ShowStateBadge, Thumb } from "./ui";

/** Accès rapide Festival du tableau de bord : prochains spectacles et remplissage. */
export const FestivalDashboardCard = () => {
  const shows = useQuery({ queryKey: festivalKeys.adminShows, queryFn: fetchAdminShows });
  const upcoming = (shows.data ?? [])
    .filter((s) => !s.archived_at && new Date(s.starts_at) > new Date())
    .slice(0, 4);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2">
          <IllustratedIcon name="festival" size={24} />
          Festival
        </CardTitle>
        <div className="flex items-center gap-3">
          <Button asChild variant="link" size="sm" className="px-0">
            <Link to="/admin/festival/reservations">Réservations</Link>
          </Button>
          <Button asChild variant="link" size="sm" className="px-0">
            <Link to="/admin/festival">Spectacles</Link>
          </Button>
          <Button asChild variant="link" size="sm" className="px-0">
            <Link to="/admin/festival/programme">Programme papier</Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {shows.isLoading ? (
          <LoadingState rows={2} />
        ) : shows.isError ? (
          <ErrorState onRetry={() => void shows.refetch()} />
        ) : upcoming.length === 0 ? (
          <EmptyState
            compact
            picto="stage"
            title="Aucun spectacle à venir"
            action={
              <Button asChild variant="outline" className="h-[30px] rounded-md px-2.5 text-[13px] md:h-[30px]">
                <Link to="/admin/festival"><Plus aria-hidden="true" /> Créer un spectacle</Link>
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-border/60">
            {upcoming.map((s) => (
              <li key={s.id}>
                <Link
                  to={`/admin/festival/reservations?show=${s.id}`}
                  className="flex items-center gap-3 rounded-md px-1 py-2 text-[13px] hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Thumb path={s.image_path} alt="" size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{s.title}</span>
                    <span className="block text-[12px] text-muted-foreground">{formatShowDateShort(s.starts_at)}</span>
                  </span>
                  <FillGauge booked={s.spectators} capacity={s.capacity} />
                  <span className="hidden sm:block"><ShowStateBadge state={asShowState(s.state)} /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};
