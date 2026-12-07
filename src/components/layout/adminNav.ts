import type { NavGroup } from "./familyNav";

/** Navigation de l'administration : toutes les routes existantes sont conservées. */
export const ADMIN_NAV: NavGroup[] = [
  { items: [{ label: "Tableau de bord", href: "/admin", icon: "dashboard" }] },
  {
    label: "Réservations",
    items: [
      { label: "Mercredis", href: "/admin/wednesdayreservations", icon: "wednesday" },
      { label: "Vacances", href: "/admin/holidayreservations", icon: "holidays" },
      { label: "Nouvelle — mercredi", href: "/admin/reservations/new", icon: "calendar-add" },
      { label: "Nouvelle — vacances", href: "/admin/reservations/new-holiday", icon: "calendar-add" },
      { label: "Nouvelle — Club Ado", href: "/admin/reservations/new-teen-holiday", icon: "calendar-add" },
    ],
  },
  {
    label: "Familles et enfants",
    items: [
      { label: "Familles", href: "/admin/profiles", icon: "families" },
      { label: "Enfants", href: "/admin/children", icon: "children" },
    ],
  },
  {
    label: "Périodes et capacités",
    items: [
      { label: "Mercredis", href: "/admin/wednesdays", icon: "school-periods" },
      { label: "Vacances", href: "/admin/holidays", icon: "school-periods" },
      { label: "Places mercredis", href: "/admin/spots/wednesday", icon: "capacity" },
      { label: "Places vacances", href: "/admin/spots/holiday", icon: "capacity" },
    ],
  },
  {
    label: "Festival",
    items: [
      { label: "Spectacles", href: "/admin/festival", icon: "stage" },
      { label: "Réservations", href: "/admin/festival/reservations", icon: "ticket" },
      { label: "Programme papier", href: "/admin/festival/programme", icon: "program" },
      { label: "Stockage et maintenance", href: "/admin/festival/storage", icon: "storage" },
    ],
  },
  {
    label: "Suivi et réglages",
    items: [
      { label: "Liste d'attente", href: "/admin/listeattente", icon: "waitlist" },
      { label: "Notifications", href: "/admin/notifications", icon: "megaphone" },
      { label: "Rendez-vous", href: "/admin/rdv", icon: "appointment" },
      { label: "Emails autorisés", href: "/admin/authorized-emails", icon: "email" },
      { label: "Paramètres", href: "/admin/settings", icon: "settings" },
    ],
  },
];
