import { useEffect, useState } from "react";
import { BellOff, BellRing, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { disablePush, enablePush, getPushState, type PushState } from "@/lib/push";
import { cn } from "@/lib/utils";

interface PushToggleProps {
  /** « banner » : bandeau d'invitation (masqué une fois activé) ; « row » : réglage complet */
  variant?: "banner" | "row";
  className?: string;
}

/**
 * Activer / désactiver les notifications sur ce téléphone.
 * Le bandeau ne s'affiche que lorsqu'une activation est possible.
 */
export const PushToggle = ({ variant = "row", className }: PushToggleProps) => {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    getPushState().then((s) => alive && setState(s)).catch(() => alive && setState("unsupported"));
    return () => { alive = false; };
  }, []);

  if (state === null) return null;
  if (variant === "banner" && state !== "off" && state !== "ios-install") return null;

  const enable = async () => {
    setBusy(true);
    try {
      const s = await enablePush();
      setState(s);
      if (s === "on") toast.success("Notifications activées sur cet appareil.");
      else if (s === "denied") toast.info("Notifications bloquées : vous pouvez les autoriser dans les réglages du navigateur.");
    } catch {
      toast.error("Impossible d'activer les notifications sur cet appareil.");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      setState(await disablePush());
      toast.success("Notifications désactivées sur cet appareil.");
    } catch {
      toast.error("Impossible de désactiver les notifications.");
    } finally {
      setBusy(false);
    }
  };

  const text: Record<PushState, { title: string; desc: string }> = {
    off: {
      title: "Recevoir les notifications sur ce téléphone",
      desc: "Soyez prévenu(e) dès qu'une place se libère ou qu'un message de l'accueil est publié.",
    },
    on: {
      title: "Notifications activées sur cet appareil",
      desc: "Les messages de l'accueil et les places obtenues s'affichent comme une application.",
    },
    denied: {
      title: "Notifications bloquées sur cet appareil",
      desc: "Autorisez-les dans les réglages du navigateur (cadenas à côté de l'adresse, puis Notifications).",
    },
    "ios-install": {
      title: "Notifications sur iPhone",
      desc: "Ajoutez d'abord l'application à l'écran d'accueil (bouton « Installer l'application »), puis ouvrez-la depuis son icône.",
    },
    unsupported: {
      title: "Notifications indisponibles",
      desc: "Ce navigateur ne permet pas les notifications. Essayez avec Chrome.",
    },
  };
  const t = text[state];
  const Icon = state === "on" ? BellRing : state === "off" ? Smartphone : BellOff;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-xl border px-4 py-3",
        state === "on" ? "border-border bg-card" : "border-primary-light/60 bg-primary-subtle/50",
        className,
      )}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card text-primary-ink" aria-hidden="true">
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1 basis-[220px]">
        <p className="text-sm font-semibold text-foreground">{t.title}</p>
        <p className="text-[13px] text-foreground-secondary">{t.desc}</p>
      </div>
      {state === "off" && (
        <Button size="sm" onClick={enable} loading={busy} className="ml-auto shrink-0">
          Activer
        </Button>
      )}
      {state === "on" && variant === "row" && (
        <Button size="sm" variant="outline" onClick={disable} loading={busy} className="ml-auto shrink-0">
          Désactiver
        </Button>
      )}
    </div>
  );
};
