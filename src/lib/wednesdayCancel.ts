import { format } from "date-fns";
import { fr } from "date-fns/locale";

/**
 * Délai d'annulation d'un mercredi par la famille : jusqu'au mardi 18 h, 8 jours avant.
 * Ex. mercredi 16 décembre → mardi 8 décembre à 18 h.
 * La base de données refait toujours ce contrôle (fonction cancel_wednesday_reservation).
 */
export const wednesdayCancelDeadline = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d - 8, 18, 0, 0);
};

export const canCancelWednesday = (day: string, now = new Date()) => now < wednesdayCancelDeadline(day);

/** « mardi 8 décembre à 18 h » */
export const formatCancelDeadline = (day: string) =>
  `${format(wednesdayCancelDeadline(day), "EEEE d MMMM", { locale: fr })} à 18 h`;
