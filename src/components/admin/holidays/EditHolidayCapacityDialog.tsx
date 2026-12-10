import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Tables } from "@/integrations/supabase/types";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type HolidayPeriod = Tables<"available_holiday_periods">;

interface EditHolidayCapacityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  holiday: HolidayPeriod;
  hasReservations: boolean;
  onSuccess?: () => void;
}

const FIELDS = [
  { key: "max_participants_kindergarten", label: "Maternelle" },
  { key: "max_participants_primary", label: "Élémentaire" },
  { key: "max_participants_teen", label: "Adolescents" },
] as const;

type FieldKey = (typeof FIELDS)[number]["key"];

/**
 * Modification des capacités d'une période de vacances, autorisée même s'il y a
 * déjà des réservations. Les réservations existantes ne sont jamais supprimées :
 * une capacité réduite bloque seulement les nouvelles réservations, et une
 * capacité augmentée attribue automatiquement les places à la liste d'attente.
 */
export const EditHolidayCapacityDialog = ({ open, onOpenChange, holiday, hasReservations, onSuccess }: EditHolidayCapacityDialogProps) => {
  const qc = useQueryClient();
  const [values, setValues] = useState<Record<FieldKey, string>>({
    max_participants_kindergarten: "",
    max_participants_primary: "",
    max_participants_teen: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setValues({
        max_participants_kindergarten: String(holiday.max_participants_kindergarten),
        max_participants_primary: String(holiday.max_participants_primary),
        max_participants_teen: String(holiday.max_participants_teen),
      });
    }
  }, [open, holiday]);

  const parsed = Object.fromEntries(FIELDS.map((f) => [f.key, Number(values[f.key])])) as Record<FieldKey, number>;
  const valid = FIELDS.every((f) => values[f.key] !== "" && Number.isInteger(parsed[f.key]) && parsed[f.key] >= 0);
  const lowered = FIELDS.some((f) => valid && parsed[f.key] < holiday[f.key]);
  const changed = FIELDS.some((f) => parsed[f.key] !== holiday[f.key]);

  const save = async () => {
    if (!valid || !changed) return;
    setSaving(true);
    const { error } = await supabase.from("available_holiday_periods").update(parsed).eq("id", holiday.id);
    setSaving(false);
    if (error) {
      toast.error("Impossible de modifier les capacités : " + error.message);
      return;
    }
    toast.success("Capacités mises à jour.");
    qc.invalidateQueries({ queryKey: ["available_holiday_periods"] });
    qc.invalidateQueries({ queryKey: ["holidaySpots"] });
    onSuccess?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Capacités — {holiday.name}</DialogTitle>
          <DialogDescription>Nombre maximum d'enfants accueillis par jour, pour chaque groupe.</DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            {FIELDS.map((f) => (
              <div key={f.key} className="space-y-1.5">
                <Label htmlFor={`cap-${f.key}`}>{f.label}</Label>
                <Input
                  id={`cap-${f.key}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  value={values[f.key]}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">Actuellement : {holiday[f.key]}</p>
              </div>
            ))}
          </div>

          {hasReservations && (
            <p className="text-[13px] text-muted-foreground">
              Des réservations existent déjà : elles sont conservées. Si vous augmentez une capacité, les enfants en liste
              d'attente reçoivent automatiquement les nouvelles places.
            </p>
          )}
          {lowered && (
            <p className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-[13px] text-warning">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Capacité réduite : aucune réservation existante n'est annulée. Si un jour dépasse déjà la nouvelle capacité,
              il sera simplement complet pour les nouvelles réservations.
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Annuler
            </Button>
            <Button type="submit" loading={saving} disabled={!valid || !changed}>
              Enregistrer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
