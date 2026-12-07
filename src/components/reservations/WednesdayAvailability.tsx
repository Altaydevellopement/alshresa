import { WednesdayWithCounts } from "@/hooks/useAvailableWednesdays";
interface WednesdayAvailabilityProps {
  wednesday: WednesdayWithCounts;
  isDisabled: boolean;
  isReserved: boolean;
}
export const WednesdayAvailability = ({
  wednesday,
  isDisabled,
  isReserved
}: WednesdayAvailabilityProps) => {
  if (isDisabled) {
    return <span className="text-muted-foreground">
        {isReserved ? "(Déjà réservé)" : "Complet"}
      </span>;
  }
  return <div className="space-y-0.5">
      <span className="block text-foreground-secondary">
        Maternelles : {wednesday.max_participants_kindergarten - wednesday.kindergartenReservations} places restantes
      </span>
      <span className="block text-foreground-secondary">
        Élémentaires : {wednesday.max_participants_primary - wednesday.primaryReservations} places restantes
      </span>
    </div>;
};