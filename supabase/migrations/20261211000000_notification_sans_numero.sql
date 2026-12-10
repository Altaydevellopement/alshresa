-- ===========================================================================
-- Notifications « Place obtenue » : le numéro de réservation n'est plus affiché
-- aux familles (il reste dans la réservation et dans l'email du secrétariat).
--
-- 1. process_waitlist_slot est redéfinie à l'identique, seul le texte change.
-- 2. Les notifications déjà créées sont nettoyées.
-- ===========================================================================

create or replace function public.process_waitlist_slot(
  p_kind text, p_target uuid, p_date date, p_group public.school_class_group
)
returns integer
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_entry public.waitlist_entries%rowtype;
  v_left integer;
  v_res_id uuid;
  v_number text;
  v_child record;
  v_label text;
  v_booked integer := 0;
begin
  if p_group is null or not public.waitlist_is_open(p_date) or public.is_date_closed(p_date) then
    return 0;
  end if;

  perform public.lock_slot(p_kind, p_target, p_date, p_group);

  loop
    if p_kind = 'wednesday' then
      v_left := coalesce(public.wednesday_capacity(p_target, p_group), 0)
                - public.wednesday_reserved_count(p_target, p_group);
    else
      v_left := coalesce(public.holiday_capacity(p_target, p_group), 0)
                - public.holiday_reserved_count(p_target, p_date, p_group);
    end if;
    exit when v_left <= 0;

    select * into v_entry
    from public.waitlist_entries e
    where e.kind = p_kind
      and coalesce(e.wednesday_id, e.period_id) = p_target
      and e.date = p_date
      and e.class_group = p_group
      and e.status = 'waiting'
    order by e.created_at, e.id
    limit 1
    for update skip locked;
    exit when not found;

    select c.id, c.first_name, c.last_name, c.profile_id into v_child
    from public.children c where c.id = v_entry.child_id;

    -- Déjà réservé entre-temps (par la famille ou l'admin) : on sort de la file
    if (p_kind = 'wednesday' and exists (select 1 from public.wednesday_reservations
          where child_id = v_entry.child_id and wednesday_id = p_target and status = 'confirmed'))
       or (p_kind = 'holiday' and exists (select 1 from public.holiday_reservations
          where child_id = v_entry.child_id and reservation_date = p_date and status = 'confirmed')) then
      update public.waitlist_entries set status = 'cancelled', cancelled_at = now() where id = v_entry.id;
      continue;
    end if;

    v_number := public.new_reservation_number('ATT');
    if p_kind = 'wednesday' then
      insert into public.wednesday_reservations
        (child_id, wednesday_id, without_meal, early_dropoff, status, reservation_number)
      values (v_entry.child_id, p_target, v_entry.without_meal, v_entry.early_dropoff, 'confirmed', v_number)
      returning id into v_res_id;
      v_label := 'le mercredi ' || to_char(p_date, 'DD/MM/YYYY');
    else
      insert into public.holiday_reservations
        (child_id, period_id, reservation_date, without_meal, early_dropoff, status, reservation_number)
      values (v_entry.child_id, p_target, p_date, v_entry.without_meal, v_entry.early_dropoff, 'confirmed', v_number)
      returning id into v_res_id;
      v_label := 'le ' || to_char(p_date, 'DD/MM/YYYY') || ' (vacances)';
    end if;

    update public.waitlist_entries
       set status = 'booked', booked_at = now(), reservation_id = v_res_id
     where id = v_entry.id;

    insert into public.notifications (user_id, type, title, body, link, data)
    values (
      v_child.profile_id,
      'waitlist_booked',
      'Place obtenue pour ' || v_child.first_name,
      'Bonne nouvelle ! Une place s''est libérée ' || v_label || '. '
        || v_child.first_name || ' ' || v_child.last_name
        || ' est désormais inscrit(e) automatiquement. '
        || 'Si vous ne souhaitez plus cette place, merci de prévenir le secrétariat par email.',
      case when p_kind = 'wednesday' then '/wednesday-reservations' else '/holiday-reservations' end,
      jsonb_build_object('kind', p_kind, 'date', p_date, 'child_id', v_entry.child_id,
                         'child_name', v_child.first_name || ' ' || v_child.last_name,
                         'reservation_id', v_res_id, 'reservation_number', v_number,
                         'without_meal', v_entry.without_meal, 'early_dropoff', v_entry.early_dropoff,
                         'waitlist_entry_id', v_entry.id)
    );

    v_booked := v_booked + 1;
  end loop;

  return v_booked;
end;
$$;

update public.notifications
   set body = regexp_replace(body, ' \(réservation n° [^)]*\)', '')
 where type = 'waitlist_booked' and body like '%(réservation n°%';
