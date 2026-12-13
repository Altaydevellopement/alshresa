import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { canCancelWednesday, formatCancelDeadline } from "@/lib/wednesdayCancel";
import { cn } from "@/lib/utils";

interface CancelWednesdayButtonProps {
  reservationId: string;
  /** Date du mercredi (yyyy-MM-dd) */
  day: string;
  childFirstName: string;
  onCancelled?: () => void;
  className?: string;
  /** Affiche aussi la date limite sous le bouton */
  showDeadline?: boolean;
}

/**
 * Annulation d'un mercredi par la famille, avec confirmation.
 * Après le délai (mardi 18 h, 8 jours avant), le bouton laisse place à un message.
 */
export const CancelWednesdayButton = ({
  reservationId, day, childFirstName, onCancelled, className, showDeadline = true,
}: CancelWednesdayButtonProps) => {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const allowed = canCancelWednesday(day);
  const [y, m, d] = day.split("-").map(Number);
  const dayLabel = format(new Date(y, m - 1, d), "EEEE d MMMM", { locale: fr });

  if (!allowed) {
    return showDeadline ? (
      <span className={cn("text-[11px] text-muted-foreground", className)}>Annulation : contactez l'accueil</span>
    ) : null;
  }

  const confirm = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("cancel_wednesday_reservation", { p_reservation_id: reservationId });
    setBusy(false);
    setOpen(false);
    const status = (data as { status?: string } | null)?.status;
    if (error || !status) {
      console.error("cancel_wednesday_reservation:", error);
      const missing = error?.code === "PGRST202" || /could not find the function/i.test(error?.message ?? "");
      toast.error(
        missing
          ? "L'annulation en ligne n'est pas encore activée : merci de contacter l'accueil."
          : "L'annulation n'a pas pu être enregistrée. Réessayez ou contactez l'accueil.",
        // Détail technique affiché en petit pour faciliter le diagnostic
        { description: error ? `${error.code ?? ""} ${error.message}`.trim() : "Réponse inattendue du serveur" },
      );
      return;
    }
    if (status === "too_late") {
      toast.error("Le délai d'annulation est dépassé : merci de contacter l'accueil.");
    } else if (status === "not_found") {
      toast.info("Cette réservation n'existe plus.");
    } else {
      toast.success(`Mercredi annulé pour ${childFirstName}. Le secrétariat a été prévenu.`);
    }
    // Rafraîchit les listes de réservations, les places et les notifications
    for (const key of ["wednesday_reservations", "wednesdayReservations", "family-reservations", "available_wednesdays", "notifications", "reservations"]) {
      qc.invalidateQueries({ queryKey: [key] });
    }
    onCancelled?.();
  };

  return (
    <div className={cn("flex flex-col items-end gap-0.5", className)}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 gap-1 px-2 text-[11px] font-semibold text-destructive hover:bg-destructive-soft hover:text-destructive"
        onClick={() => setOpen(true)}
        aria-label={`Annuler le mercredi ${dayLabel} pour ${childFirstName}`}
      >
        <Trash2 className="!size-4 text-destructive" aria-hidden="true" />
        Annuler
      </Button>
      {showDeadline && (
        <span className="text-[11px] text-muted-foreground">jusqu'au {formatCancelDeadline(day)}</span>
      )}

      <AlertDialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Annuler ce mercredi ?</AlertDialogTitle>
            <AlertDialogDescription>
              La réservation de {childFirstName} pour le {dayLabel} sera annulée et le secrétariat sera prévenu
              par email. Si un autre enfant attend une place, elle lui sera attribuée : cette annulation est définitive.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Garder la réservation</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              className="border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                confirm();
              }}
            >
              {busy ? "Annulation…" : "Annuler le mercredi"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
