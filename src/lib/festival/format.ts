import { format } from "date-fns";
import { fr } from "date-fns/locale";

/** 245 Ko, 1,2 Mo… */
export const formatBytes = (bytes: number | null | undefined) => {
  if (bytes == null || Number.isNaN(bytes)) return "—";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
};

export const formatShowDate = (iso: string) => format(new Date(iso), "EEE d MMM yyyy 'à' HH'h'mm", { locale: fr });
/** « vendredi 29 janvier 2027 à 18h30 » : pour les emails */
export const formatShowDateLong = (iso: string) => format(new Date(iso), "EEEE d MMMM yyyy 'à' HH'h'mm", { locale: fr });
export const formatShowDateShort = (iso: string) => format(new Date(iso), "dd/MM/yyyy HH'h'mm", { locale: fr });
export const formatDay = (iso: string) => format(new Date(iso), "dd/MM/yyyy", { locale: fr });

export const formatDuration = (minutes: number | null | undefined) => {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
};

export type ShowState = "open" | "full" | "closed" | "cancelled" | "past" | "draft" | "archived";

export const SHOW_STATE_LABEL: Record<ShowState, string> = {
  open: "Réservations ouvertes",
  full: "Complet",
  closed: "Réservations fermées",
  cancelled: "Annulé",
  past: "Terminé",
  draft: "Brouillon",
  archived: "Archivé",
};

export const SHOW_STATE_SHORT: Record<ShowState, string> = {
  open: "Ouvert",
  full: "Complet",
  closed: "Fermé",
  cancelled: "Annulé",
  past: "Terminé",
  draft: "Brouillon",
  archived: "Archivé",
};

export const asShowState = (s: string): ShowState =>
  (["open", "full", "closed", "cancelled", "past", "draft", "archived"] as const).includes(s as ShowState)
    ? (s as ShowState)
    : "closed";

export const KIND_LABEL = { adult: "Adulte", child: "Enfant" } as const;

/** « Nom Prénom » de la personne qui réserve, suivi de son pseudo éventuel */
export const contactName = (
  r: { contact_first_name: string; contact_last_name: string; contact_nickname?: string | null },
  order: "last-first" | "first-last" = "last-first",
) => {
  const name = order === "last-first"
    ? `${r.contact_last_name} ${r.contact_first_name}`
    : `${r.contact_first_name} ${r.contact_last_name}`;
  return r.contact_nickname ? `${name} « ${r.contact_nickname} »` : name;
};

/** Communes proposées dans le formulaire de réservation (« Autre commune » permet la saisie libre) */
export const FESTIVAL_CITIES = ["Amfreville-sous-les-Monts", "Igoville", "Le Manoir-sur-Seine", "Pîtres"] as const;

/** Forme comparable d'un nom ou d'une commune (accents, majuscules, espaces et tirets ignorés) */
export const nameKey = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Retrouve l'une des communes de la liste à partir d'une saisie (accents, tirets et majuscules ignorés). */
export const matchFestivalCity = (s: string): string | null =>
  FESTIVAL_CITIES.find((c) => nameKey(c) === nameKey(s)) ?? null;

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/** Message lisible pour une erreur Supabase / réseau */
export const errorMessage = (e: unknown, fallback = "Une erreur est survenue.") => {
  if (e instanceof Error && e.message) return e.message;
  if (e && typeof e === "object" && "message" in e && typeof (e as { message: unknown }).message === "string") {
    return (e as { message: string }).message;
  }
  return fallback;
};

/** Champs date / heure (heure locale) ↔ ISO */
export const toDateInput = (iso: string) => format(new Date(iso), "yyyy-MM-dd");
export const toTimeInput = (iso: string) => format(new Date(iso), "HH:mm");
export const fromDateTimeInputs = (date: string, time: string) => new Date(`${date}T${time || "00:00"}:00`).toISOString();
