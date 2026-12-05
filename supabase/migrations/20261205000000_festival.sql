-- ===========================================================================
-- Module Festival : spectacles, réservations, spectateurs et affiches
--
-- À exécuter une seule fois dans Supabase › SQL Editor (après les migrations
-- précédentes). Ensuite, tout se gère depuis Administration › Festival.
--
-- Principes :
--   * Les visiteurs (sans compte) et les familles connectées réservent via la
--     fonction festival_book (vérifie places, ouverture, annulation) ; ils ne
--     lisent jamais les tables directement.
--   * Les données personnelles (contacts, spectateurs) ne sont lisibles que
--     par les administrateurs, et par la famille connectée pour ses propres
--     réservations.
--   * Les affiches sont dans le bucket public « festival-images » (WebP,
--     1 Mo max). Seuls les administrateurs peuvent envoyer ou supprimer un
--     fichier, et uniquement dans ce bucket. Un fichier encore utilisé par un
--     spectacle ne peut pas être supprimé (règle côté serveur).
--   * Toute affiche retirée (remplacement, suppression de l'image, suppression
--     du spectacle) est inscrite automatiquement dans la file
--     festival_storage_cleanup. L'application supprime ensuite le fichier
--     via l'API Storage et ne retire la ligne de la file qu'une fois le
--     fichier réellement disparu : aucun fichier orphelin ne peut échapper.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.festival_shows (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 150),
  description text check (description is null or char_length(description) <= 5000),
  starts_at timestamptz not null,
  duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 1440),
  venue text not null check (char_length(btrim(venue)) between 2 and 200),
  age_recommendation text check (age_recommendation is null or char_length(age_recommendation) <= 100),
  price text check (price is null or char_length(price) <= 100),
  capacity integer not null check (capacity between 0 and 100000),
  max_per_reservation integer not null default 10 check (max_per_reservation between 1 and 100),
  -- draft : visible uniquement dans l'administration ; published : visible au public
  status text not null default 'draft' check (status in ('draft', 'published')),
  booking_open boolean not null default true,
  cancelled_at timestamptz,
  archived_at timestamptz,
  -- Affiche : chemin de l'objet dans le bucket festival-images
  image_path text unique check (image_path is null or image_path ~ '^spectacles/[0-9a-f-]{36}/[A-Za-z0-9._-]+\.webp$'),
  image_size integer check (image_size is null or image_size between 1 and 1048576),
  image_width integer,
  image_height integer,
  image_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users(id) on delete set null
);
create index festival_shows_starts_at_idx on public.festival_shows(starts_at);

create sequence public.festival_reservation_number_seq;

