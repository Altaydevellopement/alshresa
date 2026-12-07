# Réservations – Espace des 2 rives

Application de réservation (mercredis, vacances, club ado, rendez-vous) :
React + Vite + Tailwind/shadcn, base de données **Supabase**, hébergement **Vercel**.

## Nouveautés par rapport à la version Lovable

- **Liste d'attente** (mercredis et vacances) : quand un jour est complet, la famille
  peut inscrire son enfant. Dès qu'une place se libère, le premier inscrit est
  **réservé automatiquement** et une notification apparaît dans son espace.
  L'accueil reçoit un email pour prévenir la famille. Pour annuler, la famille écrit au secrétariat.
  Les réservations automatiques s'arrêtent la veille à midi (réglable dans
  *Admin → Liste d'attente*).
- **Plus de surréservation** : la vérification des places et la réservation se
  font côté serveur en une seule opération ; un enfant ne peut plus être réservé
  deux fois le même jour.
- **Sécurité** : la liste des emails autorisés n'est plus lisible publiquement,
  table `admin_users` (mots de passe en clair) supprimée, fonctions d'email
  réservées aux utilisateurs connectés, plus de données personnelles dans la
  console du navigateur.
- **Groupes de classes** gérés au même endroit (catégories + réglages par période,
  ex. CM2 → adolescent l'été) ; noms avec apostrophe acceptés.
- Notifications sur le site (cloche), page « Liste d'attente » pour les familles,
  site plus léger (pages admin chargées à la demande).
- **Festival** : programme des spectacles et réservation en ligne (avec ou sans compte),
  entièrement géré depuis *Administration › Festival* : affiches, réservations,
  exports, emailing et nettoyage du stockage, sans passer par Supabase.
- **Programme papier à feuilleter** : `/festivalprogram` présente le programme imprimé du
  Festival page par page (livret qui se tourne sur ordinateur, glissement au doigt sur
  téléphone, loupe jusqu'à 400 %). Les pages (PDF ou images) se déposent et la page
  s'active ou se désactive dans *Administration › Festival › Programme papier*.
  L'ancienne adresse `/festival-program` redirige vers `/festivalprogram`.

## Interface (identité « Joyful Family »)

- Espace familles : `/dashboard` (accueil après connexion), réservations guidées (mercredis, vacances, Club Ado),
  Mes enfants, Liste d'attente, Notifications, Rendez-vous, Mon compte.
- Administration : `/admin` (tableau de bord), navigation latérale groupée, `/admin/settings`.
- Festival : `/festival` (public, et pré-rempli pour les familles connectées),
  `/festival-reservations` (espace familles), `/festivalprogram` (programme papier à feuilleter),
  `/admin/festival`, `/admin/festival/reservations`, `/admin/festival/programme`,
  `/admin/festival/storage`.
- Design system : tokens dans `src/index.css`, composants communs dans `src/components/design`,
  layouts dans `src/components/layout`, pictogrammes illustrés dans `src/assets/icons`
  (affichés par `IllustratedIcon`). Détails et choix : `docs/refonte-joyful-family.md`
  (historique de la refonte précédente : `docs/refonte-coral-soft.md`).

## Lancer en local

```bash
npm install
cp .env.example .env   # puis renseigner l'URL et la clé du projet Supabase
npm run dev            # http://localhost:8080
```

## Mise en place

### 1. Nouveau projet Supabase

1. Créer le projet sur supabase.com (région Europe).
2. *SQL Editor* : exécuter, **dans l'ordre**, le contenu de
   - `supabase/migrations/20261121000000_schema_initial.sql`
   - `supabase/migrations/20261121000100_reservations_liste_attente.sql`

   (ou, avec la CLI : `npx supabase link --project-ref <id>` puis `npx supabase db push`).
3. *Authentication → URL Configuration* :
   - Site URL : `https://VOTRE-DOMAINE`
   - Redirect URLs : `https://VOTRE-DOMAINE/**`, `https://*-VOTRE-EQUIPE.vercel.app/**`, `http://localhost:8080/**`
4. *Authentication → Emails* : configurer le SMTP de Brevo (smtp-relay.brevo.com, port 587) pour les emails
   d'inscription et de mot de passe oublié (le SMTP par défaut de Supabase est très limité).

### 2. Reprise des données de l'ancien site

Comptes (avec leurs mots de passe), enfants, réservations, rendez-vous, emails
autorisés, réglages et liste d'attente :

```bash
export ANCIENNE_BASE="postgresql://…"   # ancien projet : Connect > Session pooler
export NOUVELLE_BASE="postgresql://…"   # nouveau projet : Connect > Session pooler
./scripts/migration-donnees.sh
```

Nécessite Docker (ou PostgreSQL 17). Tout est importé en une seule transaction :
en cas d'erreur, rien n'est modifié. Les familles se reconnectent avec leur mot de
passe habituel.

### 3. Fonctions Edge (emails)

```bash
npx supabase login
npx supabase link --project-ref VOTRE_NOUVEAU_PROJECT_ID
npx supabase secrets set BREVO_API_KEY=xkeysib-xxx \
  EMAIL_FROM="Espace des 2 rives <reservation@e2rives.fr>" \
  EMAIL_TO=accueil@e2rives.fr \
  SITE_URL=https://VOTRE-DOMAINE
npx supabase functions deploy send-reservation-email
npx supabase functions deploy send-notifications
```

Les emails sont envoyés via l'API Brevo (`supabase/functions/_shared/email.ts`).
`EMAIL_FROM` doit être un expéditeur (ou un domaine) validé dans Brevo.

Puis *Integrations → Cron → Create job* :
- nom `send-notifications`, planification `* * * * *` (chaque minute)
- type **Supabase Edge Function**, fonction `send-notifications`, méthode POST

Cette tâche prévient l'accueil par email quand une place est attribuée depuis la liste
d'attente (aucun email n'est envoyé aux familles) et clôture les listes d'attente
des jours passés.

### 3 bis. Notifications sur les téléphones (push)

1. SQL Editor : exécuter `supabase/migrations/20261201000000_notifications_push.sql`.
2. *Edge Functions → Deploy a new function → Via Editor* : nom `send-push`, coller
   `supabase/editeur-dashboard/send-push.ts`, **Verify JWT désactivé**.
3. *Edge Functions → Secrets* : `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
   `VAPID_SUBJECT=mailto:accueil@e2rives.fr`. La clé publique est aussi dans
   `src/lib/push.ts` ; la clé privée ne doit jamais être dans le code.
4. *Integrations → Cron → Create job* : nom `send-push`, `* * * * *`, type
   **Supabase Edge Function**, fonction `send-push`, méthode POST.

Les annonces publiées depuis *Administration › Notifications* et les « Place obtenue »
de la liste d'attente partent sur les téléphones des familles qui ont activé les
notifications (bouton sur le tableau de bord, la page Notifications et Mon compte).

### 3 ter. Festival (une seule fois)

1. SQL Editor : exécuter `supabase/migrations/20261205000000_festival.sql`, puis
   `supabase/migrations/20261206000000_festival_doublons.sql`.
   Le premier script crée les tables, les règles d'accès et le stockage `festival-images`
   (public, WebP uniquement, 1 Mo maximum par fichier) avec ses autorisations :
   tout le monde voit les affiches, seuls les administrateurs les déposent et les suppriment.
   Le second interdit les réservations en double (même nom, prénom et commune pour un même
   spectacle) ; deux homonymes se distinguent par un pseudo, proposé par le formulaire.
2. Fonction d'emailing (prévenir les spectateurs, par exemple en cas d'annulation) :
   `npx supabase functions deploy festival-emailing`, ou *Edge Functions → Deploy a new
   function → Via Editor* : nom `festival-emailing`, coller
   `supabase/editeur-dashboard/festival-emailing.ts`, **Verify JWT activé**.
   Elle réutilise les secrets `BREVO_API_KEY`, `EMAIL_FROM` et `EMAIL_TO` (réponses).
   Aucune clé `service_role` n'est utilisée : la fonction agit avec les droits de
   l'administrateur connecté.

Ensuite tout se fait dans *Administration › Festival* :

- **Spectacles** : créer, modifier, dupliquer (copie en brouillon avec sa propre affiche),
  publier, ouvrir ou fermer les réservations, annuler (le spectacle reste visible avec la
  mention « Annulé », les réservations sont conservées), archiver (masqué du site),
  supprimer définitivement. La suppression définitive efface le spectacle, ses réservations,
  spectateurs, coordonnées et son affiche ; elle exige un export Excel ou PDF puis la saisie
  du mot SUPPRIMER.
- **Affiches** : choisies depuis l'ordinateur ou le téléphone (JPEG, PNG ou WebP), elles sont
  converties dans le navigateur en WebP de 1 600 px maximum (environ 100 à 300 Ko, jamais plus
  de 1 Mo). L'original n'est pas conservé ; l'ancienne affiche est effacée une fois la
  nouvelle enregistrée.
- **Réservations** : par réservation ou par spectateur, export Excel/PDF, emailing,
  suppression d'un ou plusieurs spectateurs ou réservations, ou de tous les spectateurs
  d'un spectacle. Les places libérées redeviennent aussitôt réservables.
- **Programme papier** : voir ci-dessous.
- **Stockage et maintenance** : espace occupé, images inutilisées, nettoyage. Si une
  suppression de fichier échoue (coupure réseau…), elle est gardée en attente et
  retentée automatiquement.

### 3 quater. Programme papier du Festival (une seule fois)

SQL Editor : exécuter `supabase/migrations/20261207000000_festival_programme_papier.sql`
(après les scripts du Festival). Il ajoute le réglage d'activation (désactivé au départ), la
table des pages et autorise le dossier `programme/` dans le stockage `festival-images`.

Ensuite, dans *Administration › Festival › Programme papier* :

- **Importer** : glisser le PDF du programme (toutes ses pages sont importées, dans l'ordre)
  ou plusieurs photos / scans JPEG, PNG ou WebP (ajoutés dans l'ordre de leur nom de fichier :
  `page-2` avant `page-10`). Chaque page est convertie dans le navigateur en WebP de 2 000 px
  maximum (jamais plus de 1 Mo) ; les nouvelles pages s'ajoutent à la fin. Un PDF protégé par
  mot de passe est refusé.
- **Ordonner** : glisser une vignette ou utiliser les flèches ; **remplacer** l'image d'une
  page ; **supprimer** une page, une sélection ou tout le programme (les images sont effacées
  du stockage).
- **Activer / désactiver** la page `/festivalprogram`. Désactivée, les visiteurs voient un
  message d'attente et aucun lien n'apparaît ; les administrateurs connectés peuvent
  l'ouvrir en aperçu. Activée et non vide, un lien « Programme du Festival » apparaît dans
  le menu *Infos pratiques* et un bouton « Feuilleter le programme » sur les pages Festival.

### 4. Vercel

1. *Add New → Project* → importer ce dépôt GitHub (framework **Vite** détecté).
2. *Environment Variables* : `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`
   (Supabase → Project Settings → API).
3. *Deploy*, puis ajouter le domaine dans *Settings → Domains*.

`vercel.json` redirige toutes les routes vers `index.html` (sinon un rechargement
de `/profile` ou `/admin` renverrait une 404).

### 5. Images

Déposer `Logolong.png`, `Back.jpg`, `Newfront.jpg`, `flavicone2r.png` dans `public/images/`.

### 6. Premier administrateur (si les données ne sont pas reprises)

S'inscrire sur le site, puis dans le SQL Editor :

```sql
insert into public.user_roles (user_id, email, role)
select id, email, 'admin' from auth.users where email = 'votre@email.fr';
```

## Base de données : repères

| Élément | Rôle |
| --- | --- |
| `book_wednesday`, `book_holiday_day` | Réservation atomique (vérifie les places, les doublons, les fermetures) |
| `join_waitlist`, `leave_waitlist`, `get_waitlist` | Liste d'attente (position par ordre d'arrivée) |
| `process_waitlist_slot` | Réservation automatique du premier inscrit (déclenchée à chaque place libérée ou hausse de capacité) |
| `notifications` | Notifications du site ; `email_status` suivi par la fonction `send-notifications` |
| `global_settings.waitlist_enabled / waitlist_cutoff_hours` | Activation et délai de clôture de la liste d'attente |
| `festival_shows`, `festival_reservations`, `festival_spectators` | Festival : spectacles, réservations (contact) et spectateurs nommés (adulte ou enfant, une place chacun) |
| `festival_book` | Réservation Festival atomique (places restantes, maximum par réservation, spectacle ouvert, pas de doublon nom + prénom + commune + pseudo) |
| `festival_delete_shows`, `festival_delete_reservations`, `festival_delete_spectators`, `festival_clear_show_spectators` | Suppressions réservées aux administrateurs, vérifiées côté serveur |
| `festival_storage_cleanup` | Fichiers d'affiches et de pages du programme à effacer (remplacées, retirées ou spectacle supprimé) ; vidée au fur et à mesure, retentée en cas d'échec |
| `festival_program_pages`, `global_settings.festival_program_enabled` | Programme papier : pages (ordre, image WebP) et activation de `/festivalprogram` |
| `festival_program_pages_public`, `festival_program_visible` | Lecture publique du programme (rien tant que la page est désactivée, sauf aperçu administrateur) |
| `festival_program_add_page`, `festival_program_set_page_image`, `festival_program_reorder`, `festival_program_delete_pages` | Gestion des pages réservée aux administrateurs, vérifiée côté serveur |
| `festival_emailings` | Historique des emailings Festival (nombre de destinataires, envois, échecs) |
| `supabase/legacy_migrations/` | Anciennes migrations Lovable (archive, ne pas exécuter) |
