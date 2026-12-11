-- ===========================================================================
-- Annulation d'un mercredi par la famille
--
-- Règle : une famille peut annuler un mercredi réservé jusqu'au mardi 18 h,
-- 8 jours avant (ex. mercredi 16 décembre → jusqu'au mardi 8 décembre 18 h,
-- heure de Paris). Au-delà, elle doit contacter l'accueil.
--
-- À l'annulation :
--   1. une notification « Annulation enregistrée » est créée pour la famille ;
--      son email (email_status = 'pending') est envoyé AU SECRÉTARIAT par la
--      fonction Edge send-notifications, avec un modèle « annulation » ;
--   2. la réservation est supprimée : le déclencheur existant
--      waitlist_on_wednesday_release attribue alors la place au premier enfant
--      du MÊME GROUPE (maternelle / élémentaire) en liste d'attente.
-- Aucune règle RLS existante n'est modifiée.
-- ===========================================================================

-- Date limite d'annulation d'un mercredi : J-8 à 18 h (heure de Paris)
create or replace function public.wednesday_cancel_deadline(p_date date)
returns timestamptz
language sql immutable
as $$
  select ((p_date - 8)::timestamp + time '18:00') at time zone 'Europe/Paris';
$$;

-- Annulation par la famille. Renvoie { status: 'cancelled' | 'too_late' | 'not_found', deadline }
create or replace function public.cancel_wednesday_reservation(p_reservation_id uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_res public.wednesday_reservations%rowtype;
  v_child public.children%rowtype;
  v_date date;
  v_deadline timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;

  select * into v_res from public.wednesday_reservations
   where id = p_reservation_id and status = 'confirmed'
   for update;
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  select * into v_child from public.children where id = v_res.child_id;
  -- Uniquement les réservations des enfants de la famille connectée
  if v_child.id is null or v_child.profile_id <> auth.uid() then
    return jsonb_build_object('status', 'not_found');
  end if;

  select date into v_date from public.available_wednesdays where id = v_res.wednesday_id;
  v_deadline := public.wednesday_cancel_deadline(v_date);
  if now() >= v_deadline then
    return jsonb_build_object('status', 'too_late', 'deadline', v_deadline);
  end if;

  -- Trace pour la famille + email au secrétariat (send-notifications)
  insert into public.notifications (user_id, type, title, body, link, data)
  values (
    v_child.profile_id,
    'wednesday_cancelled',
    'Annulation enregistrée pour ' || v_child.first_name,
    'La réservation de ' || v_child.first_name || ' ' || v_child.last_name || ' pour le mercredi '
      || to_char(v_date, 'DD/MM/YYYY') || ' est annulée. Le secrétariat en a été informé.',
    '/wednesday-reservations',
    jsonb_build_object(
      'kind', 'wednesday',
      'child_id', v_child.id,
      'child_name', v_child.first_name || ' ' || v_child.last_name,
      'school_class', v_child.school_class,
      'date', v_date,
      'reservation_number', v_res.reservation_number,
      'without_meal', coalesce(v_res.without_meal, false),
      'early_dropoff', coalesce(v_res.early_dropoff, false)
    )
  );

  -- Suppression : le déclencheur attribue la place à la liste d'attente du même groupe
  delete from public.wednesday_reservations where id = v_res.id;

  return jsonb_build_object('status', 'cancelled', 'deadline', v_deadline);
end $$;

revoke execute on function public.cancel_wednesday_reservation(uuid) from public, anon;
grant execute on function public.cancel_wednesday_reservation(uuid) to authenticated;
grant execute on function public.wednesday_cancel_deadline(date) to anon, authenticated;