create table public.festival_reservations (
  id uuid primary key default gen_random_uuid(),
  show_id uuid not null references public.festival_shows(id) on delete cascade,
  reservation_number text not null unique,
  contact_first_name text not null check (char_length(btrim(contact_first_name)) between 1 and 100),
  contact_last_name text not null check (char_length(btrim(contact_last_name)) between 1 and 100),
  contact_email text not null check (
    char_length(contact_email) <= 254 and contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  contact_city text not null check (char_length(btrim(contact_city)) between 1 and 120),
  -- Famille connectée qui a réservé (null : visiteur ou saisie par l'accueil)
  profile_id uuid references public.profiles(id) on delete set null,
  created_by_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, show_id)
);
create index festival_reservations_show_idx on public.festival_reservations(show_id);
create index festival_reservations_profile_idx on public.festival_reservations(profile_id);

create table public.festival_spectators (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null,
  show_id uuid not null references public.festival_shows(id) on delete cascade,
  first_name text not null check (char_length(btrim(first_name)) between 1 and 100),
  last_name text not null check (char_length(btrim(last_name)) between 1 and 100),
  kind text not null check (kind in ('adult', 'child')),
  -- Enfant de la famille choisi dans la liste (null : saisie libre)
  child_id uuid references public.children(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),  -- ordre de saisie
  -- Le spectateur appartient forcément au même spectacle que sa réservation
  foreign key (reservation_id, show_id)
    references public.festival_reservations(id, show_id) on delete cascade
);
create index festival_spectators_show_idx on public.festival_spectators(show_id);
create index festival_spectators_reservation_idx on public.festival_spectators(reservation_id);

-- File de suppression des fichiers (mécanisme de reprise)
create table public.festival_storage_cleanup (
  path text primary key,
  reason text not null check (reason in ('image_replaced', 'image_removed', 'show_deleted', 'orphan')),
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  last_attempt_at timestamptz
);

-- Historique des emailings (aucune donnée personnelle : uniquement des compteurs)
create table public.festival_emailings (
  id uuid primary key default gen_random_uuid(),
  show_id uuid not null references public.festival_shows(id) on delete cascade,
  subject text not null,
  recipients integer not null default 0,
  sent integer not null default 0,
  failed integer not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users(id) on delete set null
);
create index festival_emailings_show_idx on public.festival_emailings(show_id);

create trigger set_updated_at before update on public.festival_shows
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.festival_reservations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Affiches : inscription automatique des anciens fichiers dans la file
-- ---------------------------------------------------------------------------
create or replace function public.festival_shows_image_queue()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    if old.image_path is not null then
      insert into public.festival_storage_cleanup (path, reason)
      values (old.image_path, 'show_deleted')
      on conflict (path) do nothing;
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.image_path is not null
     and old.image_path is distinct from new.image_path then
    insert into public.festival_storage_cleanup (path, reason)
    values (old.image_path, case when new.image_path is null then 'image_removed' else 'image_replaced' end)
    on conflict (path) do nothing;
  end if;

  if new.image_path is not null then
    -- Un fichier de nouveau rattaché à un spectacle ne doit plus être supprimé
    delete from public.festival_storage_cleanup where path = new.image_path;
    if tg_op = 'INSERT' or old.image_path is distinct from new.image_path then
      new.image_updated_at := now();
    end if;
  else
    new.image_size := null;
    new.image_width := null;
    new.image_height := null;
    new.image_updated_at := null;
  end if;
  return new;
end $$;

create trigger festival_shows_image_queue_upd
  before insert or update of image_path on public.festival_shows
  for each row execute function public.festival_shows_image_queue();
create trigger festival_shows_image_queue_del
  after delete on public.festival_shows
  for each row execute function public.festival_shows_image_queue();

-- Un fichier est-il l'affiche d'un spectacle ? (utilisé par la règle Storage)
create or replace function public.festival_image_in_use(p_name text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.festival_shows where image_path = p_name);
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.festival_shows enable row level security;
alter table public.festival_reservations enable row level security;
alter table public.festival_spectators enable row level security;
alter table public.festival_storage_cleanup enable row level security;
alter table public.festival_emailings enable row level security;

-- Aucun accès direct pour les visiteurs non connectés (ils passent par les fonctions)
revoke all on public.festival_shows, public.festival_reservations, public.festival_spectators,
  public.festival_storage_cleanup, public.festival_emailings from anon;
revoke all on sequence public.festival_reservation_number_seq from anon, authenticated;

create policy "festival_shows_admin" on public.festival_shows for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "festival_reservations_select" on public.festival_reservations for select to authenticated
  using (public.is_admin(auth.uid()) or profile_id = auth.uid());
create policy "festival_reservations_admin" on public.festival_reservations for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "festival_spectators_select" on public.festival_spectators for select to authenticated
  using (
    public.is_admin(auth.uid())
    or exists (select 1 from public.festival_reservations r
               where r.id = reservation_id and r.profile_id = auth.uid())
  );
create policy "festival_spectators_admin" on public.festival_spectators for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "festival_storage_cleanup_admin" on public.festival_storage_cleanup for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "festival_emailings_admin" on public.festival_emailings for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- Bucket Storage « festival-images » et ses règles
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('festival-images', 'festival-images', true, 1048576, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Lecture publique des affiches : assurée par le bucket public (URL /object/public/…).
-- Les règles ci-dessous ne concernent que la liste, l'envoi et la suppression.
drop policy if exists "festival_images_admin_select" on storage.objects;
drop policy if exists "festival_images_admin_insert" on storage.objects;
drop policy if exists "festival_images_admin_delete" on storage.objects;

create policy "festival_images_admin_select" on storage.objects for select to authenticated
  using (bucket_id = 'festival-images' and public.is_admin(auth.uid()));

create policy "festival_images_admin_insert" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'festival-images'
    and public.is_admin(auth.uid())
    and name ~ '^spectacles/[0-9a-f-]{36}/[A-Za-z0-9._-]+\.webp$'
  );

-- Un fichier encore utilisé par un spectacle ne peut pas être supprimé :
-- il faut d'abord retirer sa référence (ce que fait l'application).
create policy "festival_images_admin_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'festival-images'
    and public.is_admin(auth.uid())
    and not public.festival_image_in_use(name)
  );

