import { useEffect, useState } from "react";
import { BellOff, BellRing, Bell } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { enablePush, getPushState, type PushState } from "@/lib/push";

/**
 * Bouton du menu : activer les notifications sur l'appareil en cours.
 * Utile quand la famille change de téléphone ou d'ordinateur : l'activation
 * est propre à chaque appareil.
 */
export const PushMenuButton = () => {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    getPushState().then((s) => alive && setState(s)).catch(() => alive && setState("unsupported"));
    return () => { alive = false; };
  }, []);

  if (state === null || state === "unsupported") return null;

  const onClick = async () => {
    if (state === "ios-install") {
      toast.info("Sur iPhone, ajoutez d'abord l'application à l'écran d'accueil, puis ouvrez-la depuis son icône pour activer les notifications.");
      return;
    }
    if (state === "denied") {
      toast.info("Notifications bloquées : autorisez-les dans les réglages du navigateur (cadenas à côté de l'adresse, puis Notifications).");
      return;
    }
    setBusy(true);
    try {
      // Déjà activé : réenregistre l'appareil pour ce compte (sans effet si rien n'a changé)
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

  const on = state === "on";
  const Icon = on ? BellRing : state === "denied" ? BellOff : Bell;

  return (
    <Button
      variant={on ? "ghost" : "secondary"}
      size="sm"
      className="mb-2 w-full justify-start"
      onClick={onClick}
      loading={busy}
      title={on ? "Les notifications sont activées sur cet appareil" : undefined}
    >
      <Icon aria-hidden="true" />
      {on ? "Notifications activées" : "Activer les notifications"}
    </Button>
  );
};
