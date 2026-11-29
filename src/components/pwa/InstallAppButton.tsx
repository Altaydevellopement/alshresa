import { useEffect, useState, type ReactNode } from "react";
import { Download, EllipsisVertical, Share, SquarePlus } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Événement Chrome / Android permettant d'ouvrir la fenêtre d'installation */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// L'événement peut arriver avant que le bouton soit affiché : on le garde ici
let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    listeners.forEach((fn) => fn());
  });
}

const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);

const isIos = () =>
  typeof navigator !== "undefined" &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

const isAndroid = () => typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
const isSamsung = () => typeof navigator !== "undefined" && /SamsungBrowser/i.test(navigator.userAgent);
const isFirefox = () => typeof navigator !== "undefined" && /Firefox|FxiOS/i.test(navigator.userAgent);

type HelpKind = "ios" | "samsung" | "firefox" | "android";

/** Étapes d'installation manuelle selon le navigateur */
const HELP: Record<HelpKind, { title: string; steps: { icon: typeof Share; text: ReactNode }[]; note: string }> = {
  ios: {
    title: "Installer sur iPhone",
    steps: [
      { icon: Share, text: <>Touchez le bouton <strong>Partager</strong> en bas de l'écran.</> },
      { icon: SquarePlus, text: <>Choisissez <strong>Sur l'écran d'accueil</strong>, puis <strong>Ajouter</strong>.</> },
    ],
    note: "L'application s'ouvrira ensuite en plein écran depuis son icône. Le bouton Partager n'existe que dans Safari.",
  },
  samsung: {
    title: "Installer avec Samsung Internet",
    steps: [
      { icon: EllipsisVertical, text: <>Touchez le <strong>menu</strong> (⋮) en bas à droite ou en haut à droite de l'écran.</> },
      { icon: SquarePlus, text: <>Choisissez <strong>Ajouter la page à</strong> (ou <strong>Ajouter à</strong>), puis <strong>Écran d'accueil</strong>.</> },
    ],
    note: "Vous pouvez aussi ouvrir le site dans Chrome : l'installation s'y fait en un seul geste.",
  },
  firefox: {
    title: "Installer avec Firefox",
    steps: [
      { icon: EllipsisVertical, text: <>Touchez le <strong>menu</strong> (⋮) en haut à droite ou en bas à droite de l'écran.</> },
      { icon: SquarePlus, text: <>Choisissez <strong>Installer</strong> ou <strong>Ajouter à l'écran d'accueil</strong>.</> },
    ],
    note: "L'application s'ouvrira ensuite depuis son icône.",
  },
  android: {
    title: "Installer sur Android",
    steps: [
      { icon: EllipsisVertical, text: <>Touchez le <strong>menu</strong> (⋮) en haut à droite ou en bas à droite de l'écran.</> },
      { icon: SquarePlus, text: <>Choisissez <strong>Installer l'application</strong> ou <strong>Ajouter à l'écran d'accueil</strong>.</> },
    ],
    note: "L'application s'ouvrira ensuite en plein écran depuis son icône.",
  },
};

interface InstallAppButtonProps {
  className?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}

/**
 * Bouton « Installer l'application » :
 * - Android / ordinateur : ouvre la fenêtre d'installation du navigateur ;
 * - iPhone / iPad : explique le geste « Sur l'écran d'accueil » de Safari ;
 * - masqué si l'application est déjà installée ou si l'installation n'est pas possible.
 */
export const InstallAppButton = ({ className, variant = "outline", size }: InstallAppButtonProps) => {
  const [, force] = useState(0);
  const [help, setHelp] = useState<HelpKind | null>(null);

  useEffect(() => {
    const update = () => force((n) => n + 1);
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);

  if (isStandalone()) return null;
  const ios = isIos();
  const android = isAndroid();
  // Sur ordinateur, le bouton n'apparaît que si le navigateur propose l'installation
  if (!ios && !android && !deferredPrompt) return null;

  const install = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice.catch(() => undefined);
      deferredPrompt = null;
      force((n) => n + 1);
      return;
    }
    // Pas d'installation directe possible : on explique le geste du navigateur
    setHelp(ios ? "ios" : isSamsung() ? "samsung" : isFirefox() ? "firefox" : "android");
  };
  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={install} className={cn(className)}>
        <Download aria-hidden="true" />
        Installer l'application
      </Button>

      <Dialog open={!!help} onOpenChange={(o) => !o && setHelp(null)}>
        {help && (
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>{HELP[help].title}</DialogTitle>
              <DialogDescription>Deux gestes, une seule fois.</DialogDescription>
            </DialogHeader>
            <ol className="space-y-3 text-sm">
              {HELP[help].steps.map(({ icon: Icon, text }, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary-ink" aria-hidden="true">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="pt-1">{text}</span>
                </li>
              ))}
            </ol>
            <p className="text-xs text-muted-foreground">{HELP[help].note}</p>
            <Button onClick={() => setHelp(null)} className="w-full">J'ai compris</Button>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
};
