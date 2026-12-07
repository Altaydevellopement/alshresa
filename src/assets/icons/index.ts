/**
 * Bibliothèque de pictogrammes illustrés « Joyful Family ».
 *
 * SVG originaux créés pour l'Espace des 2 rives (aucune ressource tierce, donc
 * aucune licence externe à respecter). Grille 48 × 48, 2 à 4 couleurs de la
 * palette, sans contour noir ni identifiant interne : ils peuvent être affichés
 * plusieurs fois sur une même page sans conflit.
 *
 * Règles d'usage (détails dans docs/refonte-joyful-family.md) :
 * - pictogrammes illustrés = identifier une rubrique ou une activité ;
 * - icônes Lucide = actions techniques (modifier, supprimer, rechercher, fermer…).
 *
 * Pour ajouter un pictogramme : déposer le fichier .svg ici, l'importer
 * ci-dessous avec le suffixe `?raw` et l'ajouter au catalogue.
 */
import account from "./account.svg?raw";
import appointment from "./appointment.svg?raw";
import artist from "./artist.svg?raw";
import booking from "./booking.svg?raw";
import calendarAdd from "./calendar-add.svg?raw";
import capacity from "./capacity.svg?raw";
import children from "./children.svg?raw";
import clipboard from "./clipboard.svg?raw";
import clubAdo from "./club-ado.svg?raw";
import dashboard from "./dashboard.svg?raw";
import document from "./document.svg?raw";
import email from "./email.svg?raw";
import families from "./families.svg?raw";
import festival from "./festival.svg?raw";
import holidays from "./holidays.svg?raw";
import login from "./login.svg?raw";
import megaphone from "./megaphone.svg?raw";
import notifications from "./notifications.svg?raw";
import prices from "./prices.svg?raw";
import program from "./program.svg?raw";
import schoolPeriods from "./school-periods.svg?raw";
import settings from "./settings.svg?raw";
import stage from "./stage.svg?raw";
import stats from "./stats.svg?raw";
import storage from "./storage.svg?raw";
import ticket from "./ticket.svg?raw";
import waitlist from "./waitlist.svg?raw";
import wednesday from "./wednesday.svg?raw";

export const ILLUSTRATED_ICONS = {
  dashboard,
  wednesday,
  holidays,
  "club-ado": clubAdo,
  festival,
  stage,
  ticket,
  artist,
  children,
  families,
  booking,
  "calendar-add": calendarAdd,
  clipboard,
  waitlist,
  appointment,
  notifications,
  megaphone,
  capacity,
  "school-periods": schoolPeriods,
  email,
  stats,
  settings,
  storage,
  account,
  prices,
  program,
  document,
  login,
} as const;

export type IllustratedIconName = keyof typeof ILLUSTRATED_ICONS;

/** Libellé et usage de chaque pictogramme (documentation, planche de contrôle). */
/**
 * Tailles normalisées (px) :
 * - `xs` 20 : navigation de l'administration
 * - `sm` 24 : navigation familles, onglets mobiles
 * - `md` 28 : menus déroulants, en-têtes de cartes
 * - `lg` 44 : cartes de raccourcis
 * - `xl` 64 : grandes cartes d'activités
 * Une valeur numérique reste possible pour les cas particuliers.
 */
export const ILLUSTRATED_ICON_SIZES = { xs: 20, sm: 24, md: 28, lg: 44, xl: 64 } as const;
export type IllustratedIconSize = keyof typeof ILLUSTRATED_ICON_SIZES | number;

export const ILLUSTRATED_ICON_USAGE: Record<IllustratedIconName, string> = {
  dashboard: "Tableau de bord",
  wednesday: "Mercredis",
  holidays: "Vacances scolaires (cerf-volant : accueil sans hébergement, pas de tente)",
  "club-ado": "Club Ado",
  festival: "Festival",
  stage: "Spectacles",
  ticket: "Billets, réservations Festival",
  artist: "Artistes",
  children: "Mes enfants, enfants",
  families: "Familles",
  booking: "Réservations",
  "calendar-add": "Nouvelle réservation",
  clipboard: "Vue d'ensemble des réservations",
  waitlist: "Liste d'attente",
  appointment: "Rendez-vous",
  notifications: "Notifications",
  megaphone: "Annonces",
  capacity: "Capacités, places disponibles",
  "school-periods": "Périodes scolaires",
  email: "Emails autorisés",
  stats: "Statistiques, indicateurs",
  settings: "Paramètres",
  storage: "Stockage",
  account: "Mon compte",
  prices: "Tarifs",
  program: "Programme, informations pratiques",
  document: "Règlement, CGU",
  login: "Connexion",
};
