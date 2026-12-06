-- =============================================================================
-- Festival : pas de réservation en double
-- =============================================================================
-- À exécuter une fois dans le SQL Editor, après 20261205000000_festival.sql.
--
-- Une même personne (nom, prénom et commune) ne peut réserver qu'une fois pour
-- un même spectacle. Deux homonymes d'une même commune se distinguent par un
-- pseudo, proposé par le formulaire quand le doublon est détecté.
-- Les réservations déjà enregistrées ne sont pas modifiées.
-- =============================================================================

alter table public.festival_reservations
  add column if not exists contact_nickname text
  check (contact_nickname is null or char_length(btrim(contact_nickname)) between 1 and 50);

comment on column public.festival_reservations.contact_nickname is
  'Pseudo facultatif qui distingue deux homonymes d''une même commune';

-- Forme comparable d'un nom ou d'une commune : sans accents, espaces, tirets,
-- apostrophes ni points, en minuscules (« Jean-Philippe » = « jean philippe »).
create or replace function public.festival_name_key(p text)
returns text
language sql immutable parallel safe
set search_path = public
as $$
  select lower(regexp_replace(normalize(btrim(coalesce(p, '')), NFD), '[\u0300-\u036f[:space:]''’`´.-]', '', 'g'))
$$;

-- Nouvelle version de la réservation (paramètre p_contact_nickname en plus)
drop function if exists public.festival_book(uuid, text, text, text, text, jsonb);

create or replace function public.festival_book(
  p_show_id uuid,
  p_contact_first_name text,
  p_contact_last_name text,
  p_contact_email text,
  p_contact_city text,
  p_spectators jsonb,
  p_contact_nickname text default null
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
  v_nick text := nullif(btrim(coalesce(p_contact_nickname, '')), '');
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
  if char_length(v_nick) > 50 then
    raise exception 'Le pseudo est limité à 50 caractères' using errcode = '22023';
  end if;

  -- Pas de doublon : une seule réservation par personne (nom, prénom, commune et
  -- pseudo éventuel) pour un même spectacle. Accents, majuscules, espaces, tirets et
  -- apostrophes ne comptent pas. Le pseudo permet de distinguer deux homonymes.
  if exists (
    select 1 from public.festival_reservations r
    where r.show_id = p_show_id
      and public.festival_name_key(r.contact_last_name) = public.festival_name_key(v_last)
      and public.festival_name_key(r.contact_first_name) = public.festival_name_key(v_first)
      and public.festival_name_key(r.contact_city) = public.festival_name_key(v_city)
      and public.festival_name_key(r.contact_nickname) = public.festival_name_key(v_nick)
  ) then
    raise exception 'Une réservation existe déjà au nom de % % (%) pour ce spectacle.',
      v_first, v_last, v_city || coalesce(', pseudo « ' || v_nick || ' »', '')
      using errcode = '23505', hint = 'festival_duplicate';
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
    contact_nickname, profile_id, created_by_admin
  ) values (
    p_show_id, v_number, v_first, v_last, v_email, v_city,
    v_nick,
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

revoke execute on function public.festival_book(uuid, text, text, text, text, jsonb, text) from public, anon;
grant execute on function public.festival_book(uuid, text, text, text, text, jsonb, text) to anon, authenticated;
grant execute on function public.festival_name_key(text) to anon, authenticated;

-- Prise en compte immédiate par l'API
notify pgrst, 'reload schema';
