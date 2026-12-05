// ===========================================================================
// Fonction festival-emailing — emailing aux personnes ayant réservé un spectacle
//
// Appelée depuis Administration › Festival (annulation, information).
// - « Verify JWT » activé : seul un utilisateur connecté peut l'appeler, et le
//   rôle administrateur est vérifié par la base (festival_emailing_recipients
//   refuse tout non-administrateur). Aucune clé service_role n'est utilisée.
// - Chaque destinataire reçoit un email individuel (Brevo, envoi groupé par
//   messageVersions) : les adresses ne sont jamais visibles des autres.
// - Renvoie le nombre d'envois réussis et la liste des adresses en échec, pour
//   pouvoir relancer uniquement celles-ci.
//
// Secrets (déjà utilisés par les autres fonctions) :
//   BREVO_API_KEY, EMAIL_FROM, EMAIL_TO (adresse de réponse : le secrétariat)
// Ce fichier unique peut aussi être collé tel quel dans l'éditeur du tableau de bord.
// ===========================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.47.0";

const BREVO_URL = "https://api.brevo.com/v3/smtp/email";
const CHUNK = 50;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const parseAddress = (value: string): { name?: string; email: string } => {
  const match = value.match(/^\s*(.*?)\s*<\s*([^>]+)\s*>\s*$/);
  if (match) return { name: match[1] || undefined, email: match[2] };
  return { email: value.trim() };
};

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const toHtml = (message: string) =>
  `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2a24">` +
  escapeHtml(message)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, "<br>")}</p>`)
    .join("") +
  `</div>`;

interface Recipient {
  email: string;
  first_name: string;
  last_name: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);

  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization) return json({ error: "Non autorisé" }, 401);

  const apiKey = Deno.env.get("BREVO_API_KEY");
  const from = Deno.env.get("EMAIL_FROM");
  if (!apiKey || !from) {
    return json({ error: "Envoi d'emails non configuré (BREVO_API_KEY / EMAIL_FROM manquants dans les secrets)." }, 500);
  }
  const replyTo = Deno.env.get("EMAIL_TO") ?? undefined;

  let payload: { show_id?: string; subject?: string; message?: string; only?: string[] | null };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Requête invalide" }, 400);
  }
  const showId = payload.show_id ?? "";
  const subject = (payload.subject ?? "").trim();
  const message = (payload.message ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(showId)) return json({ error: "Spectacle invalide" }, 400);
  if (subject.length < 3 || subject.length > 200) return json({ error: "L'objet doit contenir entre 3 et 200 caractères." }, 400);
  if (message.length < 10 || message.length > 5000) return json({ error: "Le message doit contenir entre 10 et 5 000 caractères." }, 400);

  // Client agissant avec les droits de l'administrateur connecté (clé publique + son jeton)
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? req.headers.get("apikey") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, publicKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: recipientsData, error: recipientsError } = await supabase.rpc("festival_emailing_recipients", {
    p_show_id: showId,
  });
  if (recipientsError) {
    const forbidden = recipientsError.code === "42501";
    return json({ error: forbidden ? "Accès réservé aux administrateurs" : recipientsError.message }, forbidden ? 403 : 500);
  }

  let recipients = (recipientsData ?? []) as Recipient[];
  if (Array.isArray(payload.only) && payload.only.length) {
    const only = new Set(payload.only.map((e) => e.toLowerCase()));
    recipients = recipients.filter((r) => only.has(r.email.toLowerCase()));
  }
  if (recipients.length === 0) return json({ recipients: 0, sent: 0, failed: [] });

  const html = toHtml(message);
  const failed: string[] = [];
  let sent = 0;

  for (let i = 0; i < recipients.length; i += CHUNK) {
    const chunk = recipients.slice(i, i + CHUNK);
    const body: Record<string, unknown> = {
      sender: parseAddress(from),
      subject,
      htmlContent: html,
      messageVersions: chunk.map((r) => ({
        to: [{ email: r.email, name: `${r.first_name} ${r.last_name}`.trim() }],
      })),
    };
    if (replyTo) body.replyTo = parseAddress(replyTo);
    try {
      const res = await fetch(BREVO_URL, {
        method: "POST",
        headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        sent += chunk.length;
      } else {
        console.error(`[festival-emailing] Brevo ${res.status}: ${(await res.text()).slice(0, 300)}`);
        failed.push(...chunk.map((r) => r.email));
      }
    } catch (e) {
      console.error("[festival-emailing] réseau", e);
      failed.push(...chunk.map((r) => r.email));
    }
  }

  // Historique (compteurs uniquement, aucune adresse)
  await supabase.from("festival_emailings").insert({
    show_id: showId,
    subject,
    recipients: recipients.length,
    sent,
    failed: failed.length,
  });

  return json({ recipients: recipients.length, sent, failed });
});
