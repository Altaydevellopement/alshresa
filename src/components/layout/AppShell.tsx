import { DevCredit } from "./DevCredit";
import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronDown, LogOut, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { IllustratedIcon } from "@/components/ui/IllustratedIcon";
import { cn } from "@/lib/utils";
import type { NavGroup, NavLinkItem } from "./familyNav";

/** « family » : liens aérés, pictogrammes 24 px. « admin » : barre compacte, pictogrammes 20 px. */
type ShellVariant = "family" | "admin";

interface AppShellProps {
  brand: ReactNode;
  groups: NavGroup[];
  variant?: ShellVariant;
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
    <span className="ml-auto min-w-[20px] rounded-full bg-coral px-1.5 text-center text-[11px] font-bold leading-5 text-foreground">
      {count > 9 ? "9+" : count}
      <span className="sr-only"> non lue{count > 1 ? "s" : ""}</span>
    </span>
  ) : null;

// Toutes les entrées pointent vers des pages finales : correspondance exacte
// (évite que « /admin/reservations » soit actif sur « /admin/reservations/new »).
const isActivePath = (pathname: string, href: string) => pathname.replace(/\/+$/, "") === href;

const SideLink = ({
  item, onNavigate, badge, variant,
}: { item: NavLinkItem; onNavigate?: () => void; badge?: number; variant: ShellVariant }) => {
  const { pathname } = useLocation();
  const active = isActivePath(pathname, item.href);
  const compact = variant === "admin";
  return (
    <NavLink
      to={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex select-none items-center rounded-lg font-medium transition-colors duration-150 [-webkit-touch-callout:none]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        compact ? "gap-2.5 px-2 py-[5px] text-[13px]" : "gap-3 px-2.5 py-[7px] text-sm",
        // Repère bleu à gauche de la rubrique active
        "before:absolute before:inset-y-1.5 before:-left-3 before:w-[3px] before:rounded-r-full before:bg-primary before:opacity-0 before:transition-opacity",
        active
          ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground before:opacity-100"
          : "text-sidebar-foreground hover:bg-hover hover:text-foreground",
      )}
    >
      <IllustratedIcon
        name={item.icon}
        size={compact ? "xs" : "sm"}
        className="transition-transform duration-200 ease-soft motion-safe:group-hover:-translate-y-px motion-safe:group-hover:scale-[1.06]"
      />
      <span className="truncate">{item.label}</span>
      <CountBadge count={badge} />
    </NavLink>
  );
};

const SideGroup = ({
  group, onNavigate, badges, variant,
}: { group: NavGroup; onNavigate?: () => void; badges?: AppShellProps["badges"]; variant: ShellVariant }) => {
  const [open, setOpen] = useState(true);
  if (group.items.length === 0) return null;

  const links = group.items.map((item) => (
    <SideLink key={item.href} item={item} onNavigate={onNavigate} variant={variant} badge={item.badge ? badges?.[item.badge] : undefined} />
  ));

  if (!group.label) return <div className="space-y-0.5">{links}</div>;

  return (
    <div>
      {/* Titre de groupe discret (pas d'icône : les pictogrammes identifient déjà chaque rubrique) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "flex w-full items-center gap-1 rounded-md px-2 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-foreground",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        <span>{group.label}</span>
        <ChevronDown className={cn("ml-auto h-3.5 w-3.5 transition-transform duration-200 ease-soft", open ? "rotate-0" : "-rotate-90")} aria-hidden="true" />
      </button>
      {/* Dépliage en douceur (grille 0fr → 1fr) ; « invisible » retire les liens du parcours clavier une fois replié */}
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity,visibility] duration-200 ease-soft",
          open ? "visible grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="space-y-0.5">{links}</div>
        </div>
      </div>
    </div>
  );
};

const SidebarContent = ({
  brand, groups, variant = "family", secondaryLinks, secondaryTitle, userLabel, userSubLabel, onLogout, footerActions, onNavigate, badges,
}: Omit<AppShellProps, "children" | "topbarExtras" | "mobileTabs"> & { onNavigate?: () => void }) => (
  <div className="flex h-full flex-col">
    <div className="px-4 py-3.5">{brand}</div>
    <nav
      aria-label="Navigation principale"
      className={cn("flex-1 overflow-y-auto overscroll-contain px-3 pb-3", variant === "admin" ? "space-y-3" : "space-y-4")}
    >
      {groups.map((group, i) => (
        <SideGroup key={group.label ?? i} group={group} onNavigate={onNavigate} badges={badges} variant={variant} />
      ))}
      {secondaryLinks && secondaryLinks.length > 0 && (
        <div className="space-y-0.5">
          <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{secondaryTitle ?? "Informations"}</p>
          {secondaryLinks.map((item) => (
            <SideLink key={item.href} item={item} onNavigate={onNavigate} variant="admin" />
          ))}
        </div>
      )}
    </nav>
    <div className="border-t border-sidebar-border p-3">
      <div className="mb-2.5 flex min-w-0 items-center gap-2.5 px-1">
        <IllustratedIcon name="account" size={variant === "admin" ? 28 : 32} />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-foreground">{userLabel}</p>
          {userSubLabel && <p className="truncate text-xs text-muted-foreground">{userSubLabel}</p>}
        </div>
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

      {/* Onglets mobiles : pictogrammes illustrés, rubrique active sur fond lavande */}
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
                  "relative flex select-none flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold [-webkit-touch-callout:none] transition-transform duration-100 ease-soft motion-safe:active:scale-[0.94]",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  active ? "text-primary-ink" : "text-muted-foreground",
                )}
              >
                <span className={cn("relative flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200 ease-soft", active && "bg-primary-subtle")}>
                  <IllustratedIcon name={tab.icon} size="sm" />
                  {count ? <span className="absolute right-2 top-0 h-2.5 w-2.5 rounded-full bg-coral ring-2 ring-card" aria-hidden="true" /> : null}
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
