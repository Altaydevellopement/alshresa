/** Communes des familles (profil), dans l'ordre de la liste déroulante. */
export const FAMILY_CITIES = ["Amfreville-sous-les-Monts", "Pîtres", "Le Manoir-sur-Seine"] as const;
export type FamilyCity = (typeof FAMILY_CITIES)[number];

/** Commune par défaut des comptes existants et importés */
export const DEFAULT_FAMILY_CITY: FamilyCity = "Pîtres";

export const isFamilyCity = (v: unknown): v is FamilyCity =>
  typeof v === "string" && (FAMILY_CITIES as readonly string[]).includes(v);
