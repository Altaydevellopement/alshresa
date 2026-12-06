# Refonte Joyful Family — phase 1

Nouvelle identité visuelle d'ALSHresa, inspirée de l'esprit de Famly (compositions, couleurs,
tableaux de bord, ambiance familiale) et de Sawyer (pictogrammes multicolores, menus illustrés,
repérage visuel des activités), **sans reprendre leurs interfaces ni leurs ressources**.
Tous les éléments graphiques ajoutés sont des créations originales pour l'Espace des 2 rives.

Cette phase 1 sert à valider la proposition avant de l'étendre à toutes les pages.
Elle est développée sur la branche `design/joyful-family` et n'est ni fusionnée ni déployée.

## 1. Périmètre et garanties

Pile technique inchangée : React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Supabase, Vercel.

La refonte ne touche qu'à la présentation. Ne sont **pas modifiés** :

- les règles métier, les permissions, les fonctions RPC, les politiques RLS et les migrations ;
- les mécanismes de réservation, les listes d'attente, les capacités, les notifications et les exports ;
- les routes (aucune URL ajoutée, renommée ni supprimée) ;
- les données (aucune suppression, aucun appel d'écriture nouveau).

Les pages réécrites (accueil public, tableau de bord familles, tableau de bord admin, liste des enfants)
utilisent exactement les mêmes hooks et requêtes qu'avant.

## 2. Palette

Les couleurs sont des variables HSL dans `src/index.css`, exposées par `tailwind.config.ts`.
Chaque couleur d'accent existe en trois teintes : `DEFAULT` (vive, pour les formes et pictogrammes),
`soft` (fond de carte pastel) et `ink` (texte lisible sur le fond pastel).

| Rôle | Jeton Tailwind | Valeur |
| --- | --- | --- |
| Violet principal (texte d'accent, liens, focus, indicateurs d'état) | `primary`, `grape` | #6338C5 |
| Violet foncé (texte d'accent sur fond lavande) | `primary-hover`, `primary-ink`, `grape-dark` | #49259B |
| Violet pastel (boutons principaux) | `primary-pastel` / `primary-pastel-hover` | #D3C3F8 / #C4B0F2 |
| Lilas (carte d'accueil, bandeaux) | `lilac` | #E5DAFB |
| Lavande | `lavender`, `primary-subtle` | #EEE7FC |
| Jaune | `sun` / `sun-soft` / `sun-ink` | #FFC94D / #FFF4D6 / #8A5A00 |
| Corail | `coral` / `coral-soft` / `coral-ink` | #FF856C / #FFEBE5 / #B3371E |
| Menthe | `mint` / `mint-soft` / `mint-ink` | #A5E6CC / #E7F8F1 / #176949 |
| Ciel | `azure` / `azure-soft` / `azure-ink` | #A8D8FA / #E8F4FD / #1D5F96 |
| Rose | `blush` / `blush-soft` / `blush-ink` | #F5B8D3 / #FDEDF4 / #A33369 |
| Fond | `background` | #F7F8FC |
| Surfaces | `card`, `popover` | #FFFFFF |
| Texte | `foreground` | #25243D |
| Texte secondaire | `muted-foreground` (et `foreground-secondary`, un ton plus foncé pour les textes longs) | #626578 (#5B5E72) |
| Bordures | `border` | #E5E5EF |

Couleurs fonctionnelles (états) : succès #1E7A55, avertissement #8A5A00, information #1C5F94,
erreur #C0392B, chacune avec un fond `-subtle`.

**Pas de violet vif en aplat.** Le violet #6338C5 et le violet foncé #49259B ne servent jamais de fond
(ni grands blocs, ni boutons, ni pastilles) : les boutons principaux sont en violet pastel avec un texte
encre, les boutons secondaires en blanc avec un texte encre, et les grands blocs en lilas ou dans les
autres pastels. Le violet reste pour quelques textes d'accent, les liens, l'anneau de focus et les
indicateurs d'état (case cochée, interrupteur, étape franchie, jour sélectionné), qui doivent rester
nettement visibles.

Le blanc domine ; les pastels servent de fond aux cartes d'activités, et chaque activité garde
sa couleur (mercredis ciel, vacances jaune, Club Ado violet, Festival corail, informations menthe).
Les avatars d'enfants reçoivent une couleur stable calculée à partir du nom (`toneFor` dans
`src/components/design/tones.ts`).

### Contrastes (WCAG AA, 4,5:1 minimum pour le texte courant)

| Texte sur fond | Ratio |
| --- | --- |
| Texte sur fond de page | 14,3 |
| Texte secondaire sur blanc | 5,7 à 6,4 |
| Texte sur violet pastel (boutons) | 9,3 (survol 7,8) |
| Texte sur lilas | 11,3 (texte secondaire 4,8) |
| Violet foncé sur lavande | 8,6 |
| Texte sur jaune (boutons « accent ») | 9,8 |
| Texte sur corail (pastilles de compteur) | 6,3 |
| `sun-ink` sur `sun-soft` | 5,4 |
| `coral-ink` sur `coral-soft` | 5,3 |
| `mint-ink` sur `mint-soft` | 6,1 |
| `azure-ink` sur `azure-soft` | 6,0 |
| `blush-ink` sur `blush-soft` | 5,8 |
| Erreur sur blanc | 5,5 |

Le blanc n'est jamais posé sur les couleurs vives claires (jaune, menthe, ciel, rose, corail) :
le texte y est toujours foncé. Le mode `prefers-contrast: more` est conservé.

## 3. Typographie

- **Titres** : Plus Jakarta Sans (variable), graisses 700 à 800 (`font-display`, appliqué à h1–h4).
- **Texte, formulaires et tableaux** : Inter (variable), via `@fontsource-variable/inter`.
- Les deux polices sont sous licence SIL Open Font License 1.1 et sont servies par l'application
  (aucun appel à Google Fonts ni à un autre service).

Pas de dégradés décoratifs : les anciennes classes de dégradé sont neutralisées. Les rayons d'angle
sont limités et pilotés par des variables (14 px pour les cartes familles, 8 px en administration).

## 4. Pictogrammes illustrés

### Bibliothèque

28 pictogrammes SVG originaux dans `src/assets/icons/` (17,7 Ko au total, inclus au build) :

`dashboard`, `wednesday`, `holidays`, `club-ado`, `festival`, `stage`, `ticket`, `artist`, `children`,
`families`, `booking`, `calendar-add`, `clipboard`, `waitlist`, `appointment`, `notifications`,
`megaphone`, `capacity`, `school-periods`, `email`, `stats`, `settings`, `storage`, `account`,
`prices`, `program`, `document`, `login`.

Caractéristiques communes : grille 48 × 48, aplats de 2 à 4 couleurs de la palette élargie,
pas de contour noir épais, pas d'identifiant interne (affichables plusieurs fois sur une page),
style simple et adulte (pas de personnages enfantins).

**Licence** : ces fichiers ont été dessinés pour le projet. Ils ne dérivent d'aucune bibliothèque,
d'aucun pack d'icônes ni d'aucune ressource de Famly ou de Sawyer. Aucune licence tierce ne s'applique.
Aucun emoji natif n'est utilisé.

### Utilisation

```tsx
import { IllustratedIcon } from "@/components/ui/IllustratedIcon";

<IllustratedIcon name="holidays" size="xl" />          // décoratif, masqué aux lecteurs d'écran
<IllustratedIcon name="festival" size={24} label="Festival" /> // porteur de sens : role="img"
```

| Taille | px | Usage |
| --- | --- | --- |
| `xs` | 20 | navigation de l'administration |
| `sm` | 24 | navigation familles, onglets mobiles |
| `md` | 28 | menus déroulants publics |
| `lg` | 44 | cartes de raccourcis, indicateurs |
| `xl` | 64 | grandes cartes d'activités |

Une valeur numérique reste possible (par exemple 88 px pour la carte « Vacances » de l'accueil).

### Pictogrammes illustrés ou icônes Lucide ?

- **Pictogramme illustré** : identifier une rubrique, une activité ou un raccourci
  (navigation, cartes d'activités, en-têtes de page, états vides).
- **Icône Lucide** : action technique ou indication d'interface (modifier, supprimer, rechercher,
  exporter, fermer, flèches, chevrons, menu, cloche de notification dans la barre du haut).

### Ajouter un pictogramme

1. Dessiner le SVG sur une grille 48 × 48 avec les couleurs de la palette, sans `id`.
2. Le déposer dans `src/assets/icons/`.
3. L'importer dans `src/assets/icons/index.ts` avec le suffixe `?raw` et l'ajouter à
   `ILLUSTRATED_ICONS` et `ILLUSTRATED_ICON_USAGE`. Le nom devient disponible et typé partout.

## 5. Navigation

- **Pages publiques** (`src/components/ui/navbar.tsx`) : menus déroulants illustrés « Activités »
  et « Infos pratiques » (pictogramme, libellé, description), lien direct « Festival » affiché
  seulement quand un spectacle est à l'affiche, boutons Connexion et Créer un compte.
  Sur mobile, tiroir organisé par rubriques. Pour un visiteur, les activités mènent à la connexion ;
  pour une famille connectée, directement à la réservation.
- **Espace familles** : barre latérale avec pictogrammes 24 px, rubriques « Réserver » et
  « Ma famille », élément actif sur fond lavande avec un trait violet. Sur mobile, quatre onglets
  illustrés : Accueil, Réserver, Enfants, Alertes.
- **Administration** : barre latérale compacte avec pictogrammes 20 px, groupes repliables
  (Réservations, Familles et enfants, Périodes et capacités, Festival, Suivi et réglages).

Les éléments de navigation sont décrits dans `familyNav.ts`, `adminNav.ts` et `publicNav.ts`
(`src/components/layout/`).

## 6. Densité compacte de l'administration

L'administration active une densité compacte sur ordinateur (768 px et plus) sans toucher chaque
composant : `AdminLayout` pose `data-density="compact"` sur `<html>`, ce qui atteint aussi les
fenêtres et menus rendus en portail. Les composants lisent des variables CSS :

| Variable | Familles | Admin compact |
| --- | --- | --- |
| `--title-size` (titre de page) | 26 px | 22 px |
| `--btn-h` / `--btn-h-sm` | 38 / 32 px | 32 / 28 px |
| `--btn-fs` (police des boutons) | 14 px | 12 px |
| `--radius-control` (boutons, champs) | 10 px | 6 px |
| `--radius-card` (conteneurs) | 14 px | 8 px |
| `--cell-py` (marge verticale des cellules) | 8 px | 5 px |

Les tableaux sont en 13 px. Mesures relevées sur la liste des enfants (1440 px de large) : titre 22 px,
lignes de 39 px, boutons de 28 px de haut en 12 px avec des angles de 6 px.
Sur mobile, l'administration garde des cibles tactiles confortables.

## 7. Réalisé en phase 1

- Jetons de couleur, typographie, densité (`src/index.css`, `tailwind.config.ts`).
- Composants de base harmonisés : `button` (principal violet pastel, `accent` jaune, textes encre),
  `badge` (variantes pastel),
  `table`, `input`, `select`, `alert`.
- Bibliothèque de pictogrammes et composant `IllustratedIcon`.
- Navigation illustrée publique, familles et administration (`AppShell`, `BrandMark`, `navbar`).
- Composants de design : `ActivityCard` (tuile ou ligne), tons de couleur, `PageHeader`, `StatCard`
  et `EmptyState` acceptent un pictogramme (`picto`).
- **Accueil public** (`src/pages/Index.tsx`) : en-tête avec logo, accroche, aquarelle du bâtiment
  dans un cadre avec formes colorées et petites cartes animées (`HeroVisual`), boutons de connexion
  et d'inscription, accès Festival seulement s'il est actif, grille d'activités, « Comment ça marche »,
  bandeau de contact.
- **Tableau de bord familles** (`src/pages/Dashboard.tsx`) : grille Bento avec carte d'accueil
  (prochaine journée, 7 prochains jours), cartes d'activités à réserver, raccourcis (enfants,
  réservations, liste d'attente, rendez-vous), prochaines réservations, enfants, liste d'attente
  et notifications.
- **Écran admin représentatif** : tableau de bord (`AdminDashboard.tsx`) et liste des enfants
  (`AdminChildren.tsx` : barre d'outils compacte, tableau compact, actions en icônes 28 px).
- Carte Festival du tableau de bord admin aux couleurs de l'identité.

Petits ajustements d'ergonomie : quatrième onglet mobile « Enfants », bouton « Export PDF » désactivé
quand la liste filtrée est vide (l'export ne produisait alors rien).

## 8. Reste à faire (généralisation, après validation)

- Parcours de réservation (mercredis, vacances, Club Ado) et pages familles restantes
  (enfants, réservations, liste d'attente, notifications, rendez-vous, compte).
- Écrans d'administration restants : réservations, familles, périodes, capacités, liste d'attente,
  annonces, emails autorisés, paramètres. Les variables de densité s'y appliquent déjà en partie ;
  il reste à remplacer les styles codés en dur (hauteurs, couleurs) et à ajouter les pictogrammes
  aux en-têtes.
- Module Festival complet (page publique, réservations familles, administration des spectacles,
  stockage) en conservant toutes ses fonctions : réservation publique sans compte, spectateurs
  nominatifs, adulte/enfant, nom de famille prérempli, téléphone et commune partagés, message COMPLET,
  gestion des spectacles, ajout, remplacement et suppression d'images, suppressions.
- Pages publiques secondaires (programme, tarifs, règlement, CGU), connexion et inscription.

## 9. Vérifications

- `npx tsc --noEmit -p tsconfig.app.json` : aucune erreur.
- `npm run build` : réussi.
- `npx eslint .` : 94 erreurs et 17 avertissements, tous antérieurs à la refonte ; aucun ajouté.
- Captures desktop et mobile (iPhone 13) de l'accueil, du menu déroulant, du tiroir mobile,
  du tableau de bord familles, du tableau de bord admin et de la liste des enfants, avec Supabase
  simulé dans le navigateur (aucun accès à la base réelle).

## 10. Point relevé hors périmètre

Dans `ChildrenFilters`, l'option de groupe « Ado » a la valeur `ado`, alors que `getGroupName`
renvoie `adolescent` : ce filtre ne retourne jamais aucun enfant. Le comportement existe déjà
sur la branche principale ; il n'a pas été corrigé ici pour ne pas mêler logique et design.
