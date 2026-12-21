import { addDays, format, startOfWeek } from "date-fns";
import { supabase } from "@/integrations/supabase/client";

/**
 * Règle des vacances : 3 journées minimum par semaine.
 *
 * Exception : si, dans une semaine, moins de 3 journées sont encore réservables
 * (jours fériés / fermetures exclus, journées complètes pour le groupe de
 * l'enfant exclues), la famille peut réserver une seule journée ou toutes
 * celles qui restent.
 *
 * Les journées que l'enfant a déjà réservées dans la semaine comptent dans les 3.
 */
export interface WeekCheckInput {
  /** Journées cochées */
  selected: Date[];
  /** Jours fériés / fermetures (yyyy-MM-dd) */
  excluded: string[];
  /** Bornes de la période (yyyy-MM-dd) */
  periodStart: string;
  periodEnd: string;
  /** Journées complètes pour le groupe de l'enfant (yyyy-MM-dd) */
  fullDays: Set<string>;
  /** Journées déjà réservées par l'enfant (yyyy-MM-dd) */
  alreadyReserved: Set<string>;
}

const key = (d: Date) => format(d, "yyyy-MM-dd");

/** Jours ouvrés (lundi → vendredi) de la semaine, dans la période et hors fermetures */
export const openDaysOfWeek = (anyDay: Date, excluded: string[], periodStart: string, periodEnd: string) => {
  const monday = startOfWeek(anyDay, { weekStartsOn: 1 });
  return [0, 1, 2, 3, 4]
    .map((i) => key(addDays(monday, i)))
    .filter((d) => d >= periodStart && d <= periodEnd && !excluded.includes(d));
};

/**
 * Journées déjà réservées par l'enfant (yyyy-MM-dd), lues telles quelles dans
 * reservation_date. Ne pas repasser par un objet Date : à Paris (UTC+1), minuit
 * heure locale converti en ISO tombe la veille et décale toutes les journées.
 */
export const reservedDayKeys = (reservations: { reservation_date?: string | null }[] | null | undefined) =>
  new Set((reservations ?? []).map((r) => (r.reservation_date ?? "").slice(0, 10)).filter(Boolean));

/** Renvoie true si chaque semaine concernée respecte la règle (avec l'exception ci-dessus). */
export const checkHolidayWeeks = ({ selected, excluded, periodStart, periodEnd, fullDays, alreadyReserved }: WeekCheckInput) => {
  if (selected.length === 0) return false;
  const weeks = new Map<string, Date[]>();
  for (const d of selected) {
    const w = key(startOfWeek(d, { weekStartsOn: 1 }));
    weeks.set(w, [...(weeks.get(w) ?? []), d]);
  }
  for (const days of weeks.values()) {
    const open = openDaysOfWeek(days[0], excluded, periodStart, periodEnd);
    const chosenKeys = new Set(days.map(key));
    const chosen = chosenKeys.size;
    const reserved = open.filter((d) => alreadyReserved.has(d) && !chosenKeys.has(d)).length;
    const stillBookable = open.filter((d) => !alreadyReserved.has(d) && !fullDays.has(d)).length;
    // Assez de journées disponibles : 3 au total (déjà réservées comprises) ;
    // sinon, une seule journée suffit.
    const required = reserved + stillBookable >= 3 ? 3 : 1;
    if (chosen + reserved < required) return false;
  }
  return true;
};

/**
 * Journées complètes pour l'enfant, parmi les jours ouverts des semaines cochées
 * (mêmes calculs que l'affichage des places : fonction check_holiday_spots_available).
 */
export const fetchFullDays = async (
  periodId: string,
  schoolClass: string,
  selected: Date[],
  excluded: string[],
  periodStart: string,
  periodEnd: string,
) => {
  const days = new Set<string>();
  for (const d of selected) openDaysOfWeek(d, excluded, periodStart, periodEnd).forEach((x) => days.add(x));
  const full = new Set<string>();
  await Promise.all(
    [...days].map(async (day) => {
      const { data, error } = await supabase.rpc("check_holiday_spots_available", {
        p_period_id: periodId,
        p_reservation_date: day,
        p_child_school_class: schoolClass,
      });
      // En cas d'erreur, la journée est considérée comme disponible (règle normale)
      if (!error && typeof data === "number" && data <= 0) full.add(day);
    }),
  );
  return full;
};
