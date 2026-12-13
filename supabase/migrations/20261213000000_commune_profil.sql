-- ===========================================================================
-- Commune de la famille (profil)
--
-- Valeurs possibles : Amfreville-sous-les-Monts, Pîtres, Le Manoir-sur-Seine.
-- Par défaut « Pîtres » : les comptes existants la reçoivent automatiquement,
-- comme ceux importés plus tard depuis l'ancienne base.
-- À l'inscription, la commune choisie est lue dans les métadonnées (city).
-- ===========================================================================

alter table public.profiles
  add column if not exists city text not null default 'Pîtres'
    constraint profiles_city_check check (city in ('Amfreville-sous-les-Monts', 'Pîtres', 'Le Manoir-sur-Seine'));

-- Création du profil à l'inscription : commune choisie (ou Pîtres par défaut)
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_city text := nullif(trim(new.raw_user_meta_data->>'city'), '');
begin
  if v_city is null or v_city not in ('Amfreville-sous-les-Monts', 'Pîtres', 'Le Manoir-sur-Seine') then
    v_city := 'Pîtres';
  end if;
  insert into public.profiles (id, first_name, last_name, automatic_payment, accepted_cgu,
                               hide_rdv_access, hide_wednesday_access, city)
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data->>'firstName'), ''),
    nullif(trim(new.raw_user_meta_data->>'lastName'), ''),
    coalesce((new.raw_user_meta_data->>'automaticPayment')::boolean, false),
    coalesce((new.raw_user_meta_data->>'acceptedCgu')::boolean, false),
    false,
    false,
    v_city
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
