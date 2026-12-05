import { supabase } from "@/integrations/supabase/client";

/**
 * Déconnexion fiable : ferme la session côté serveur si possible, puis efface
 * toujours la session enregistrée sur cet appareil (cas d'une session déjà
 * expirée, fréquent quand l'application installée reste ouverte plusieurs jours).
 */
export const forceSignOut = async () => {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) await supabase.auth.signOut({ scope: "local" });
  } catch {
    // on continue : la session locale est effacée ci-dessous
  }
  try {
    for (const key of Object.keys(localStorage)) {
      if (/^sb-.*-auth-token/.test(key)) localStorage.removeItem(key);
    }
  } catch {
    // stockage indisponible : rien à effacer
  }
};
