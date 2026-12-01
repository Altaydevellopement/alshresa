-- ===========================================================================
-- Annonces de l'accueil (page Administration › Notifications)
--
-- L'accueil rédige un message et le publie : une notification est créée pour
-- chaque famille ciblée (onglet Notifications et cloche de l'espace familles).
--
-- - Aucun email n'est envoyé : email_status = 'skipped' (la fonction Edge
--   send-notifications ne traite que les lignes 'pending').
-- - Les règles RLS de la table notifications ne changent pas : l'écriture
--   passe uniquement par ces fonctions, réservées aux administrateurs.
-- - Une même publication est repérée par data->>'announcement_id'.
-- ===========================================================================

-- Publier une annonce. p_audience : 'all' | 'kindergarten' | 'primary' | 'teen'
create or replace function public.admin_publish_notification(
  p_title text,
  p_body text,
  p_link text default null,
  p_audience text default 'all'
)
returns table (announcement_id uuid, recipients integer)
language plpgsql security definer set search_path = public
as $$
declare
  v_id uuid := gen_random_uuid();
  v_count integer;
  v_title text := trim(coalesce(p_title, ''));
  v_body text := trim(coalesce(p_body, ''));
  v_link text := nullif(trim(coalesce(p_link, '')), '');
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Accès réservé aux administrateurs' using errcode = '42501';
  end if;
  if char_length(v_title) < 3 or char_length(v_title) > 120 then
    raise exception 'Le titre doit contenir entre 3 et 120 caractères' using errcode = '22023';
  end if;
  if char_length(v_body) < 3 or char_length(v_body) > 2000 then
    raise exception 'Le message doit contenir entre 3 et 2000 caractères' using errcode = '22023';
  end if;
  if p_audience not in ('all', 'kindergarten', 'primary', 'teen') then
    raise exception 'Public inconnu : %', p_audience using errcode = '22023';
  end if;
  -- Lien interne uniquement (ex. /holiday-reservations), jamais vers un autre site
  if v_link is not null and (left(v_link, 1) <> '/' or left(v_link, 2) = '//') then
    raise exception 'Le lien doit être une page du site, commençant par /' using errcode = '22023';
  end if;

  insert into public.notifications (user_id, type, title, body, link, data, email_status)
  select p.id, 'announcement', v_title, v_body, v_link,
         jsonb_build_object('announcement_id', v_id, 'audience', p_audience, 'author_id', auth.uid()),
         'skipped'
  from public.profiles p
  where not public.is_admin(p.id)
    and (
      p_audience = 'all'
      or exists (
        select 1 from public.children c
        where c.profile_id = p.id
          and public.get_school_class_group(c.school_class)::text = p_audience
      )
    );
  get diagnostics v_count = row_count;

  return query select v_id, v_count;
end $$;

-- Historique des annonces publiées (une ligne par publication)
create or replace function public.admin_list_announcements()
returns table (
  announcement_id uuid,
  title text,
  body text,
  link text,
  audience text,
  created_at timestamptz,
  recipients integer,
  read_count integer
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Accès réservé aux administrateurs' using errcode = '42501';
  end if;
  return query
    select (n.data->>'announcement_id')::uuid,
           min(n.title), min(n.body), min(n.link),
           min(n.data->>'audience'),
           min(n.created_at),
           count(*)::integer,
           count(n.read_at)::integer
    from public.notifications n
    where n.type = 'announcement' and n.data ? 'announcement_id'
    group by n.data->>'announcement_id'
    order by min(n.created_at) desc;
end $$;

-- Retirer une annonce : elle disparaît de l'espace de toutes les familles
create or replace function public.admin_delete_announcement(p_announcement_id uuid)
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  v_count integer;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Accès réservé aux administrateurs' using errcode = '42501';
  end if;
  delete from public.notifications
  where type = 'announcement' and data->>'announcement_id' = p_announcement_id::text;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke execute on function
  public.admin_publish_notification(text, text, text, text),
  public.admin_list_announcements(),
  public.admin_delete_announcement(uuid)
from public, anon;
grant execute on function
  public.admin_publish_notification(text, text, text, text),
  public.admin_list_announcements(),
  public.admin_delete_announcement(uuid)
to authenticated;
