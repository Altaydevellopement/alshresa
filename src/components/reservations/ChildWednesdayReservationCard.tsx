
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { WednesdayReservationWithChild } from "@/types/reservations";
import { Card } from "@/components/ui/card";
import { User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CancelWednesdayButton } from "./cancel/CancelWednesdayButton";

interface ChildWednesdayReservationCardProps {
  childName: string;
  schoolClass: string;
  reservations: WednesdayReservationWithChild[];
  onUpdate: () => void;
}

export const ChildWednesdayReservationCard = ({
  childName,
  schoolClass,
  reservations,
  onUpdate,
}: ChildWednesdayReservationCardProps) => {
  const sortReservations = (reservations: WednesdayReservationWithChild[]) => {
    return [...reservations].sort((a, b) => {
      const dateA = a.available_wednesdays?.date;
      const dateB = b.available_wednesdays?.date;
      
      if (!dateA || !dateB) return 0;
      return new Date(dateA).getTime() - new Date(dateB).getTime();
    });
  };

  return (
    <Card className="overflow-hidden border-border shadow-sm h-full">
      <div className="border-b border-border bg-hover p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 md:h-7 md:w-7 items-center justify-center rounded-full bg-card">
              <User className="h-3 w-3 md:h-3.5 md:w-3.5 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">{childName}</h3>
              <p className="text-[10px] md:text-xs text-muted-foreground">{schoolClass}</p>
            </div>
          </div>
          <Badge variant="coral" className="text-[11px]">
            {reservations.length} réservation{reservations.length > 1 ? 's' : ''}
          </Badge>
        </div>
      </div>
      <div className="divide-y divide-border bg-card">
        {sortReservations(reservations).map((reservation) => (
          <div key={reservation.id} className="flex items-start justify-between gap-3 p-3 transition-colors hover:bg-surface">
            <div className="flex min-w-0 flex-col">
            <span className="text-sm font-medium text-foreground">
              {format(
                new Date(`${reservation.available_wednesdays.date}T00:00:00`),
                "EEEE d MMMM yyyy",
                { locale: fr }
              )}
            </span>
            <div className="flex flex-wrap gap-2 mt-1">
              {reservation.without_meal && (
                <span className="text-xs bg-warning-soft px-2 py-0.5 rounded text-warning">
                  Sans repas
                </span>
              )}
              {reservation.early_dropoff && (
                <span className="text-xs bg-info-soft text-info px-2 py-0.5 rounded">
                  Accueil avant 8h30
                </span>
              )}
            </div>
            </div>
            <CancelWednesdayButton
              reservationId={reservation.id}
              day={reservation.available_wednesdays.date}
              childFirstName={childName.split(" ")[0]}
              onCancelled={onUpdate}
              className="shrink-0"
            />
          </div>
        ))}
      </div>
    </Card>
  );
};