-- ---------------------------------------------------------------------------
-- Fonctions publiques (visiteurs et familles)
-- ---------------------------------------------------------------------------

-- État de réservation d'un spectacle :
-- open | full | closed | cancelled | past | draft | archived
create or replace function public.festival_show_state(
  p_status text, p_booking_open boolean, p_cancelled_at timestamptz,
  p_archived_at timestamptz, p_starts_at timestamptz, p_capacity integer, p_booked integer
)
returns text
language sql stable
as $$
  select case
    when p_archived_at is not null then 'archived'
    when p_cancelled_at is not null then 'cancelled'
    when p_status <> 'published' then 'draft'
    when p_starts_at <= now() then 'past'
    when not p_booking_open then 'closed'
    when p_booked >= p_capacity then 'full'
    else 'open'
  end;
$$;

-- Spectacles visibles sur le site (publiés, non archivés). Aucune donnée personnelle.
create or replace function public.festival_public_shows()
returns table (
  id uuid,
  title text,
  description text,
  starts_at timestamptz,
  duration_minutes integer,
  venue text,
  age_recommendation text,
  price text,
  capacity integer,
  max_per_reservation integer,
  image_path text,
  image_width integer,
  image_height integer,
  remaining integer,
  state text
)
language sql stable security definer set search_path = public
as $$
  select s.id, s.title, s.description, s.starts_at, s.duration_minutes, s.venue,
         s.age_recommendation, s.price, s.capacity, s.max_per_reservation,
         s.image_path, s.image_width, s.image_height,
         greatest(s.capacity - b.booked, 0)::integer,
         public.festival_show_state(s.status, s.booking_open, s.cancelled_at, s.archived_at,
                                    s.starts_at, s.capacity, b.booked)
  from public.festival_shows s
  cross join lateral (
    select count(*)::integer as booked from public.festival_spectators sp where sp.show_id = s.id
  ) b
  where s.status = 'published' and s.archived_at is null
  order by s.starts_at;
$$;

-- Le lien « Festival » du menu n'apparaît que s'il y a au moins un spectacle à venir
create or replace function public.festival_has_public_shows()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.festival_shows
    where status = 'published' and archived_at is null and starts_at > now() - interval '1 day'
  );
$$;

-- Réserver des places.
-- p_spectators : [{ "first_name": "…", "last_name": "…", "kind": "adult"|"child", "child_id": "…"? }]
-- Les administrateurs peuvent réserver pour un spectacle en brouillon ou fermé
-- (jamais au-delà de la capacité, ni pour un spectacle annulé).
create or replace function public.festival_book(
  p_show_id uuid,
  p_contact_first_name text,
  p_contact_last_name text,
  p_contact_email text,
  p_contact_city text,
  p_spectators jsonb
)
returns table (reservation_id uuid, reservation_number text, remaining integer)
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean := coalesce(public.is_admin(auth.uid()), false);
  v_show public.festival_shows%rowtype;
  v_count integer;
  v_booked integer;
  v_res_id uuid;
  v_number text;
  v_email text := lower(btrim(coalesce(p_contact_email, '')));
  v_first text := btrim(coalesce(p_contact_first_name, ''));
  v_last text := btrim(coalesce(p_contact_last_name, ''));
  v_city text := btrim(coalesce(p_contact_city, ''));
  v_sp jsonb;
  v_kind text;
  v_child uuid;
  v_sp_first text;
  v_sp_last text;
