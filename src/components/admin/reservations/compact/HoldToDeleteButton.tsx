import { useEffect, useRef, useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/** Durée de l'appui long avant suppression */
const HOLD_MS = 1500;

interface HoldToDeleteButtonProps {
  onConfirm: () => void;
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Bouton de suppression à appui long : une bande se remplit de gauche à droite
 * pendant 1,5 s ; si l'on relâche avant, elle se vide et rien n'est supprimé.
 * Fonctionne à la souris, au toucher et au clavier (Entrée ou Espace maintenus).
 */
export const HoldToDeleteButton = ({ onConfirm, disabled, children, className }: HoldToDeleteButtonProps) => {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | null>(null);
  const done = useRef(false);

  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => clear, []);

  const start = () => {
    if (disabled || timer.current !== null) return;
    done.current = false;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      done.current = true;
      setHolding(false);
      onConfirm();
    }, HOLD_MS);
  };

  const stop = () => {
    if (timer.current === null) return;
    clear();
    setHolding(false);
    if (!done.current) {
      toast.info("Maintenez le bouton appuyé pour confirmer la suppression", { id: "hold-to-delete" });
    }
  };

  const cancelSilently = () => {
    clear();
    setHolding(false);
  };

  return (
    <button
      type="button"
      disabled={disabled}
      aria-describedby="hold-to-delete-hint"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        start();
      }}
      onPointerUp={stop}
      onPointerCancel={cancelSilently}
      onLostPointerCapture={cancelSilently}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === "Enter" || e.key === " ") stop();
      }}
      onBlur={cancelSilently}
      onContextMenu={(e) => e.preventDefault()}
      className={cn(
        "btn-relief relative isolate inline-flex h-9 select-none items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-[4px] border border-button-hover/60 bg-button px-3 text-[13px] font-semibold text-button-foreground",
        "transition-[background-color,transform,box-shadow] duration-160 ease-soft hover:bg-button-hover motion-safe:active:scale-[0.97]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        "disabled:pointer-events-none disabled:opacity-45 [touch-action:none] [-webkit-touch-callout:none]",
        className,
      )}
    >
      {/* Bande de remplissage : linéaire à l'appui, retour rapide au relâchement */}
      <span
        aria-hidden="true"
        data-motion-essential
        className="absolute inset-0 -z-10 bg-destructive/30"
        style={{
          clipPath: holding ? "inset(0 0 0 0)" : "inset(0 100% 0 0)",
          transition: holding
            ? `clip-path ${HOLD_MS}ms linear`
            : "clip-path 200ms cubic-bezier(0.23, 1, 0.32, 1)",
        }}
      />
      <Trash2 className="size-4 shrink-0" aria-hidden="true" />
      {children}
      <span id="hold-to-delete-hint" className="sr-only">
        Maintenez le bouton appuyé une seconde et demie pour supprimer.
      </span>
    </button>
  );
};
