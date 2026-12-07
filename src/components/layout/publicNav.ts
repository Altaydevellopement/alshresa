import type { IllustratedIconName } from "@/assets/icons";
import { INFO_LINKS, type NavLinkItem } from "./familyNav";

export interface PublicActivity {
  key: "wednesday" | "holidays" | "teen" | "festival";
  label: string;
  /** Page de réservation (espace familles) ; le Festival est public */
  href: string;
  icon: IllustratedIconName;
  description: string;
  /** Public concerné, affiché sur les cartes d'activités */
  audience: string;
}

/** Activités proposées : mêmes pictogrammes dans les menus, l'accueil et le tableau de bord. */
export const PUBLIC_ACTIVITIES: PublicActivity[] = [
  {
    key: "wednesday",
    label: "Mercredis",
    href: "/wednesday-reservations",
    icon: "wednesday",
    description: "Accueil à la journée, avec ou sans repas",
    audience: "Maternelle et élémentaire",
  },
  {
    key: "holidays",
    label: "Vacances scolaires",
    href: "/holiday-reservations",
    icon: "holidays",
    description: "Stages, sorties et parc de jeux",
    audience: "Maternelle et élémentaire",
  },
  {
    key: "teen",
    label: "Club Ado",
    href: "/teenholiday-reservations",
    icon: "club-ado",
    description: "Activités et sorties entre jeunes",
    audience: "Collégiens (et CM2 l'été)",
  },
  {
    key: "festival",
    label: "Festival",
    href: "/festival",
    icon: "festival",
    description: "Spectacles à réserver en ligne",
    audience: "Pour toute la famille",
  },
];

/** Menu « Infos pratiques » (pages publiques) */
export const PUBLIC_INFO_LINKS: NavLinkItem[] = INFO_LINKS;
