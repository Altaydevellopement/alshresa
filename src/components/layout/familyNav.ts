import type { IllustratedIconName } from "@/assets/icons";

export interface NavLinkItem {
  label: string;
  href: string;
  /** Pictogramme illustré de la rubrique (src/assets/icons) */
  icon: IllustratedIconName;
  /** Courte description (menus déroulants publics) */
  description?: string;
  /** clé de droit : l'entrée est masquée si le droit est absent */
  requires?: "wednesday" | "rdv" | "festival" | "festivalProgram";
  badge?: "notifications";
}

export interface NavGroup {
  label?: string;
  items: NavLinkItem[];
}

export const FAMILY_NAV: NavGroup[] = [
  { items: [{ label: "Tableau de bord", href: "/dashboard", icon: "dashboard" }] },
  {
    label: "Réserver",
    items: [
      { label: "Mercredis", href: "/wednesday-reservations", icon: "wednesday", requires: "wednesday" },
      { label: "Vacances scolaires", href: "/holiday-reservations", icon: "holidays" },
      { label: "Club Ado", href: "/teenholiday-reservations", icon: "club-ado" },
      { label: "Festival", href: "/festival-reservations", icon: "festival", requires: "festival" },
    ],
  },
  {
    label: "Ma famille",
    items: [
      { label: "Mes enfants", href: "/children", icon: "children" },
      { label: "Liste d'attente", href: "/waitlist", icon: "waitlist" },
      { label: "Notifications", href: "/notifications", icon: "notifications", badge: "notifications" },
      { label: "Rendez-vous", href: "/rdv", icon: "appointment", requires: "rdv" },
      { label: "Mon compte", href: "/profile", icon: "account" },
    ],
  },
];

export const INFO_LINKS: NavLinkItem[] = [
  { label: "Programme des vacances", href: "/holiday-program", icon: "program", description: "Les animations de chaque période" },
  {
    label: "Programme du Festival",
    href: "/festivalprogram",
    icon: "festival",
    description: "Le programme papier à feuilleter",
    requires: "festivalProgram",
  },
  { label: "Tarifs", href: "/prices", icon: "prices", description: "Simulateur selon votre quotient familial" },
  { label: "Règlement", href: "/terms-of-operation", icon: "document", description: "Fonctionnement de l'accueil de loisirs" },
  { label: "CGU", href: "/terms-of-service", icon: "document", description: "Conditions d'utilisation du site" },
];

/** Raccourcis de la barre inférieure mobile */
export const MOBILE_TABS: NavLinkItem[] = [
  { label: "Accueil", href: "/dashboard", icon: "dashboard" },
  { label: "Vacances", href: "/holiday-reservations", icon: "holidays" },
  { label: "Mercredi", href: "/wednesday-reservations", icon: "wednesday", requires: "wednesday" },
  { label: "Ado", href: "/teenholiday-reservations", icon: "club-ado" },
];
