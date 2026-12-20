import { useCallback, useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Tables } from "@/integrations/supabase/types";
import { useOrderedHolidayPeriods } from "./useOrderedHolidayPeriods";
import { useSchoolClassCategories } from "./useSchoolClassCategories";

type HolidayPeriod = Tables<"available_holiday_periods">;
type Child = Tables<"children">;

/** Suite proposée dans la fenêtre de confirmation d'une réservation de vacances. */
export interface NextBookingOffer {
  kind: "period" | "child";
  /** « Période suivante : Hiver semaine 2 » / « Enfant suivant : Hugo Martin » */
  title: string;
  detail: string;
  actionLabel: string;
  onAction: () => void;
}

// Début d'été : les CM2 s'inscrivent au Club Ado (même règle que le choix de l'enfant)
const CM2_TEEN_SUMMER = ["ETE-01", "ETE-02", "ETE-03", "ETE-04"];

const periodRange = (p: HolidayPeriod) =>
  `du ${format(new Date(p.start_date), "d MMMM", { locale: fr })} au ${format(new Date(p.end_date), "d MMMM yyyy", { locale: fr })}`;

interface Params {
  holidayPeriods: HolidayPeriod[] | null | undefined;
  selectedPeriod: string | null;
  selectedChild: string | null;
  /** Enfants de la famille (ordre d'affichage recalculé ici) */
  children: Child[] | null | undefined;
  /** Club Ado : périodes et enfants adolescents */
  teen: boolean;
  /** Proposer l'enfant suivant (désactivé côté admin : liste de toutes les familles) */
  offerChildren: boolean;
  succeeded: boolean;
  setSelectedPeriod: (id: string) => void;
  setSelectedChild: (id: string) => void;
  clearDates: () => void;
  closeDialog: () => void;
}

/**
 * Après une réservation : propose la période suivante pour le même enfant ;
 * après la dernière période, propose l'enfant suivant de la famille (2e, 3e…)
 * à partir de la première période où il peut être inscrit.
 */
export const useNextBookingOffer = ({
  holidayPeriods, selectedPeriod, selectedChild, children, teen, offerChildren, succeeded,
  setSelectedPeriod, setSelectedChild, clearDates, closeDialog,
}: Params): NextBookingOffer | null => {
  const { periods } = useOrderedHolidayPeriods(holidayPeriods, teen);
  const { getClassCategorySync } = useSchoolClassCategories();

  // Enfants déjà réservés pendant cette visite : on ne les repropose pas
  const [bookedChildren, setBookedChildren] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (succeeded && selectedChild) {
      setBookedChildren((prev) => (prev.has(selectedChild) ? prev : new Set(prev).add(selectedChild)));
    }
  }, [succeeded, selectedChild]);

  const nextPeriod = useMemo(() => {
    if (!periods || !selectedPeriod) return null;
    const index = periods.findIndex((p) => p.id === selectedPeriod);
    return index >= 0 ? periods[index + 1] ?? null : null;
  }, [periods, selectedPeriod]);

  const isEligible = useCallback(
    (child: Child, period: HolidayPeriod) => {
      if (!child.school_class) return false;
      const category = getClassCategorySync(child.school_class, period.id);
      if (teen) return category === "adolescent";
      if (category === "aucune" || category === "adolescent") return false;
      return !(child.school_class.trim().toUpperCase() === "CM2" && CM2_TEEN_SUMMER.includes(period.name));
    },
    [getClassCategorySync, teen],
  );

  const nextChild = useMemo(() => {
    if (!offerChildren || nextPeriod || !selectedChild || !periods?.length || !children?.length) return null;
    // Même ordre que le choix de l'enfant (nom de famille)
    const sorted = [...children].sort((a, b) => a.last_name.localeCompare(b.last_name, "fr", { sensitivity: "base" }));
    const start = sorted.findIndex((c) => c.id === selectedChild);
    if (start < 0) return null;
    for (let k = 1; k < sorted.length; k++) {
      const child = sorted[(start + k) % sorted.length];
      if (bookedChildren.has(child.id)) continue;
      const period = periods.find((p) => isEligible(child, p));
      if (period) return { child, period };
    }
    return null;
  }, [offerChildren, nextPeriod, selectedChild, periods, children, bookedChildren, isEligible]);

  if (nextPeriod) {
    return {
      kind: "period",
      title: `Période suivante : ${nextPeriod.name}`,
      detail: periodRange(nextPeriod),
      actionLabel: "Réserver la période suivante",
      onAction: () => {
        closeDialog();
        clearDates();
        setSelectedPeriod(nextPeriod.id);
      },
    };
  }

  if (nextChild) {
    const { child, period } = nextChild;
    return {
      kind: "child",
      title: `Enfant suivant : ${child.first_name} ${child.last_name}`,
      detail: `${period.name} · ${periodRange(period)}`,
      actionLabel: `Réserver pour ${child.first_name}`,
      onAction: () => {
        closeDialog();
        clearDates();
        setSelectedPeriod(period.id);
        setSelectedChild(child.id);
      },
    };
  }

  return null;
};
