-- ===========================================================================
-- Sécurité : suppression de la vue public.profiles_with_emails
--
-- Le linter Supabase la signale (« Exposed Auth Users ») : une vue du schéma
-- public qui lit auth.users. Elle filtrait déjà sur les administrateurs, mais
-- elle n'est plus utilisée : la page Administration › Familles récupère les
-- emails par la fonction public.get_user_emails, réservée aux administrateurs.
-- ===========================================================================
drop view if exists public.profiles_with_emails;
