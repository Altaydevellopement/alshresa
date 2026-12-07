import { Link } from "react-router-dom";
import { BookOpen, Theater, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/design";
import { FestivalProgramme } from "@/components/festival/FestivalProgramme";
import { useFamilyPeople, useFestivalProgramVisible, useMyFestivalReservations } from "@/hooks/festival/useFestivalPublic";
import { asShowState, formatShowDate, KIND_LABEL, SHOW_STATE_LABEL } from "@/lib/festival/format";
import { cn } from "@/lib/utils";

type SpectatorJson = { first_name: string; last_name: string; kind: "adult" | "child" };

/** Festival dans l'espace familles : réservations de la famille + programme. */
const FamilyFestival = () => {
  const family = useFamilyPeople(true);
  const mine = useMyFestivalReservations(true);
  const reservations = mine.data ?? [];
  const { data: programVisible } = useFestivalProgramVisible();

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Theater}
        title="Festival"
        description="Réservez des places pour les spectacles en choisissant les membres de votre famille dans la liste, ou en saisissant d'autres noms."
        actions={
          programVisible && (
            <Button asChild variant="outline">
              <Link to="/festivalprogram">
                <BookOpen aria-hidden="true" />
                Feuilleter le programme
              </Link>
            </Button>
          )
        }
      />

      {reservations.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Ticket className="h-4 w-4 text-primary" aria-hidden="true" /> Mes réservations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border/70">
              {reservations.map((r) => {
                const state = asShowState(r.show_state);
                const spectators = (Array.isArray(r.spectators) ? r.spectators : []) as SpectatorJson[];
                return (
                  <li key={r.reservation_id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-[13px]">
                    <div className="min-w-0">
                      <p className={cn("font-semibold", state === "cancelled" && "line-through")}>{r.show_title}</p>
                      <p className="capitalize-first text-muted-foreground">{formatShowDate(r.starts_at)} · {r.venue}</p>
                      <p className="mt-0.5 text-foreground-secondary">
                        {spectators.map((s) => `${s.first_name} ${s.last_name} (${KIND_LABEL[s.kind]})`).join(", ")}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="font-mono text-[12px] font-semibold text-primary-ink">{r.reservation_number}</span>
                      {(state === "cancelled" || state === "past") && (
                        <span className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-semibold", state === "cancelled" ? "bg-warning-soft text-warning" : "bg-surface text-foreground-secondary")}>
                          {state === "cancelled" ? "Spectacle annulé" : SHOW_STATE_LABEL[state]}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-[12px] text-muted-foreground">Pour modifier ou annuler une réservation, contactez le secrétariat.</p>
          </CardContent>
        </Card>
      )}

      <FestivalProgramme mode="family" defaults={family.data?.defaults} people={family.data?.people} />
    </div>
  );
};

export default FamilyFestival;
