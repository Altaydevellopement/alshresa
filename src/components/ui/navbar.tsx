import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import * as NavigationMenu from "@radix-ui/react-navigation-menu";
import { ArrowRight, ChevronDown, LayoutDashboard, Menu } from "lucide-react";
import { Button } from "./button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "./sheet";
import { IllustratedIcon } from "./IllustratedIcon";
import type { IllustratedIconName } from "@/assets/icons";
import { BrandMark } from "@/components/layout/BrandMark";
import { PUBLIC_ACTIVITIES, PUBLIC_INFO_LINKS } from "@/components/layout/publicNav";
import { useNavbarData } from "./nav/hooks/useNavbarData";
import { cn } from "@/lib/utils";
import { useFestivalProgramVisible, useFestivalVisible } from "@/hooks/festival/useFestivalPublic";

interface MenuEntry {
  key: string;
  label: string;
  href: string;
  icon: IllustratedIconName;
  description?: string;
}

const triggerClass = cn(
  "group inline-flex h-10 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-foreground-secondary transition-colors",
  "hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  "data-[state=open]:bg-hover data-[state=open]:text-foreground",
);

/** Entrée de menu illustrée : pictogramme multicolore, libellé, description. */
const EntryContent = ({ entry }: { entry: MenuEntry }) => (
  <>
    <IllustratedIcon
      name={entry.icon}
      size="md"
      className="mt-0.5 transition-transform duration-200 ease-soft motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:scale-105"
    />
    <span className="min-w-0">
      <span className="block text-sm font-semibold text-foreground">{entry.label}</span>
      {entry.description && <span className="block text-[13px] leading-snug text-muted-foreground">{entry.description}</span>}
    </span>
  </>
);

const entryClass =
  "group flex items-start gap-3 rounded-lg p-2.5 transition-colors hover:bg-hover focus-visible:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const DesktopEntry = ({ entry }: { entry: MenuEntry }) => (
  <li>
    <NavigationMenu.Link asChild>
      <Link to={entry.href} className={entryClass}>
        <EntryContent entry={entry} />
      </Link>
    </NavigationMenu.Link>
  </li>
);

const contentClass = cn(
  "absolute left-0 top-0",
  "data-[motion^=from-]:animate-in data-[motion^=to-]:animate-out data-[motion^=from-]:fade-in data-[motion^=to-]:fade-out",
  "data-[motion=from-end]:slide-in-from-right-8 data-[motion=from-start]:slide-in-from-left-8",
  "data-[motion=to-end]:slide-out-to-right-8 data-[motion=to-start]:slide-out-to-left-8",
);

/**
 * Barre de navigation des pages publiques (accueil, tarifs, règlement, Festival…).
 * Menus déroulants illustrés sur ordinateur, tiroir organisé par rubriques sur mobile.
 * Les pages de l'espace familles utilisent FamilyLayout.
 */