begin
  -- Verrou sur le spectacle : deux réservations simultanées ne peuvent pas dépasser la capacité
  select * into v_show from public.festival_shows where id = p_show_id for update;
  if not found then
    raise exception 'Spectacle introuvable' using errcode = 'P0002';
  end if;
  if v_show.cancelled_at is not null then
    raise exception 'Ce spectacle est annulé' using errcode = 'P0001';
  end if;
  if v_show.archived_at is not null then
    raise exception 'Ce spectacle n''est plus proposé' using errcode = 'P0001';
  end if;
  if not v_is_admin then
    if v_show.status <> 'published' then
      raise exception 'Ce spectacle n''est pas encore ouvert aux réservations' using errcode = 'P0001';
    end if;
    if v_show.starts_at <= now() then
      raise exception 'Ce spectacle a déjà eu lieu' using errcode = 'P0001';
    end if;
    if not v_show.booking_open then
      raise exception 'Les réservations sont fermées pour ce spectacle' using errcode = 'P0001';
    end if;
  end if;

  if char_length(v_first) not between 1 and 100 or char_length(v_last) not between 1 and 100 then
    raise exception 'Indiquez le nom et le prénom de la personne qui réserve' using errcode = '22023';
  end if;
  if char_length(v_email) > 254 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Adresse email invalide' using errcode = '22023';
  end if;
  if char_length(v_city) not between 1 and 120 then
    raise exception 'Indiquez votre commune' using errcode = '22023';
  end if;

  if p_spectators is null or jsonb_typeof(p_spectators) <> 'array' then
    raise exception 'Liste des spectateurs invalide' using errcode = '22023';
  end if;
  v_count := jsonb_array_length(p_spectators);
  if v_count < 1 then
    raise exception 'Ajoutez au moins un spectateur' using errcode = '22023';
  end if;
  if v_count > v_show.max_per_reservation and not v_is_admin then
    raise exception 'Une réservation est limitée à % place(s)', v_show.max_per_reservation using errcode = '22023';
  end if;

  select count(*) into v_booked from public.festival_spectators where show_id = p_show_id;
  if v_booked + v_count > v_show.capacity then
    if v_booked >= v_show.capacity then
      raise exception 'Ce spectacle est complet' using errcode = 'P0001';
    end if;
    raise exception 'Il ne reste que % place(s) pour ce spectacle', v_show.capacity - v_booked using errcode = 'P0001';
  end if;

  v_number := 'F' || to_char(now(), 'YY') || '-' || lpad(nextval('public.festival_reservation_number_seq')::text, 5, '0');

  insert into public.festival_reservations (
    show_id, reservation_number, contact_first_name, contact_last_name, contact_email, contact_city,
    profile_id, created_by_admin
  ) values (
    p_show_id, v_number, v_first, v_last, v_email, v_city,
    case when v_uid is not null and not v_is_admin
              and exists (select 1 from public.profiles where id = v_uid) then v_uid end,
    v_is_admin
  )
  returning id into v_res_id;

  for v_sp in select value from jsonb_array_elements(p_spectators) loop
    if jsonb_typeof(v_sp) <> 'object' then
      raise exception 'Spectateur invalide' using errcode = '22023';
    end if;
    v_sp_first := btrim(coalesce(v_sp->>'first_name', ''));
    v_sp_last := btrim(coalesce(v_sp->>'last_name', ''));
    v_kind := v_sp->>'kind';
    if char_length(v_sp_first) not between 1 and 100 or char_length(v_sp_last) not between 1 and 100 then
      raise exception 'Indiquez le nom et le prénom de chaque spectateur' using errcode = '22023';
    end if;
    if v_kind is null or v_kind not in ('adult', 'child') then
      raise exception 'Précisez pour chaque spectateur : adulte ou enfant' using errcode = '22023';
    end if;
    v_child := null;
    if nullif(v_sp->>'child_id', '') is not null then
      begin
        v_child := (v_sp->>'child_id')::uuid;
      exception when invalid_text_representation then
        v_child := null;
      end;
      -- Seul l'enfant de la famille connectée peut être rattaché
      if v_child is not null and not exists (
        select 1 from public.children c
        where c.id = v_child and (c.profile_id = v_uid or v_is_admin)
      ) then
        v_child := null;
      end if;
    end if;
    insert into public.festival_spectators (reservation_id, show_id, first_name, last_name, kind, child_id)
    values (v_res_id, p_show_id, v_sp_first, v_sp_last, v_kind, v_child);
  end loop;

  return query select v_res_id, v_number, (v_show.capacity - v_booked - v_count)::integer;
