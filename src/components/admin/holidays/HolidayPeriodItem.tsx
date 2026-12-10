
import { Tables } from "@/integrations/supabase/types";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Trash2, School, CalendarOff, Users } from "lucide-react";
import { useState } from "react";
import EditHolidayClassMappings from "./EditHolidayClassMappings";
import ExcludedDatesManager from "./ExcludedDatesManager";
import { EditHolidayCapacityDialog } from "./EditHolidayCapacityDialog";

type HolidayPeriod = Tables<"available_holiday_periods">;

interface HolidayPeriodItemProps {
  holiday: HolidayPeriod;
  reservationCount?: number;
  onEdit: () => void;
  onDelete: () => void;
  onMappingChange?: () => void;
}

const HolidayPeriodItem = ({ 
  holiday, 
  reservationCount = 0, 
  onEdit, 
  onDelete,
  onMappingChange
}: HolidayPeriodItemProps) => {
  const [showClassMappings, setShowClassMappings] = useState(false);
  const [showExcludedDates, setShowExcludedDates] = useState(false);
  const [showCapacity, setShowCapacity] = useState(false);
  const startDate = new Date(holiday.start_date);
  const endDate = new Date(holiday.end_date);

  const hasReservations = reservationCount > 0;

  const handleMappingSuccess = () => {
    if (onMappingChange) onMappingChange();
  };

  return (
    <div className="rounded-lg border border-border bg-card p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="mb-0.5 text-sm font-semibold capitalize text-foreground">{holiday.name}</h3>
          <p className="text-xs text-muted-foreground mb-2">
            Du {format(startDate, "d MMMM yyyy", { locale: fr })} au{" "}
            {format(endDate, "d MMMM yyyy", { locale: fr })}
          </p>
          <div className="mb-2 flex flex-wrap gap-1.5">
            <Badge variant="outline" className="text-xs">Maternelle: {holiday.max_participants_kindergarten}</Badge>
            <Badge variant="outline" className="text-xs">Élémentaire: {holiday.max_participants_primary}</Badge>
            <Badge variant="outline" className="text-xs">Adolescents: {holiday.max_participants_teen}</Badge>
          </div>
          <div>
            {hasReservations ? (
              <Badge variant="secondary" className="text-xs">{reservationCount} réservation{reservationCount > 1 ? 's' : ''}</Badge>
            ) : (
              <span className="text-muted-foreground text-xs">Aucune réservation</span>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          {/* Toujours disponible, même s'il y a déjà des réservations */}
          <Button
            variant="outline"
            size="icon"
            onClick={() => setShowCapacity(true)}
            title="Modifier les capacités"
            aria-label={`Modifier les capacités de ${holiday.name}`}
          >
            <Users className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setShowExcludedDates(true)}
            title="Gérer les jours exclus (fériés, fermetures)"
          >
            <CalendarOff className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setShowClassMappings(true)}
            disabled={hasReservations}
            title={hasReservations ? "Impossible de configurer les classes (des réservations existent)" : "Configurer les classes"}
          >
            <School className="h-4 w-4" />
          </Button>
          <Button
            variant={hasReservations ? "outline" : "destructive"}
            size="icon"
            onClick={onDelete}
            disabled={hasReservations}
            title={hasReservations ? "Impossible de supprimer (des réservations existent)" : "Supprimer la période"}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <EditHolidayClassMappings
        open={showClassMappings}
        onOpenChange={setShowClassMappings}
        holiday={holiday}
        onSuccess={handleMappingSuccess}
      />

      <EditHolidayCapacityDialog
        open={showCapacity}
        onOpenChange={setShowCapacity}
        holiday={holiday}
        hasReservations={hasReservations}
        onSuccess={() => {
          handleMappingSuccess();
          onEdit();
        }}
      />

      <ExcludedDatesManager
        open={showExcludedDates}
        onOpenChange={setShowExcludedDates}
        holiday={holiday}
        onSuccess={handleMappingSuccess}
      />
    </div>
  );
};

export default HolidayPeriodItem;
