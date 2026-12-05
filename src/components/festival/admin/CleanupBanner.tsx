import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchCleanupPending, festivalKeys } from "@/lib/festival/api";
import { processCleanup } from "@/lib/festival/storage";
import { plural } from "@/lib/festival/format";
import { COMPACT_BTN } from "./ui";

/**
 * Reprise automatique des suppressions de fichiers inachevées (réseau coupé,
 * onglet fermé pendant une suppression…). Affiche un bandeau tant qu'il reste
 * des fichiers à effacer.
 */
export const CleanupBanner = () => {
  const qc = useQueryClient();
  const autoTried = useRef(false);
  const [running, setRunning] = useState(false);

  const pending = useQuery({ queryKey: festivalKeys.cleanup, queryFn: fetchCleanupPending, staleTime: 30_000 });
  const count = pending.data?.length ?? 0;

  const retry = async (silent: boolean) => {
    setRunning(true);
    try {
      const r = await processCleanup();
      await qc.invalidateQueries({ queryKey: festivalKeys.all });
      if (!silent) {
        if (r.remaining.length === 0) {
          toast.success("Fichiers en attente supprimés du stockage.");
        } else {
          toast.error("Certains fichiers n'ont pas pu être supprimés", {
            description: `${plural(r.remaining.length, "fichier")} toujours en attente. ${r.error ?? ""}`.trim(),
          });
        }
      }
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    if (!autoTried.current && count > 0) {
      autoTried.current = true;
      void retry(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  if (count === 0) return null;
  const lastError = pending.data?.find((p) => p.last_error)?.last_error;

  return (
    <div role="status" className="flex flex-wrap items-center gap-2 rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-[12px] text-warning">
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="font-semibold">{plural(count, "fichier")} en attente de suppression dans le stockage.</span>{" "}
        {running ? "Nouvelle tentative en cours…" : lastError ? `Dernière erreur : ${lastError}` : "Une nouvelle tentative est faite automatiquement."}
      </span>
      <Button type="button" variant="outline" className={COMPACT_BTN} loading={running} onClick={() => void retry(false)}>
        {!running && <RotateCcw aria-hidden="true" />}
        Réessayer
      </Button>
    </div>
  );
};
