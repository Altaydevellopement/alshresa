import { useEffect, useState } from "react";
import { Download, Share, SquarePlus } from "lucide-react";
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
  const [iosHelp, setIosHelp] = useState(false);

  useEffect(() => {
    const update = () => force((n) => n + 1);
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);

  if (isStandalone()) return null;
  const ios = isIos();
  if (!ios && !deferredPrompt) return null;

  const install = async () => {
    if (ios) { setIosHelp(true); return; }
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => undefined);
    deferredPrompt = null;
    force((n) => n + 1);
  };

  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={install} className={cn(className)}>
        <Download aria-hidden="true" />
        Installer l'application
      </Button>

      <Dialog open={iosHelp} onOpenChange={setIosHelp}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Installer sur iPhone</DialogTitle>
            <DialogDescription>Deux gestes dans Safari, une seule fois.</DialogDescription>
          </DialogHeader>
          <ol className="space-y-3 text-sm">
            <li className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary-ink" aria-hidden="true">
                <Share className="h-4 w-4" />
              </span>
              <span className="pt-1">Touchez le bouton <strong>Partager</strong> en bas de l'écran.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary-ink" aria-hidden="true">
                <SquarePlus className="h-4 w-4" />
              </span>
              <span className="pt-1">Choisissez <strong>Sur l'écran d'accueil</strong>, puis <strong>Ajouter</strong>.</span>
            </li>
          </ol>
          <p className="text-xs text-muted-foreground">
            L'application s'ouvrira ensuite en plein écran depuis son icône. Le bouton Partager n'existe que dans Safari.
          </p>
          <Button onClick={() => setIosHelp(false)} className="w-full">J'ai compris</Button>
        </DialogContent>
      </Dialog>
    </>
  );
};