end $$;

-- Réservations Festival de la famille connectée
create or replace function public.festival_my_reservations()
returns table (
  reservation_id uuid,
  reservation_number text,
  created_at timestamptz,
  show_id uuid,
  show_title text,
  starts_at timestamptz,
  venue text,
  show_state text,
  spectators jsonb
)
language sql stable security definer set search_path = public
as $$
  select r.id, r.reservation_number, r.created_at, s.id, s.title, s.starts_at, s.venue,
         public.festival_show_state(s.status, s.booking_open, s.cancelled_at, s.archived_at,
                                    s.starts_at, s.capacity, 0),
         coalesce((
           select jsonb_agg(jsonb_build_object('first_name', sp.first_name, 'last_name', sp.last_name, 'kind', sp.kind)
                            order by sp.created_at, sp.last_name, sp.first_name)
           from public.festival_spectators sp where sp.reservation_id = r.id
         ), '[]'::jsonb)
  from public.festival_reservations r
  join public.festival_shows s on s.id = r.show_id
  where auth.uid() is not null and r.profile_id = auth.uid()
  order by s.starts_at desc;
$$;

-- ---------------------------------------------------------------------------
-- Fonctions d'administration (vérification du rôle côté serveur)
-- Elles s'exécutent avec les droits de l'administrateur connecté : les règles
-- RLS ci-dessus s'appliquent en plus du contrôle explicite.
-- ---------------------------------------------------------------------------
create or replace function public.festival_assert_admin()
returns void
language plpgsql stable security definer set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_admin(auth.uid()) then
    raise exception 'Accès réservé aux administrateurs' using errcode = '42501';
  end if;
end $$;

-- Liste des spectacles avec capacités et statistiques
create or replace function public.festival_admin_shows()
returns table (
  id uuid,
  title text,
  description text,
  starts_at timestamptz,
  duration_minutes integer,
  venue text,
  age_recommendation text,
  price text,
  capacity integer,
  max_per_reservation integer,
  status text,
  booking_open boolean,
  cancelled_at timestamptz,
  archived_at timestamptz,
  image_path text,
  image_size integer,
  image_width integer,
  image_height integer,
  image_updated_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  reservations integer,
  spectators integer,
  adults integer,
  children integer,
  remaining integer,
  state text,
  last_emailing_at timestamptz
)
language plpgsql stable set search_path = public
as $$
begin
  perform public.festival_assert_admin();
  return query
    select s.id, s.title, s.description, s.starts_at, s.duration_minutes, s.venue,
           s.age_recommendation, s.price, s.capacity, s.max_per_reservation, s.status,
           s.booking_open, s.cancelled_at, s.archived_at, s.image_path, s.image_size,
           s.image_width, s.image_height, s.image_updated_at, s.created_at, s.updated_at,
           (select count(*) from public.festival_reservations r where r.show_id = s.id)::integer,
           st.total, st.adults, st.children,
           greatest(s.capacity - st.total, 0)::integer,
           public.festival_show_state(s.status, s.booking_open, s.cancelled_at, s.archived_at,
                                      s.starts_at, s.capacity, st.total),
           (select max(e.created_at) from public.festival_emailings e where e.show_id = s.id)
    from public.festival_shows s
    cross join lateral (
      select count(*)::integer as total,
             count(*) filter (where sp.kind = 'adult')::integer as adults,
             count(*) filter (where sp.kind = 'child')::integer as children
      from public.festival_spectators sp where sp.show_id = s.id
    ) st
    order by s.starts_at;
end $$;

