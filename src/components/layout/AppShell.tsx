import { DevCredit } from "./DevCredit";
import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronDown, LogOut, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { NavGroup, NavLinkItem } from "./familyNav";

interface AppShellProps {
  brand: ReactNode;
  groups: NavGroup[];
  /** Liens secondaires en bas de la barre latérale */
  secondaryLinks?: NavLinkItem[];
  secondaryTitle?: string;
  /** Bloc utilisateur (nom, rôle) */
  userLabel: string;
  userSubLabel?: string;
  onLogout: () => void;
  /** Actions affichées au-dessus de « Se déconnecter » (ex. activer les notifications) */
  footerActions?: ReactNode;
  /** Éléments affichés à droite de la barre supérieure (ex. cloche) */
  topbarExtras?: ReactNode;
  /** Onglets de la barre inférieure mobile (familles) */
  mobileTabs?: NavLinkItem[];
  badges?: Partial<Record<NonNullable<NavLinkItem["badge"]>, number>>;
  children: ReactNode;
}

const CountBadge = ({ count }: { count?: number }) =>
  count && count > 0 ? (
    <span className="ml-auto min-w-[20px] rounded-full bg-primary px-1.5 text-center text-[11px] font-bold leading-5 text-primary-foreground">
      {count > 9 ? "9+" : count}
      <span className="sr-only"> non lue{count > 1 ? "s" : ""}</span>
    </span>
  ) : null;

// Toutes les entrées pointent vers des pages finales : correspondance exacte
// (évite que « /admin/reservations » soit actif sur « /admin/reservations/new »).
const isActivePath = (pathname: string, href: string) => pathname.replace(/\/+$/, "") === href;

const SideLink = ({ item, onNavigate, badge }: { item: NavLinkItem; onNavigate?: () => void; badge?: number }) => {
  const { pathname } = useLocation();
  const active = isActivePath(pathname, item.href);
  return (
    <NavLink
      to={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex select-none items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-medium transition-colors [-webkit-touch-callout:none]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
          : "text-sidebar-foreground hover:bg-hover hover:text-foreground",
      )}
    >
      <item.icon className={cn("h-4 w-4 shrink-0", active ? "text-primary" : "text-muted-foreground")} strokeWidth={1.75} aria-hidden="true" />
      <span className="truncate">{item.label}</span>
      <CountBadge count={badge} />
    </NavLink>
  );
};

