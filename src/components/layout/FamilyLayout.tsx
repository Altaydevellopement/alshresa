import { useMemo } from "react";
import { Outlet } from "react-router-dom";
import { AppShell } from "./AppShell";
import { BrandMark } from "./BrandMark";
import { FAMILY_NAV, INFO_LINKS, MOBILE_TABS, type NavGroup } from "./familyNav";
import { useFamilyProfile } from "./useFamilyProfile";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { useNotifications } from "@/hooks/notifications/useNotifications";
import { useAuth } from "@/hooks/useAuth";
import { PushMenuButton } from "@/components/pwa/PushMenuButton";
import { useFestivalProgramVisible, useFestivalVisible } from "@/hooks/festival/useFestivalPublic";

/** Layout de l'espace familles (toutes les pages après connexion). */
export const FamilyLayout = () => {
  const { signOut } = useAuth();
  const { data: profile } = useFamilyProfile();
  const { unreadCount } = useNotifications(true);
  // Le lien Festival n'apparaît que lorsqu'un spectacle est à l'affiche
  const { data: festivalVisible } = useFestivalVisible();
  // Le programme papier n'apparaît que lorsque sa page est activée et contient des pages
  const { data: programVisible } = useFestivalProgramVisible();
  const infoLinks = useMemo(
    () => INFO_LINKS.filter((l) => l.requires !== "festivalProgram" || programVisible),
    [programVisible],
  );

  // La navigation suit les droits réels du compte (accès mercredis / rendez-vous)
  const groups: NavGroup[] = useMemo(
    () =>
      FAMILY_NAV.map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          if (item.requires === "wednesday") return !profile?.hide_wednesday_access;
          if (item.requires === "rdv") return !profile?.hide_rdv_access;
          if (item.requires === "festival") return !!festivalVisible;
          return true;
        }),
      })),
    [profile, festivalVisible],
  );

  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ");

  // signOut redirige vers l'accueil une fois la session fermée
  const handleLogout = () => signOut();

  return (
    <AppShell
      brand={<BrandMark to="/dashboard" subtitle="Espace familles" />}
      groups={groups}
      variant="family"
      secondaryLinks={infoLinks}
      userLabel={fullName || profile?.email || "Mon compte"}
      userSubLabel={fullName ? profile?.email : undefined}
      onLogout={handleLogout}
      footerActions={<PushMenuButton />}
      topbarExtras={<NotificationBell />}
      mobileTabs={MOBILE_TABS.filter((t) => t.requires !== "wednesday" || !profile?.hide_wednesday_access)}
      badges={{ notifications: unreadCount }}
    >
      <Outlet />
    </AppShell>
  );
};

export default FamilyLayout;