-- Récapitulatif avant suppression (spectacles entiers ou uniquement leurs spectateurs)
create or replace function public.festival_deletion_summary(p_show_ids uuid[])
returns table (
  show_id uuid,
  title text,
  starts_at timestamptz,
  reservations integer,
  spectators integer,
  adults integer,
  children integer,
  contacts integer,
  cities integer,
  image_path text,
  image_size integer
)
language plpgsql stable set search_path = public
as $$
begin
  perform public.festival_assert_admin();
  return query
    select s.id, s.title, s.starts_at,
           (select count(*) from public.festival_reservations r where r.show_id = s.id)::integer,
           (select count(*) from public.festival_spectators sp where sp.show_id = s.id)::integer,
           (select count(*) from public.festival_spectators sp where sp.show_id = s.id and sp.kind = 'adult')::integer,
           (select count(*) from public.festival_spectators sp where sp.show_id = s.id and sp.kind = 'child')::integer,
           (select count(distinct r.contact_email) from public.festival_reservations r where r.show_id = s.id)::integer,
           (select count(distinct lower(r.contact_city)) from public.festival_reservations r where r.show_id = s.id)::integer,
           s.image_path, s.image_size
    from public.festival_shows s
    where s.id = any(p_show_ids)
    order by s.starts_at;
end $$;

-- Suppression définitive de spectacles : réservations et spectateurs en cascade,
-- affiches inscrites dans la file de suppression (déclencheur).
create or replace function public.festival_delete_shows(p_show_ids uuid[])
returns table (
  deleted_shows integer,
  deleted_reservations integer,
  deleted_spectators integer,
  queued_paths text[]
)
language plpgsql set search_path = public
as $$
declare
  v_res integer;
  v_sp integer;
  v_shows integer;
  v_paths text[];
begin
  perform public.festival_assert_admin();
  select count(*) into v_res from public.festival_reservations where show_id = any(p_show_ids);
  select count(*) into v_sp from public.festival_spectators where show_id = any(p_show_ids);
  select coalesce(array_agg(image_path), '{}') into v_paths
    from public.festival_shows where id = any(p_show_ids) and image_path is not null;
  delete from public.festival_shows where id = any(p_show_ids);
  get diagnostics v_shows = row_count;
  return query select v_shows, v_res, v_sp, v_paths;
end $$;

-- Suppression de spectateurs ; une réservation qui n'a plus de spectateur est supprimée.
create or replace function public.festival_delete_spectators(p_spectator_ids uuid[])
returns table (deleted_spectators integer, deleted_reservations integer)
language plpgsql set search_path = public
as $$
declare
  v_res_ids uuid[];
  v_sp integer;
  v_res integer;
begin
  perform public.festival_assert_admin();
  select coalesce(array_agg(distinct reservation_id), '{}') into v_res_ids
    from public.festival_spectators where id = any(p_spectator_ids);
  delete from public.festival_spectators where id = any(p_spectator_ids);
  get diagnostics v_sp = row_count;
  delete from public.festival_reservations r
    where r.id = any(v_res_ids)
      and not exists (select 1 from public.festival_spectators sp where sp.reservation_id = r.id);
  get diagnostics v_res = row_count;
  return query select v_sp, v_res;
end $$;

-- Suppression de réservations complètes (spectateurs compris)
create or replace function public.festival_delete_reservations(p_reservation_ids uuid[])
returns table (deleted_spectators integer, deleted_reservations integer)
language plpgsql set search_path = public
as $$
declare
  v_sp integer;
  v_res integer;
begin
  perform public.festival_assert_admin();
  select count(*) into v_sp from public.festival_spectators where reservation_id = any(p_reservation_ids);
  delete from public.festival_reservations where id = any(p_reservation_ids);
  get diagnostics v_res = row_count;
  return query select v_sp, v_res;
end $$;

-- Tous les spectateurs (et réservations) d'un ou plusieurs spectacles, sans supprimer les spectacles
create or replace function public.festival_clear_show_spectators(p_show_ids uuid[])
returns table (deleted_spectators integer, deleted_reservations integer)
language plpgsql set search_path = public
as $$
declare
  v_sp integer;
  v_res integer;
