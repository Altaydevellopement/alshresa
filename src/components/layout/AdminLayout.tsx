import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "./AppShell";
import { BrandMark } from "./BrandMark";
import { ADMIN_NAV } from "./adminNav";
import { supabase } from "@/integrations/supabase/client";
import { forceSignOut } from "@/lib/forceLocalSignOut";

/** Layout de l'administration (distinct de l'espace familles). */
export const AdminLayout = () => {
  // Déconnexion : retour à la page d'accueil (même si la session avait déjà expiré)
  const handleLogout = async () => {
    await forceSignOut();
    window.location.replace("/");
  };
  // Densité compacte (boutons 28–32 px, police 12 px, rayons 6–8 px) sur tout l'espace
  // d'administration, y compris les fenêtres et menus rendus hors du layout.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.density = "compact";
    return () => {
      delete root.dataset.density;
    };
  }, []);

  const { data: email } = useQuery({
    queryKey: ["admin-current-email"],
    queryFn: async () => (await supabase.auth.getUser()).data.user?.email ?? "",
  });

  return (
    <AppShell
      brand={<BrandMark to="/admin" subtitle="Administration" tone="admin" />}
      groups={ADMIN_NAV}
      variant="admin"
      userLabel={email || "Administrateur"}
      userSubLabel="Secrétariat — accès administrateur"
      onLogout={handleLogout}
    >
      <Outlet />
    </AppShell>
  );
};
