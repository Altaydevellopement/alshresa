-- =============================================================================
-- Festival : programme papier à feuilleter (page publique /festivalprogram)
-- =============================================================================
-- À exécuter une fois dans le SQL Editor, après 20261206000000_festival_doublons.sql.
--
-- Principes :
--   * Les pages du programme papier sont des images WebP rangées dans le bucket
--     « festival-images » existant, dossier programme/ (1 Mo maximum chacune,
--     comme les affiches). Elles apparaissent aussi dans Administration ›
--     Festival › Stockage et maintenance.
--   * La page publique s'active et se désactive depuis Administration ›
--     Festival › Programme papier (réglage global_settings.festival_program_enabled).
--     Désactivée, elle n'affiche aucune page aux visiteurs ; les administrateurs
--     gardent un aperçu pour préparer le programme avant de l'ouvrir.
--   * Seuls les administrateurs ajoutent, remplacent, réordonnent ou suppriment
--     des pages (vérifié côté serveur). Toute image retirée part dans la file
--     festival_storage_cleanup, comme les affiches : aucun fichier orphelin.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Réglage : page publique activée ou non (désactivée par défaut)
-- ---------------------------------------------------------------------------
alter table public.global_settings
  add column if not exists festival_program_enabled boolean not null default false;

comment on column public.global_settings.festival_program_enabled is
  'Page publique /festivalprogram (programme papier du Festival) visible par les visiteurs';

-- ---------------------------------------------------------------------------
-- Pages du programme
-- ---------------------------------------------------------------------------
create table if not exists public.festival_program_pages (
  id uuid primary key default gen_random_uuid(),
  -- Ordre d'affichage (les numéros de page sont recalculés à la lecture)
  sort_order integer not null default 0,
  image_path text not null unique check (image_path ~ '^programme/[A-Za-z0-9._-]+\.webp$'),
  image_size integer check (image_size is null or image_size between 1 and 1048576),
  image_width integer check (image_width is null or image_width > 0),
  image_height integer check (image_height is null or image_height > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists festival_program_pages_order_idx
  on public.festival_program_pages(sort_order, created_at);

drop trigger if exists set_updated_at on public.festival_program_pages;
create trigger set_updated_at before update on public.festival_program_pages
  for each row execute function public.set_updated_at();

-- Raisons de suppression de fichier : ajout des pages du programme
alter table public.festival_storage_cleanup drop constraint if exists festival_storage_cleanup_reason_check;
alter table public.festival_storage_cleanup add constraint festival_storage_cleanup_reason_check
  check (reason in ('image_replaced', 'image_removed', 'show_deleted', 'orphan',
                    'program_page_replaced', 'program_page_deleted'));

-- Image remplacée ou page supprimée : l'ancien fichier part dans la file de suppression
create or replace function public.festival_program_pages_image_queue()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    insert into public.festival_storage_cleanup (path, reason)
    values (old.image_path, 'program_page_deleted')
    on conflict (path) do nothing;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.image_path is distinct from new.image_path then
    insert into public.festival_storage_cleanup (path, reason)
    values (old.image_path, 'program_page_replaced')
    on conflict (path) do nothing;
  end if;

  -- Un fichier de nouveau rattaché à une page ne doit plus être supprimé
  delete from public.festival_storage_cleanup where path = new.image_path;
  return new;
end $$;

drop trigger if exists festival_program_pages_image_queue_upd on public.festival_program_pages;
drop trigger if exists festival_program_pages_image_queue_del on public.festival_program_pages;
create trigger festival_program_pages_image_queue_upd
  before insert or update of image_path on public.festival_program_pages
  for each row execute function public.festival_program_pages_image_queue();
create trigger festival_program_pages_image_queue_del
  after delete on public.festival_program_pages
  for each row execute function public.festival_program_pages_image_queue();

-- Un fichier est-il utilisé (affiche d'un spectacle ou page du programme) ?
-- Utilisé par la règle de suppression du Storage et par la file de nettoyage.
create or replace function public.festival_image_in_use(p_name text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.festival_shows where image_path = p_name)
      or exists (select 1 from public.festival_program_pages where image_path = p_name);
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security : administrateurs uniquement (le public passe par les fonctions)
-- ---------------------------------------------------------------------------
alter table public.festival_program_pages enable row level security;
revoke all on public.festival_program_pages from anon;

drop policy if exists "festival_program_pages_admin" on public.festival_program_pages;
create policy "festival_program_pages_admin" on public.festival_program_pages for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- Storage : les administrateurs peuvent aussi déposer dans programme/
-- ---------------------------------------------------------------------------
drop policy if exists "festival_images_admin_insert" on storage.objects;
create policy "festival_images_admin_insert" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'festival-images'
    and public.is_admin(auth.uid())
    and (
      name ~ '^spectacles/[0-9a-f-]{36}/[A-Za-z0-9._-]+\.webp$'
      or name ~ '^programme/[A-Za-z0-9._-]+\.webp$'
    )
  );

-- ---------------------------------------------------------------------------
-- Fonctions publiques
-- ---------------------------------------------------------------------------
create or replace function public.festival_program_enabled()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select gs.festival_program_enabled from public.global_settings gs
                   order by gs.created_at limit 1), false);
