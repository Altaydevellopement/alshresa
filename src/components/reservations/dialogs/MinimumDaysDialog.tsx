
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

interface MinimumDaysDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const MinimumDaysDialog = ({
  open,
  onOpenChange,
}: MinimumDaysDialogProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Sélection minimum requise
          </DialogTitle>
        </DialogHeader>
        <div className="py-4">
          <p className="text-sm text-foreground">
            Veuillez sélectionner au moins 3 jours par semaine pour valider votre réservation.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Si moins de 3 journées sont encore disponibles dans une semaine (journées complètes ou jour férié),
            vous pouvez réserver une seule journée ou toutes celles qui restent.
          </p>
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>
            D'accord
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
