import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, FileText, Loader2, Trash2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  clearShowSpectators, deleteShows, fetchDeletionSummary, fetchReservations, festivalKeys, type AdminShow,
} from "@/lib/festival/api";
import { exportReservationsExcel, exportReservationsPdf } from "@/lib/festival/export";
import { errorMessage, formatBytes, formatShowDateShort, plural } from "@/lib/festival/format";
import { COMPACT_BTN } from "./ui";

export type DeletionMode = "shows" | "spectators";

const CONFIRM_WORD = "SUPPRIMER";

interface DeletionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shows: AdminShow[];
  /** shows : suppression définitive ; spectators : tous les spectateurs, spectacles conservés */
  mode: DeletionMode;
  onDone?: () => void;
}

/**
 * Récapitulatif, export obligatoire (Excel ou PDF) dès qu'il y a des réservations,
 * puis confirmation par la saisie du mot SUPPRIMER.
 */
export const DeletionDialog = ({ open, onOpenChange, shows, mode, onDone }: DeletionDialogProps) => {
  const qc = useQueryClient();
  const ids = shows.map((s) => s.id);
  const [word, setWord] = useState("");
  const [exported, setExported] = useState<null | "excel" | "pdf">(null);
  const [exporting, setExporting] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setWord("");
      setExported(null);
      setError(null);
    }
  }, [open]);

  const summary = useQuery({
    queryKey: ["festival", "deletion-summary", ...ids],
    queryFn: () => fetchDeletionSummary(ids),
    enabled: open && ids.length > 0,
    staleTime: 0,
  });

  const rows = summary.data ?? [];
  const totals = rows.reduce(
    (acc, r) => ({
      reservations: acc.reservations + r.reservations,
      spectators: acc.spectators + r.spectators,
      adults: acc.adults + r.adults,
      children: acc.children + r.children,
      contacts: acc.contacts + r.contacts,
      cities: acc.cities + r.cities,
      images: acc.images + (r.image_path ? 1 : 0),
      imageBytes: acc.imageBytes + (r.image_size ?? 0),
    }),
    { reservations: 0, spectators: 0, adults: 0, children: 0, contacts: 0, cities: 0, images: 0, imageBytes: 0 },
  );
  const exportRequired = totals.reservations > 0;
  const canConfirm = summary.isSuccess && word.trim().toUpperCase() === CONFIRM_WORD && (!exportRequired || exported) && !running;

  const runExport = async (kind: "excel" | "pdf") => {
    setExporting(true);
    try {
      const reservations = await fetchReservations(ids);
      if (kind === "excel") exportReservationsExcel(shows, reservations);
      else exportReservationsPdf(shows, reservations);
      setExported(kind);
      toast.success(kind === "excel" ? "Export Excel téléchargé." : "Export PDF téléchargé.");
    } catch (e) {
      toast.error("Export impossible", { description: errorMessage(e) });
    } finally {
      setExporting(false);
    }
  };

  const confirm = async () => {
    setRunning(true);
    setError(null);
    try {
      if (mode === "shows") {
        const r = await deleteShows(ids);
        await qc.invalidateQueries({ queryKey: festivalKeys.all });
        if (r.leftoverFiles > 0) {
          const msg =
            `${plural(r.deletedShows, "spectacle supprimé", "spectacles supprimés")} avec leurs réservations, mais ` +
            `${plural(r.leftoverFiles, "fichier n'a", "fichiers n'ont")} pas pu être effacé${r.leftoverFiles > 1 ? "s" : ""} du stockage. ` +
            "Une nouvelle tentative sera faite automatiquement ; vous pouvez aussi la lancer depuis Stockage et maintenance.";
          toast.warning("Suppression incomplète", { description: msg, duration: 12000 });
        } else {
          toast.success(
            `${plural(r.deletedShows, "spectacle supprimé", "spectacles supprimés")} définitivement`,
            {
              description: `${plural(r.deletedReservations, "réservation")}, ${plural(r.deletedSpectators, "spectateur")} et ${plural(totals.images, "image")} effacés.`,
            },
          );
        }
      } else {
        const r = await clearShowSpectators(ids);
        await qc.invalidateQueries({ queryKey: festivalKeys.all });
        toast.success("Spectateurs supprimés", {
          description: `${plural(r?.deleted_reservations ?? 0, "réservation")} et ${plural(r?.deleted_spectators ?? 0, "spectateur")} effacés. Les places sont de nouveau disponibles.`,
        });
      }
      onOpenChange(false);
      onDone?.();
    } catch (e) {
      setError(errorMessage(e));
      await qc.invalidateQueries({ queryKey: festivalKeys.all });
    } finally {
      setRunning(false);
    }
  };

  const title =
    mode === "shows"
      ? shows.length > 1
        ? `Supprimer définitivement ${shows.length} spectacles`
        : "Supprimer définitivement le spectacle"
      : shows.length > 1
        ? `Supprimer tous les spectateurs de ${shows.length} spectacles`
        : "Supprimer tous les spectateurs du spectacle";

  return (
    <Dialog open={open} onOpenChange={(o) => !running && onOpenChange(o)}>
      <DialogContent className="max-h-[92dvh] max-w-xl gap-3 overflow-y-auto p-4 sm:p-5">
        <DialogHeader className="space-y-1 text-left">
          <DialogTitle className="flex items-center gap-2 text-base text-destructive">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            {title}
          </DialogTitle>
          <DialogDescription className="text-[12px]">
            {mode === "shows"
              ? "Cette action est irréversible : les données ci-dessous seront effacées de la base et du stockage."
              : "Les spectacles sont conservés ; toutes leurs réservations et données de spectateurs sont effacées."}
          </DialogDescription>
        </DialogHeader>

        {summary.isLoading ? (
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Calcul du récapitulatif…
          </p>
        ) : summary.isError ? (
          <p className="text-[13px] text-destructive" role="alert">Récapitulatif indisponible : {errorMessage(summary.error)}</p>
        ) : (
          <>
            <div className="overflow-hidden rounded-md border border-border/80">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="h-8 border-b border-border bg-surface/70 text-left text-foreground-secondary">
                    <th className="px-2.5 font-semibold">Spectacle</th>
                    <th className="w-20 px-2 text-right font-semibold">Réserv.</th>
                    <th className="w-24 px-2 text-right font-semibold">Spectateurs</th>
                    {mode === "shows" && <th className="w-20 px-2.5 text-right font-semibold">Affiche</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.show_id} className="h-9 border-b border-border/50 last:border-0">
                      <td className="px-2.5">
                        <span className="block truncate font-semibold">{r.title}</span>
                        <span className="text-muted-foreground">{formatShowDateShort(r.starts_at)}</span>
                      </td>
                      <td className="px-2 text-right tabular-nums">{r.reservations}</td>
                      <td className="px-2 text-right tabular-nums">
                        {r.spectators}
                        <span className="block text-muted-foreground">{r.adults} ad. · {r.children} enf.</span>
                      </td>
                      {mode === "shows" && (
                        <td className="px-2.5 text-right tabular-nums">{r.image_path ? formatBytes(r.image_size) : "—"}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-md bg-destructive-soft/60 px-3 py-2 text-[12px] text-foreground">
              <p className="mb-1 font-semibold text-destructive">Seront supprimés :</p>
              <ul className="list-disc space-y-0.5 pl-4">
                {mode === "shows" && <li>{plural(rows.length, "spectacle")}</li>}
                <li>{plural(totals.reservations, "réservation")}</li>
                <li>
                  {plural(totals.spectators, "spectateur")} ({totals.adults} adulte{totals.adults > 1 ? "s" : ""}, {totals.children} enfant
                  {totals.children > 1 ? "s" : ""}) avec leurs noms et prénoms
                </li>
                <li>
                  les coordonnées associées : {plural(totals.contacts, "adresse email", "adresses email")}, {plural(totals.cities, "commune")}
                </li>
                {mode === "shows" && (
                  <li>
                    {totals.images ? `${plural(totals.images, "affiche")} dans le stockage (${formatBytes(totals.imageBytes)})` : "aucune image dans le stockage"}
                  </li>
                )}
              </ul>
            </div>

            <div className="space-y-1.5">
              <p className="text-[12px] font-semibold">
                1. Exporter les données {exportRequired ? <span className="text-destructive">(obligatoire)</span> : <span className="font-normal text-muted-foreground">(aucune réservation à exporter)</span>}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" className={COMPACT_BTN} onClick={() => void runExport("excel")} disabled={exporting || running}>
                  <FileSpreadsheet aria-hidden="true" /> Export Excel
                </Button>
                <Button type="button" variant="outline" className={COMPACT_BTN} onClick={() => void runExport("pdf")} disabled={exporting || running}>
                  <FileText aria-hidden="true" /> Export PDF
                </Button>
                {exporting && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Export en cours" />}
                {exported && (
                  <span className="flex items-center gap-1 text-[12px] font-semibold text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Export {exported === "excel" ? "Excel" : "PDF"} téléchargé
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="festival-confirm-word" className="text-[12px] font-semibold">
                2. Pour confirmer, saisissez <span className="font-mono text-destructive">{CONFIRM_WORD}</span>
              </Label>
              <Input
                id="festival-confirm-word"
                value={word}
                onChange={(e) => setWord(e.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="h-8 max-w-[220px] rounded-md px-2.5 font-mono text-[13px] md:h-8"
                disabled={exportRequired && !exported}
                placeholder={exportRequired && !exported ? "Exportez d'abord" : CONFIRM_WORD}
              />
            </div>
          </>
        )}

        {error && (
          <p className="rounded-md bg-destructive-soft px-3 py-2 text-[12px] font-semibold text-destructive" role="alert">
            La suppression a échoué : {error}. Aucune confirmation n'a été donnée ; vous pouvez réessayer.
          </p>
        )}

        <DialogFooter className="gap-2 border-t border-border pt-3 sm:gap-2">
          <Button type="button" variant="ghost" className={COMPACT_BTN} onClick={() => onOpenChange(false)} disabled={running}>
            Annuler
          </Button>
          <Button
            type="button"
            className={cn(COMPACT_BTN, "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90")}
            disabled={!canConfirm}
            loading={running}
            onClick={() => void confirm()}
          >
            {!running && <Trash2 aria-hidden="true" />}
            {running ? "Suppression…" : mode === "shows" ? "Supprimer définitivement" : "Supprimer les spectateurs"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
