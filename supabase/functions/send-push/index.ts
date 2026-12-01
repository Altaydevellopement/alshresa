// ===========================================================================
// Fonction send-push — notifications sur les téléphones des familles
//
// Traite la file des notifications (table notifications, push_status = 'pending') :
// annonces publiées par l'accueil et « Place obtenue » (liste d'attente).
// Chaque notification est envoyée à tous les téléphones que la famille a activés.
//
// Appelée :
//   - par la tâche planifiée (Cron) chaque minute ;
//   - par la page Administration › Notifications juste après une publication.
// Elle ne prend aucun paramètre et ne renvoie que des compteurs : « Verify JWT »
// peut rester désactivé, comme pour send-notifications.
//
// Secrets requis (Edge Functions > Secrets) :
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (ex. mailto:accueil@e2rives.fr)
// Ce fichier unique peut aussi être collé tel quel dans l'éditeur du tableau de bord.
// ===========================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.47.0";
import webpush from "npm:web-push@3.6.7";

const BATCH_SIZE = 50;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("VAPID_SUBJECT") ?? "mailto:accueil@e2rives.fr";
  if (!publicKey || !privateKey) return json({ error: "Clés VAPID manquantes dans les secrets" }, 500);
  webpush.setVapidDetails(subject, publicKey, privateKey);

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  try {
    await supabase.rpc("requeue_stuck_push");
    const { data: batch, error } = await supabase.rpc("claim_push_batch", { p_limit: BATCH_SIZE });
    if (error) throw error;

    let sent = 0;
    let skipped = 0;
    let failed = 0;
    let removed = 0;

    for (const n of batch ?? []) {
      const { data: subs } = await supabase
        .from("push_subscriptions")
        .select("id, endpoint, p256dh, auth")
        .eq("user_id", n.user_id);

      if (!subs || subs.length === 0) {
        await supabase.from("notifications").update({ push_status: "skipped" }).eq("id", n.id);
        skipped++;
        continue;
      }

      const payload = JSON.stringify({
        title: n.title,
        body: n.body,
        url: n.link || "/notifications",
        tag: n.id,
      });

      let delivered = 0;
      for (const s of subs) {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
            { TTL: 60 * 60 * 24 * 3, urgency: "normal" },
          );
          delivered++;
          await supabase.from("push_subscriptions").update({ last_success_at: new Date().toISOString() }).eq("id", s.id);
        } catch (e) {
          const status = (e as { statusCode?: number }).statusCode;
          // Téléphone désabonné ou application désinstallée : on oublie l'abonnement
          if (status === 404 || status === 410) {
            await supabase.from("push_subscriptions").delete().eq("id", s.id);
            removed++;
          } else {
            console.error("send-push: envoi refusé", status, (e as Error).message);
          }
        }
      }

      await supabase
        .from("notifications")
        .update(delivered > 0
          ? { push_status: "sent", push_sent_at: new Date().toISOString() }
          : { push_status: "failed" })
        .eq("id", n.id);
      if (delivered > 0) sent++; else failed++;
    }

    return json({ processed: batch?.length ?? 0, sent, skipped, failed, removedSubscriptions: removed });
  } catch (e) {
    console.error("send-push:", e);
    return json({ error: (e as Error).message }, 500);
  }
});
