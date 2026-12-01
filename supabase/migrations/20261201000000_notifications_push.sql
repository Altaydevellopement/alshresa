-- ===========================================================================
-- Notifications push (affichées sur le téléphone, comme une application)
--
-- 1. push_subscriptions : les téléphones / navigateurs qui ont accepté les
--    notifications. Chaque famille ne voit et ne gère que les siens.
-- 2. notifications.push_status : file d'envoi traitée par la fonction Edge
--    send-push (annonces de l'accueil et « Place obtenue »).
--    Les notifications déjà existantes sont marquées 'skipped' : rien d'ancien
--    n'est envoyé sur les téléphones.
-- Aucune règle RLS existante n'est modifiée.
-- ===========================================================================

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_success_at timestamptz
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "push_select_own_or_admin" on public.push_subscriptions for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));
create policy "push_delete_own" on public.push_subscriptions for delete to authenticated
  using (user_id = auth.uid());
-- Écriture : uniquement via register_push_subscription (ci-dessous)

-- File d'envoi push
alter table public.notifications
  add column push_status text not null default 'pending'
    check (push_status in ('pending', 'sending', 'sent', 'skipped', 'failed')),
  add column push_sent_at timestamptz,
  add column push_claimed_at timestamptz;
update public.notifications set push_status = 'skipped' where push_status = 'pending';
create index notifications_push_pending_idx on public.notifications (created_at) where push_status = 'pending';

-- Enregistrer (ou ré-attribuer) le téléphone de l'utilisateur connecté
create or replace function public.register_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null
)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  if p_endpoint is null or left(p_endpoint, 8) <> 'https://' or char_length(p_endpoint) > 1000
     or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then
    raise exception 'Abonnement invalide' using errcode = '22023';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, created_at = now();
end $$;

-- Retirer le téléphone (désactivation par la famille)
create or replace function public.unregister_push_subscription(p_endpoint text)
returns void
language sql security definer set search_path = public
as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- Réservé à la fonction send-push : prend un lot de notifications à envoyer.
-- FOR UPDATE SKIP LOCKED : deux envois simultanés ne prennent jamais la même ligne.
create or replace function public.claim_push_batch(p_limit integer default 50)
returns table (id uuid, user_id uuid, type text, title text, body text, link text)
language sql security definer set search_path = public
as $$
  update public.notifications n
     set push_status = 'sending', push_claimed_at = now()
   where n.id in (
     select x.id from public.notifications x
      where x.push_status = 'pending'
      order by x.created_at
      limit greatest(1, least(p_limit, 200))
      for update skip locked
   )
  returning n.id, n.user_id, n.type, n.title, n.body, n.link;
$$;

-- Remet en file les lots restés « en cours » (fonction interrompue)
create or replace function public.requeue_stuck_push()
returns integer
language sql security definer set search_path = public
as $$
  with r as (
    update public.notifications set push_status = 'pending'
     where push_status = 'sending' and push_claimed_at < now() - interval '10 minutes'
    returning 1
  ) select count(*)::integer from r;
$$;

revoke execute on function
  public.register_push_subscription(text, text, text, text),
  public.unregister_push_subscription(text),
  public.claim_push_batch(integer),
  public.requeue_stuck_push()
from public, anon;
grant execute on function
  public.register_push_subscription(text, text, text, text),
  public.unregister_push_subscription(text)
to authenticated;
revoke execute on function public.claim_push_batch(integer), public.requeue_stuck_push() from authenticated;
grant execute on function public.claim_push_batch(integer), public.requeue_stuck_push() to service_role;
grant select, delete, update on public.push_subscriptions to service_role;