const SideGroup = ({ group, onNavigate, badges }: { group: NavGroup; onNavigate?: () => void; badges?: AppShellProps["badges"] }) => {
  const { pathname } = useLocation();
  const containsActive = group.items.some((i) => isActivePath(pathname, i.href));
  const [open, setOpen] = useState(true);
  if (group.items.length === 0) return null;

  if (!group.label) {
    return (
      <div className="space-y-0.5">
        {group.items.map((item) => (
          <SideLink key={item.href} item={item} onNavigate={onNavigate} badge={item.badge ? badges?.[item.badge] : undefined} />
        ))}
      </div>
    );
  }

  const GroupIcon = group.icon;
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-semibold transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          containsActive ? "text-foreground" : "text-sidebar-foreground hover:bg-hover hover:text-foreground",
        )}
      >
        {GroupIcon && <GroupIcon className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />}
        <span>{group.label}</span>
        <ChevronDown className={cn("ml-auto h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 ease-soft", open ? "rotate-0" : "-rotate-90")} aria-hidden="true" />
      </button>
      {/* Dépliage en douceur (grille 0fr → 1fr) ; « invisible » retire les liens du parcours clavier une fois replié */}
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity,visibility] duration-200 ease-soft",
          open ? "visible grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="mt-0.5 ml-[1.05rem] space-y-0.5 border-l border-sidebar-border pl-2.5">
            {group.items.map((item) => (
              <SideLink key={item.href} item={item} onNavigate={onNavigate} badge={item.badge ? badges?.[item.badge] : undefined} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const SidebarContent = ({
  brand, groups, secondaryLinks, secondaryTitle, userLabel, userSubLabel, onLogout, footerActions, onNavigate, badges,
}: Omit<AppShellProps, "children" | "topbarExtras" | "mobileTabs"> & { onNavigate?: () => void }) => (
  <div className="flex h-full flex-col">
    <div className="border-b border-sidebar-border px-4 py-3.5">{brand}</div>
    <nav aria-label="Navigation principale" className="flex-1 divide-y divide-sidebar-border overflow-y-auto overscroll-contain px-3 [&>*]:py-3">
      {groups.map((group, i) => (
        <SideGroup key={group.label ?? i} group={group} onNavigate={onNavigate} badges={badges} />
      ))}
      {secondaryLinks && secondaryLinks.length > 0 && (
        <div className="space-y-0.5">
          <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{secondaryTitle ?? "Informations"}</p>
          {secondaryLinks.map((item) => (
            <SideLink key={item.href} item={item} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </nav>
    <div className="border-t border-sidebar-border p-3">
      <div className="mb-2.5 min-w-0 px-1">
        <p className="truncate text-[13px] font-semibold text-foreground">{userLabel}</p>
        {userSubLabel && <p className="truncate text-xs text-muted-foreground">{userSubLabel}</p>}
      </div>
      {footerActions}
      <Button variant="outline" size="sm" className="w-full justify-start" onClick={onLogout}>
        <LogOut aria-hidden="true" />
        Se déconnecter
      </Button>
    </div>
  </div>
);

/** Structure commune : barre latérale (desktop), barre supérieure + tiroir + onglets (mobile). */
export const AppShell = (props: AppShellProps) => {
  const { brand, topbarExtras, mobileTabs, badges, children } = props;
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:shadow-lg"
      >
        Aller au contenu
      </a>

      {/* Barre latérale desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-sidebar-border bg-sidebar lg:block">
        <SidebarContent {...props} />
      </aside>

      {/* Barre supérieure mobile / tablette */}
      <header className="sticky top-0 z-30 material material-edge-bottom pt-[env(safe-area-inset-top)] lg:hidden">
        <div className="flex h-14 items-center gap-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Ouvrir le menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[85vw] max-w-xs overscroll-contain p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SheetDescription className="sr-only">Navigation de l'application</SheetDescription>
            <SidebarContent {...props} onNavigate={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>
        <div className="min-w-0 flex-1">{brand}</div>
        {topbarExtras}
      </div>
      </header>

      {/* Barre supérieure desktop (actions) */}
      {topbarExtras && (
        <div className="sticky top-0 z-30 hidden h-14 items-center justify-end gap-2 material material-edge-bottom px-6 lg:ml-64 lg:flex">
          {topbarExtras}
        </div>
      )}

      <main id="contenu" tabIndex={-1} className={cn("lg:ml-64 focus:outline-none", mobileTabs && "pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0")}>
        <div className="mx-auto w-full max-w-[1320px] px-4 py-5 md:px-6 md:py-6 xl:px-8 animate-page-in" key={pathname}>
          {children}
        </div>
        <DevCredit className="pb-5" />
      </main>

      {/* Onglets mobiles */}
      {mobileTabs && (
        <nav
          aria-label="Raccourcis"
          className="fixed inset-x-0 bottom-0 z-30 grid material material-edge-top lg:hidden"
          style={{ gridTemplateColumns: `repeat(${mobileTabs.length}, minmax(0, 1fr))`, paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          {mobileTabs.map((tab) => {
            const active = isActivePath(pathname, tab.href);
            const count = tab.badge ? badges?.[tab.badge] : undefined;
            return (
              <Link
                key={tab.href}
                to={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex select-none flex-col items-center gap-0.5 py-2 text-[11px] font-semibold [-webkit-touch-callout:none] transition-transform duration-100 ease-soft motion-safe:active:scale-[0.94]",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  active ? "text-primary-ink" : "text-muted-foreground",
                )}
              >
                <span className={cn("relative flex h-7 w-12 items-center justify-center rounded-lg transition-colors duration-200 ease-soft", active && "bg-primary-subtle")}>
                  <tab.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  {count ? <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-card" aria-hidden="true" /> : null}
                </span>
                {tab.label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
};
