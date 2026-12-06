/**
 * Tons Joyful Family : chaque activité a sa propre identité de couleur.
 * Classes écrites en entier pour que Tailwind les détecte.
 * - soft : fond pastel des cartes
 * - vivid : aplat vif (pastilles, formes décoratives) — jamais de texte blanc dessus
 * - ink : texte lisible (AA) sur le fond pastel
 */
export type Tone = "grape" | "azure" | "sun" | "coral" | "mint" | "blush";

export const TONES: Record<Tone, { soft: string; vivid: string; ink: string; ring: string }> = {
  grape: { soft: "bg-lavender", vivid: "bg-primary-light", ink: "text-primary-ink", ring: "hover:border-primary-light" },
  azure: { soft: "bg-azure-soft", vivid: "bg-azure", ink: "text-azure-ink", ring: "hover:border-azure" },
  sun: { soft: "bg-sun-soft", vivid: "bg-sun", ink: "text-sun-ink", ring: "hover:border-sun" },
  coral: { soft: "bg-coral-soft", vivid: "bg-coral", ink: "text-coral-ink", ring: "hover:border-coral" },
  mint: { soft: "bg-mint-soft", vivid: "bg-mint", ink: "text-mint-ink", ring: "hover:border-mint" },
  blush: { soft: "bg-blush-soft", vivid: "bg-blush", ink: "text-blush-ink", ring: "hover:border-blush" },
};

/** Ton stable pour un nom (avatars d'enfants : chaque enfant garde sa couleur). */
export const toneFor = (seed: string): Tone => {
  const list: Tone[] = ["azure", "sun", "mint", "coral", "blush", "grape"];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return list[h % list.length];
};