begin
  perform public.festival_assert_admin();
  select count(*) into v_sp from public.festival_spectators where show_id = any(p_show_ids);
  delete from public.festival_reservations where show_id = any(p_show_ids);
  get diagnostics v_res = row_count;
  return query select v_sp, v_res;
end $$;

-- Duplication d'un spectacle (sans réservations ; l'affiche est copiée par l'application)
create or replace function public.festival_duplicate_show(p_show_id uuid)
returns uuid
language plpgsql set search_path = public
as $$
declare
  v_id uuid;
begin
  perform public.festival_assert_admin();
  insert into public.festival_shows (
    title, description, starts_at, duration_minutes, venue, age_recommendation, price,
    capacity, max_per_reservation, status, booking_open
  )
  select left(title || ' (copie)', 150), description, starts_at, duration_minutes, venue,
         age_recommendation, price, capacity, max_per_reservation, 'draft', booking_open
  from public.festival_shows where id = p_show_id
  returning id into v_id;
  if v_id is null then
    raise exception 'Spectacle introuvable' using errcode = 'P0002';
  end if;
  return v_id;
end $$;

-- Rattacher une affiche déjà envoyée dans le bucket à un spectacle.
-- L'ancienne affiche part dans la file de suppression (déclencheur).
create or replace function public.festival_set_show_image(
  p_show_id uuid, p_path text, p_size integer, p_width integer, p_height integer
)
returns text
language plpgsql set search_path = public
as $$
declare
  v_old text;
begin
  perform public.festival_assert_admin();
  if p_path is null or p_path !~ ('^spectacles/' || p_show_id::text || '/[A-Za-z0-9._-]+\.webp$') then
    raise exception 'Chemin d''image invalide' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'festival-images' and name = p_path) then
    raise exception 'Le fichier envoyé est introuvable, recommencez l''envoi' using errcode = 'P0002';
  end if;
  select image_path into v_old from public.festival_shows where id = p_show_id for update;
  if not found then
    raise exception 'Spectacle introuvable' using errcode = 'P0002';
  end if;
  update public.festival_shows
     set image_path = p_path, image_size = p_size, image_width = p_width, image_height = p_height
   where id = p_show_id;
  return v_old;
end $$;

-- Fichiers du bucket festival-images, avec leur spectacle et leur état
create or replace function public.festival_storage_files()
returns table (
  name text,
  size bigint,
  created_at timestamptz,
  show_id uuid,
  show_title text,
  show_archived boolean,
  in_use boolean,
  pending_cleanup boolean,
  cleanup_attempts integer,
  cleanup_error text
)
language plpgsql stable set search_path = public
as $$
begin
  perform public.festival_assert_admin();
  return query
    select o.name::text,
           coalesce((o.metadata->>'size')::bigint, 0),
           o.created_at,
           s.id, s.title, s.archived_at is not null,
           s.id is not null,
           q.path is not null,
           coalesce(q.attempts, 0),
           q.last_error
    from storage.objects o
    left join public.festival_shows s on s.image_path = o.name
    left join public.festival_storage_cleanup q on q.path = o.name
    where o.bucket_id = 'festival-images'
    order by o.created_at desc;
end $$;

-- Inscrire des fichiers inutilisés dans la file (ceux encore utilisés sont ignorés)
create or replace function public.festival_queue_orphans(p_paths text[])
returns text[]
language plpgsql set search_path = public
as $$
declare
  v_paths text[];
begin
  perform public.festival_assert_admin();
  insert into public.festival_storage_cleanup (path, reason)
  select o.name, 'orphan'
  from storage.objects o
  where o.bucket_id = 'festival-images'
    and o.name = any(p_paths)
    and not public.festival_image_in_use(o.name)
  on conflict (path) do nothing;

  select coalesce(array_agg(q.path), '{}') into v_paths
  from public.festival_storage_cleanup q
  where q.path = any(p_paths);
  return v_paths;
end $$;

-- File de suppression en attente
create or replace function public.festival_cleanup_pending()
returns table (path text, reason text, attempts integer, last_error text, created_at timestamptz)
language plpgsql stable set search_path = public
as $$
begin
  perform public.festival_assert_admin();
  return query
    select q.path, q.reason, q.attempts, q.last_error, q.created_at
    from public.festival_storage_cleanup q
    order by q.created_at;