const Navbar = () => {
  const { isAuthenticated } = useNavbarData();
  const [open, setOpen] = useState(false);
  // Festival visible seulement quand un spectacle est à l'affiche
  const { data: festivalVisible } = useFestivalVisible();
  const { data: programVisible } = useFestivalProgramVisible();
  const { pathname } = useLocation();

  // Visiteurs : les activités mènent à la connexion ; familles connectées : directement à la réservation
  const activities: MenuEntry[] = PUBLIC_ACTIVITIES.filter((a) => a.key !== "festival" || festivalVisible).map((a) => ({
    key: a.key,
    label: a.label,
    icon: a.icon,
    description: a.description,
    href: a.key === "festival" || isAuthenticated ? a.href : "/login",
  }));
  const infos: MenuEntry[] = PUBLIC_INFO_LINKS.filter((l) => l.requires !== "festivalProgram" || programVisible).map((l) => ({
    key: l.href,
    ...l,
  }));

  const actions = isAuthenticated ? (
    <Button asChild>
      <Link to="/dashboard">
        <LayoutDashboard aria-hidden="true" />
        Mon espace
      </Link>
    </Button>
  ) : (
    <>
      <Button asChild variant="ghost">
        <Link to="/login">Connexion</Link>
      </Button>
      <Button asChild>
        <Link to="/register">Créer un compte</Link>
      </Button>
    </>
  );

  return (
    <header className="sticky top-0 z-40 material material-edge-bottom pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 md:px-8">
        <BrandMark to="/" subtitle="Pîtres – Le Manoir-sur-Seine" />

        {/* Ordinateur : menus déroulants illustrés */}
        <NavigationMenu.Root className="relative ml-auto hidden lg:block" delayDuration={60} aria-label="Navigation">
          <NavigationMenu.List className="flex items-center gap-0.5">
            <NavigationMenu.Item>
              <NavigationMenu.Trigger className={triggerClass}>
                Activités
                <ChevronDown className="h-3.5 w-3.5 transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden="true" />
              </NavigationMenu.Trigger>
              <NavigationMenu.Content className={contentClass}>
                <div className="w-[540px]">
                  <ul className="grid grid-cols-2 gap-1 p-2.5">
                    {activities.map((e) => <DesktopEntry key={e.key} entry={e} />)}
                  </ul>
                  <div className="flex items-center justify-between gap-3 border-t border-border bg-primary-subtle/60 px-5 py-3 text-[13px]">
                    <span className="text-foreground-secondary">Réservez en quelques clics depuis votre espace familles.</span>
                    <NavigationMenu.Link asChild>
                      <Link to={isAuthenticated ? "/dashboard" : "/login"} className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary-ink hover:underline">
                        {isAuthenticated ? "Mon espace" : "Se connecter"}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </NavigationMenu.Link>
                  </div>
                </div>
              </NavigationMenu.Content>
            </NavigationMenu.Item>

            <NavigationMenu.Item>
              <NavigationMenu.Trigger className={triggerClass}>
                Infos pratiques
                <ChevronDown className="h-3.5 w-3.5 transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden="true" />
              </NavigationMenu.Trigger>
              <NavigationMenu.Content className={contentClass}>
                <ul className="grid w-[500px] grid-cols-2 gap-1 p-2.5">
                  {infos.map((e) => <DesktopEntry key={e.key} entry={e} />)}
                </ul>
              </NavigationMenu.Content>
            </NavigationMenu.Item>

            {festivalVisible && (
              <NavigationMenu.Item>
                {/* Lien direct mis en avant pendant le Festival (className en texte : Slot ne fusionne pas les fonctions) */}
                <NavigationMenu.Link asChild active={pathname === "/festival"}>
                  <Link
                    to="/festival"
                    aria-current={pathname === "/festival" ? "page" : undefined}
                    className={cn(triggerClass, "gap-2", pathname === "/festival" && "bg-primary-subtle text-primary-ink")}
                  >
                    <IllustratedIcon name="ticket" size="xs" />
                    Festival
                  </Link>
                </NavigationMenu.Link>
              </NavigationMenu.Item>
            )}
          </NavigationMenu.List>

          <div className="absolute left-0 top-full pt-2">
            <NavigationMenu.Viewport
              className={cn(
                "relative h-[var(--radix-navigation-menu-viewport-height)] w-[var(--radix-navigation-menu-viewport-width)] origin-top-left overflow-hidden",
                "rounded-xl border border-border bg-popover shadow-lg transition-[width,height] duration-200 ease-soft",
                "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98] data-[state=closed]:zoom-out-[0.98]",
              )}
            />
          </div>
        </NavigationMenu.Root>

        <div className="ml-auto hidden items-center gap-2 sm:flex lg:ml-3">{actions}</div>

        {/* Mobile et tablette : tiroir avec les mêmes rubriques illustrées */}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="ml-auto sm:ml-0 lg:hidden" aria-label="Ouvrir le menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-[88vw] max-w-sm overflow-y-auto overscroll-contain">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SheetDescription className="sr-only">Activités, informations pratiques et connexion</SheetDescription>
            <div className="mt-6 space-y-5">
              {[
                { title: "Activités", entries: activities },
                { title: "Infos pratiques", entries: infos },
              ].map((section) => (
                <nav key={section.title} aria-label={section.title}>
                  <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{section.title}</p>
                  <ul className="space-y-0.5">
                    {section.entries.map((e) => (
                      <li key={e.key}>
                        <Link to={e.href} className={entryClass} onClick={() => setOpen(false)}>
                          <EntryContent entry={e} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
              <div className="flex flex-col gap-2 border-t border-border pt-4">{actions}</div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
};

export { Navbar };