$$;

-- Le lien « Programme du Festival » n'apparaît que si la page est activée et contient des pages
create or replace function public.festival_program_visible()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.festival_program_enabled() and exists (select 1 from public.festival_program_pages);
$$;

-- Pages à feuilleter, dans l'ordre. Aucune page pour les visiteurs tant que la
-- page est désactivée ; les administrateurs les voient toujours (aperçu).
create or replace function public.festival_program_pages_public()
returns table (
  id uuid,
  page_number integer,
  image_path text,
  image_width integer,
  image_height integer
)
language sql stable security definer set search_path = public
as $$
  select p.id,
         (row_number() over (order by p.sort_order, p.created_at, p.id))::integer,
         p.image_path, p.image_width, p.image_height
  from public.festival_program_pages p
  where public.festival_program_enabled()
     or coalesce(public.is_admin(auth.uid()), false)
  order by p.sort_order, p.created_at, p.id;
$$;

-- ---------------------------------------------------------------------------
-- Fonctions d'administration (rôle vérifié côté serveur)
-- ---------------------------------------------------------------------------

-- Ajoute une page (déjà envoyée dans le bucket) à la fin du programme
create or replace function public.festival_program_add_page(
  p_path text, p_size integer, p_width integer, p_height integer
)
returns uuid
language plpgsql set search_path = public
as $$
declare
  v_id uuid;
  v_next integer;
begin
  perform public.festival_assert_admin();
  if p_path is null or p_path !~ '^programme/[A-Za-z0-9._-]+\.webp$' then
    raise exception 'Chemin d''image invalide' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'festival-images' and name = p_path) then
    raise exception 'Le fichier envoyé est introuvable, recommencez l''envoi' using errcode = 'P0002';
  end if;
  -- Deux ajouts simultanés ne reçoivent pas le même rang
  perform pg_advisory_xact_lock(hashtext('festival_program_pages'));
  select coalesce(max(sort_order), -1) + 1 into v_next from public.festival_program_pages;
  insert into public.festival_program_pages (sort_order, image_path, image_size, image_width, image_height)
  values (v_next, p_path, p_size, p_width, p_height)
  returning id into v_id;
  return v_id;
end $$;

-- Remplace l'image d'une page (l'ancienne part dans la file de suppression).
-- Renvoie le chemin de l'ancienne image.
create or replace function public.festival_program_set_page_image(
  p_page_id uuid, p_path text, p_size integer, p_width integer, p_height integer
)
returns text
language plpgsql set search_path = public
as $$
declare
  v_old text;
begin
  perform public.festival_assert_admin();
  if p_path is null or p_path !~ '^programme/[A-Za-z0-9._-]+\.webp$' then
    raise exception 'Chemin d''image invalide' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'festival-images' and name = p_path) then
    raise exception 'Le fichier envoyé est introuvable, recommencez l''envoi' using errcode = 'P0002';
  end if;
  select image_path into v_old from public.festival_program_pages where id = p_page_id for update;
  if not found then
    raise exception 'Page introuvable : elle a peut-être été supprimée entre-temps' using errcode = 'P0002';
  end if;
  update public.festival_program_pages
     set image_path = p_path, image_size = p_size, image_width = p_width, image_height = p_height
   where id = p_page_id;
  return v_old;
