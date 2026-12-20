
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { ArrowRight, Palmtree } from "lucide-react";

interface NextPeriod {
  name: string;
  start_date: string;
  end_date: string;
}

interface SuccessReservationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  excludedFullDates?: Date[];
  /** Vacances : période suivante ouverte à la réservation, proposée en fin de réservation */
  nextPeriod?: NextPeriod | null;
  onBookNextPeriod?: () => void;
}

const periodRange = (p: NextPeriod) =>
  `du ${format(new Date(p.start_date), "d MMMM", { locale: fr })} au ${format(new Date(p.end_date), "d MMMM yyyy", { locale: fr })}`;

export const SuccessReservationDialog = ({
  open,
  onOpenChange,
  excludedFullDates = [],
  nextPeriod,
  onBookNextPeriod,
}: SuccessReservationDialogProps) => {
  const offerNext = !!nextPeriod && !!onBookNextPeriod;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Réservation confirmée</DialogTitle>
          <DialogDescription className="space-y-4">
            <p>
              Votre réservation a été enregistrée avec succès. Vous pouvez consulter ci-dessous l'ensemble des réservations pour vos enfants.
            </p>
            
            {excludedFullDates.length > 0 && (
              <div className="p-4 bg-warning-soft border border-warning/25 rounded-md">
                <p className="text-warning font-medium mb-2">
                  Dates non réservées (mercredis complets) :
                </p>
                <ul className="list-disc list-inside text-warning text-sm space-y-1">
                  {excludedFullDates.map((date, index) => (
                    <li key={index}>
                      {format(date, "EEEE d MMMM yyyy", { locale: fr })}
                    </li>
                  ))}
                </ul>
                <p className="text-warning text-sm mt-2">
                  Ces mercredis étaient complets. Si vous avez inscrit votre enfant sur liste d'attente, il sera réservé automatiquement dès qu'une place se libère et le secrétariat vous en informera.
                </p>
              </div>
            )}
            
            <p className="text-destructive font-medium">
              Merci de nous informer au plus tôt de toute absence de votre enfant afin d'attribuer la place à un enfant en liste d'attente.
            </p>
          </DialogDescription>
        </DialogHeader>
        {offerNext && (
          <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary-subtle/60 p-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-card text-primary-ink" aria-hidden="true">
              <Palmtree className="h-5 w-5" />
            </span>
            <div className="min-w-0 text-sm">
              <p className="font-semibold text-foreground">Période suivante : {nextPeriod.name}</p>
              <p className="text-muted-foreground">{periodRange(nextPeriod)}</p>
            </div>
          </div>
        )}
        <DialogFooter className="gap-2 sm:gap-2">
          {offerNext ? (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Fermer
              </Button>
              <Button onClick={onBookNextPeriod}>
                Réserver la période suivante
                <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
              </Button>
            </>
          ) : (
            <Button onClick={() => onOpenChange(false)}>
              Fermer
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
