-- ===========================================================================
-- Sécurité : alertes du linter Supabase sur les fonctions
--
-- 1. « Function Search Path Mutable » : chaque fonction du schéma public reçoit
--    un search_path fixe (public, extensions, pg_temp), équivalent à celui
--    utilisé aujourd'hui, mais qui ne peut plus être détourné.
--
-- 2. « Public Can Execute SECURITY DEFINER Function » : les visiteurs NON
--    connectés (rôle anon) ne peuvent plus appeler les fonctions SECURITY
--    DEFINER, sauf celles dont le site public a besoin :
--      - inscription : is_email_authorized ;
--      - Festival public : festival_public_shows, festival_has_public_shows,
--        festival_book, festival_show_state, festival_name_key,
--        festival_program_enabled, festival_program_visible,
--        festival_program_pages_public ;
--      - places disponibles des vacances (vue holiday_spots_available) :
--        holiday_capacity, holiday_reserved_count ;
--      - outils de classes : normalize_school_class, get_school_class_group,
--        get_school_class_group_for_period.
--    Les droits des utilisateurs connectés (authenticated) et du serveur
--    (service_role) sont conservés tels quels : seul anon perd l'accès.
--
-- Les fonctions conservées pour anon resteront listées par le linter : c'est
-- voulu (le site public en a besoin, et chacune ne renvoie que des données
-- publiques ou vérifie elle-même ce qu'elle autorise).
-- ===========================================================================

-- 1. search_path fixe
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prokind = 'f'
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
       and not exists (select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) c where c like 'search_path=%')
  loop
    execute format('alter function %s set search_path = public, extensions, pg_temp', r.sig);
  end loop;
end $$;

-- 2. Fonctions SECURITY DEFINER : plus d'exécution par les visiteurs non connectés
do $$
declare
  r record;
  keep_public constant text[] := array[
    'is_email_authorized',
    'festival_public_shows', 'festival_has_public_shows', 'festival_book', 'festival_show_state',
    'festival_name_key', 'festival_program_enabled', 'festival_program_visible', 'festival_program_pages_public',
    'holiday_capacity', 'holiday_reserved_count',
    'normalize_school_class', 'get_school_class_group', 'get_school_class_group_for_period'
  ];
begin
  for r in
    select p.oid, p.oid::regprocedure as sig, p.proname
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prokind = 'f'
       and p.prosecdef
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    continue when r.proname = any (keep_public);
    -- On garde exactement les droits actuels des comptes connectés et du serveur
    if has_function_privilege('authenticated', r.oid, 'EXECUTE') then
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;
    if has_function_privilege('service_role', r.oid, 'EXECUTE') then
      execute format('grant execute on function %s to service_role', r.sig);
    end if;
    execute format('revoke execute on function %s from public, anon', r.sig);
  end loop;
end $$;