end $$;

-- Nouvel ordre des pages : la liste doit contenir toutes les pages, une seule fois chacune
create or replace function public.festival_program_reorder(p_page_ids uuid[])
returns void
language plpgsql set search_path = public
as $$
declare
  v_total integer;
  v_given integer;
begin
  perform public.festival_assert_admin();
  perform pg_advisory_xact_lock(hashtext('festival_program_pages'));
  select count(*) into v_total from public.festival_program_pages;
  select count(distinct x) into v_given from unnest(coalesce(p_page_ids, '{}')) as x;
  if v_given <> coalesce(array_length(p_page_ids, 1), 0)
     or v_given <> v_total
     or exists (select 1 from unnest(p_page_ids) as x
                where not exists (select 1 from public.festival_program_pages p where p.id = x)) then
    raise exception 'Le programme a été modifié entre-temps : actualisez la page puis recommencez'
      using errcode = 'P0001';
  end if;
  update public.festival_program_pages p
     set sort_order = o.ord - 1
    from unnest(p_page_ids) with ordinality as o(id, ord)
   where p.id = o.id and p.sort_order is distinct from o.ord - 1;
end $$;

-- Supprime des pages ; renvoie les fichiers inscrits dans la file de suppression
create or replace function public.festival_program_delete_pages(p_page_ids uuid[])
returns text[]
language plpgsql set search_path = public
as $$
declare
  v_paths text[];
begin
  perform public.festival_assert_admin();
  with deleted as (
    delete from public.festival_program_pages where id = any(p_page_ids) returning image_path
  )
  select coalesce(array_agg(image_path), '{}') into v_paths from deleted;
  return v_paths;
end $$;

-- ---------------------------------------------------------------------------
-- Stockage et maintenance : les pages du programme sont reconnues comme utilisées
-- (nouvelle colonne program_page = numéro de la page, sinon null)
-- ---------------------------------------------------------------------------
drop function if exists public.festival_storage_files();
create function public.festival_storage_files()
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
  cleanup_error text,
  program_page integer
)
language plpgsql stable set search_path = public
as $$
begin
  perform public.festival_assert_admin();
  return query
    with pages as (
      select p.image_path,
             (row_number() over (order by p.sort_order, p.created_at, p.id))::integer as page_number
      from public.festival_program_pages p
    )
    select o.name::text,
           coalesce((o.metadata->>'size')::bigint, 0),
           o.created_at,
           s.id, s.title, s.archived_at is not null,
           (s.id is not null or pg.image_path is not null),
           q.path is not null,
           coalesce(q.attempts, 0),
           q.last_error,
           pg.page_number
    from storage.objects o
    left join public.festival_shows s on s.image_path = o.name
    left join pages pg on pg.image_path = o.name
    left join public.festival_storage_cleanup q on q.path = o.name
    where o.bucket_id = 'festival-images'
    order by o.created_at desc;
end $$;

-- ---------------------------------------------------------------------------
-- Droits d'exécution
-- ---------------------------------------------------------------------------
revoke execute on function
  public.festival_program_pages_image_queue(),
  public.festival_program_enabled(),
  public.festival_program_visible(),
  public.festival_program_pages_public(),
  public.festival_program_add_page(text, integer, integer, integer),
  public.festival_program_set_page_image(uuid, text, integer, integer, integer),
  public.festival_program_reorder(uuid[]),
  public.festival_program_delete_pages(uuid[]),
  public.festival_storage_files()
from public, anon;

-- Site public (visiteurs non connectés compris)
grant execute on function
  public.festival_program_enabled(),
  public.festival_program_visible(),
  public.festival_program_pages_public()
to anon, authenticated;

-- Utilisateurs connectés (le rôle administrateur est vérifié dans chaque fonction)
grant execute on function
  public.festival_program_add_page(text, integer, integer, integer),
  public.festival_program_set_page_image(uuid, text, integer, integer, integer),
  public.festival_program_reorder(uuid[]),
  public.festival_program_delete_pages(uuid[]),
  public.festival_storage_files()
to authenticated;

-- Prise en compte immédiate par l'API
notify pgrst, 'reload schema';
