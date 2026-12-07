/**
 * Tons Joyful Family : chaque activité a sa propre identité de couleur.
 * Classes écrites en entier pour que Tailwind les détecte.
 * - soft : fond pastel des cartes
 * - vivid : aplat vif (pastilles, formes décoratives) — jamais de texte blanc dessus
 * - ink : texte lisible (AA) sur le fond pastel
 */
export type Tone = "azure" | "sun" | "coral" | "mint" | "apricot";

export const TONES: Record<Tone, { soft: string; vivid: string; ink: string; ring: string }> = {
  azure: { soft: "bg-azure-soft", vivid: "bg-azure", ink: "text-azure-ink", ring: "hover:border-azure" },
  sun: { soft: "bg-sun-soft", vivid: "bg-sun", ink: "text-sun-ink", ring: "hover:border-sun" },
  coral: { soft: "bg-coral-soft", vivid: "bg-coral", ink: "text-coral-ink", ring: "hover:border-coral" },
  mint: { soft: "bg-mint-soft", vivid: "bg-mint", ink: "text-mint-ink", ring: "hover:border-mint" },
  apricot: { soft: "bg-apricot-soft", vivid: "bg-apricot", ink: "text-apricot-ink", ring: "hover:border-apricot" },
};

/** Ton stable pour un nom (avatars d'enfants : chaque enfant garde sa couleur). */
export const toneFor = (seed: string): Tone => {
  const list: Tone[] = ["azure", "sun", "mint", "coral", "apricot"];
  // FNV-1a : répartit bien les couleurs, même entre frères et sœurs qui partagent le nom
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  return list[h % list.length];
};