end $$;

-- Après l'appel à l'API Storage : retire de la file les fichiers réellement disparus
-- (ou de nouveau utilisés) et note l'échec pour les autres. Renvoie les chemins encore en attente.
create or replace function public.festival_cleanup_report(p_paths text[], p_error text default null)
returns text[]
language plpgsql set search_path = public
as $$
declare
  v_left text[];
begin
  perform public.festival_assert_admin();
  delete from public.festival_storage_cleanup q
  where q.path = any(p_paths)
    and (
      public.festival_image_in_use(q.path)
      or not exists (select 1 from storage.objects o where o.bucket_id = 'festival-images' and o.name = q.path)
    );

  update public.festival_storage_cleanup q
     set attempts = q.attempts + 1,
         last_attempt_at = now(),
         last_error = coalesce(left(p_error, 500), 'Le fichier est toujours présent dans le stockage')
   where q.path = any(p_paths);

  select coalesce(array_agg(q.path), '{}') into v_left
  from public.festival_storage_cleanup q where q.path = any(p_paths);
  return v_left;
end $$;

-- Destinataires d'un emailing (adresses distinctes des personnes ayant réservé)
create or replace function public.festival_emailing_recipients(p_show_id uuid)
returns table (email text, first_name text, last_name text)
language plpgsql stable set search_path = public
as $$
begin
  perform public.festival_assert_admin();
  return query
    select distinct on (r.contact_email) r.contact_email, r.contact_first_name, r.contact_last_name
    from public.festival_reservations r
    where r.show_id = p_show_id
    order by r.contact_email, r.created_at;
end $$;

-- ---------------------------------------------------------------------------
-- Droits d'exécution
-- ---------------------------------------------------------------------------
revoke execute on function
  public.festival_shows_image_queue(),
  public.festival_image_in_use(text),
  public.festival_show_state(text, boolean, timestamptz, timestamptz, timestamptz, integer, integer),
  public.festival_public_shows(),
  public.festival_has_public_shows(),
  public.festival_book(uuid, text, text, text, text, jsonb),
  public.festival_my_reservations(),
  public.festival_assert_admin(),
  public.festival_admin_shows(),
  public.festival_deletion_summary(uuid[]),
  public.festival_delete_shows(uuid[]),
  public.festival_delete_spectators(uuid[]),
  public.festival_delete_reservations(uuid[]),
  public.festival_clear_show_spectators(uuid[]),
  public.festival_duplicate_show(uuid),
  public.festival_set_show_image(uuid, text, integer, integer, integer),
  public.festival_storage_files(),
  public.festival_queue_orphans(text[]),
  public.festival_cleanup_pending(),
  public.festival_cleanup_report(text[], text),
  public.festival_emailing_recipients(uuid)
from public, anon;

-- Site public (visiteurs non connectés compris)
grant execute on function
  public.festival_show_state(text, boolean, timestamptz, timestamptz, timestamptz, integer, integer),
  public.festival_public_shows(),
  public.festival_has_public_shows(),
  public.festival_book(uuid, text, text, text, text, jsonb)
to anon, authenticated;

-- Utilisateurs connectés (le rôle administrateur est vérifié dans chaque fonction)
grant execute on function
  public.festival_image_in_use(text),
  public.festival_my_reservations(),
  public.festival_assert_admin(),
  public.festival_admin_shows(),
  public.festival_deletion_summary(uuid[]),
  public.festival_delete_shows(uuid[]),
  public.festival_delete_spectators(uuid[]),
  public.festival_delete_reservations(uuid[]),
  public.festival_clear_show_spectators(uuid[]),
  public.festival_duplicate_show(uuid),
  public.festival_set_show_image(uuid, text, integer, integer, integer),
  public.festival_storage_files(),
  public.festival_queue_orphans(text[]),
  public.festival_cleanup_pending(),
  public.festival_cleanup_report(text[], text),
  public.festival_emailing_recipients(uuid)
to authenticated;
