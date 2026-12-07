import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Eraser, ExternalLink, HardDrive, RefreshCw, Search, Theater, Trash2 } from "lucide-react";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/design";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { deleteStorageFiles, fetchStorageFiles, festivalKeys, type StorageFile } from "@/lib/festival/api";
import { errorMessage, formatBytes, formatShowDateShort, plural } from "@/lib/festival/format";
import { festivalImageUrl, fileNameFromPath } from "@/lib/festival/storage";
import { CleanupBanner } from "@/components/festival/admin/CleanupBanner";
import { COMPACT_BTN, CountPill, RowAction, TableCheckbox, Thumb } from "@/components/festival/admin/ui";

type Filter = "all" | "unused" | "used";
const DANGER_BTN = "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90";

/**
 * Stockage et maintenance : uniquement le bucket festival-images.
 * Aucun autre fichier de l'application n'est listé ni supprimable ici.
 */
const AdminFestivalStorage = () => {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [toDelete, setToDelete] = useState<StorageFile[] | null>(null);
  const [deleting, setDeleting] = useState(false);

  const files = useQuery({ queryKey: festivalKeys.storage, queryFn: fetchStorageFiles });
  const all = useMemo(() => files.data ?? [], [files.data]);
  const unused = all.filter((f) => !f.in_use);

  const stats = {
    count: all.length,
    total: all.reduce((n, f) => n + Number(f.size), 0),
    unused: unused.length,
    recoverable: unused.reduce((n, f) => n + Number(f.size), 0),
  };
  const average = stats.count ? Math.round(stats.total / stats.count) : 0;

  const rows = all.filter((f) => (filter === "all" ? true : filter === "unused" ? !f.in_use : f.in_use));
  const selectable = rows.filter((f) => !f.in_use).map((f) => f.name);
  const selectedFiles = all.filter((f) => selected.includes(f.name));
  const allSelected = selectable.length > 0 && selectable.every((n) => selected.includes(n));
  const headerState: boolean | "indeterminate" = allSelected ? true : selectable.some((n) => selected.includes(n)) ? "indeterminate" : false;

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: festivalKeys.all });
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const r = await deleteStorageFiles(toDelete);
      if (r.remaining.length === 0) {
        toast.success(`${plural(r.removed.length, "image supprimée", "images supprimées")} du stockage`, {
          description: `${formatBytes(toDelete.reduce((n, f) => n + Number(f.size), 0))} libérés.`,
        });
      } else {
        toast.error("Suppression incomplète", {
          description: `${plural(r.remaining.length, "fichier")} n'ont pas pu être supprimés (${r.error ?? "erreur inconnue"}). Ils restent en attente et seront retentés.`,
        });
      }
      setSelected((s) => s.filter((n) => !r.removed.includes(n)));
      setToDelete(null);
    } catch (e) {
      toast.error("Suppression impossible", { description: errorMessage(e) });
    } finally {
      setDeleting(false);
      await refresh();
    }
  };

  const usedInDeletion = toDelete?.filter((f) => f.in_use && f.program_page == null) ?? [];
  const pagesInDeletion = toDelete?.filter((f) => f.in_use && f.program_page != null) ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={HardDrive}
        eyebrow="Festival"
        title="Stockage et maintenance"
        description="Espace occupé par les affiches et les pages du programme papier du Festival (bucket festival-images uniquement). Repérez et supprimez les images qui ne servent plus."
        actions={
          <>
            <Button asChild variant="outline" className={COMPACT_BTN}>
              <Link to="/admin/festival"><Theater aria-hidden="true" /> Spectacles</Link>
            </Button>
            <Button variant="outline" className={COMPACT_BTN} onClick={() => void refresh()} disabled={files.isFetching}>
              <RefreshCw className={cn(files.isFetching && "animate-spin")} aria-hidden="true" /> Actualiser
            </Button>
          </>
        }
      />

      <CleanupBanner />

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border/80 bg-border/60 text-[12px] sm:grid-cols-5">
        {[
          ["Images stockées", String(stats.count)],
          ["Espace occupé", formatBytes(stats.total)],
          ["Taille moyenne", stats.count ? formatBytes(average) : "—"],
          ["Images inutilisées", String(stats.unused)],
          ["Espace récupérable", formatBytes(stats.recoverable)],
        ].map(([label, value], i) => (
          <div key={label} className={cn("bg-card px-3 py-2", i === 4 && "col-span-2 sm:col-span-1")}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={cn("text-[15px] font-bold tabular-nums", i >= 3 && stats.unused > 0 ? "text-warning" : "text-foreground")}>
              {files.isLoading ? "…" : value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-[30px] items-center rounded-md border border-border bg-surface/60 p-0.5" role="group" aria-label="Filtrer les images">
            {([["all", "Toutes"], ["unused", "Inutilisées"], ["used", "Utilisées"]] as const).map(([v, label]) => (
              <button
                key={v}
                type="button"
                aria-pressed={filter === v}
                onClick={() => setFilter(v)}
                className={cn(
                  "h-[24px] rounded-[4px] px-2.5 text-[12px] font-semibold transition-colors",
                  filter === v ? "bg-card text-primary-ink shadow-xs" : "text-foreground-secondary hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <Button variant="outline" className={COMPACT_BTN} onClick={() => { setFilter("unused"); void refresh(); }}>
            <Search aria-hidden="true" /> Rechercher les images inutilisées
          </Button>
          <CountPill>
            {plural(rows.length, "image")}
            {selectedFiles.length > 0 && <span className="ml-1">· {selectedFiles.length} sélectionnée{selectedFiles.length > 1 ? "s" : ""}</span>}
          </CountPill>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="destructive" className={COMPACT_BTN} disabled={!selectedFiles.length} onClick={() => setToDelete(selectedFiles)}>
            <Trash2 aria-hidden="true" /> Supprimer la sélection{selectedFiles.length ? ` (${selectedFiles.length})` : ""}
          </Button>
          <Button variant="destructive" className={COMPACT_BTN} disabled={!unused.length} onClick={() => setToDelete(unused)}>
            <Eraser aria-hidden="true" /> Nettoyer les images inutilisées{unused.length ? ` (${unused.length})` : ""}
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-md border border-border/80 bg-card shadow-xs">
        {files.isLoading ? (
          <LoadingState rows={4} className="p-3" />
        ) : files.isError ? (
          <ErrorState description={errorMessage(files.error)} onRetry={() => void files.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={HardDrive}
            title={filter === "unused" ? "Aucune image inutilisée" : "Aucune image stockée"}
            description={filter === "unused" ? "Le stockage du Festival est propre." : undefined}
            compact
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-[13px]">
              <thead>
                <tr className="h-9 border-b border-border bg-surface/70 text-left text-xs text-foreground-secondary">
                  <th scope="col" className="w-10 pl-3 pr-1">
                    <TableCheckbox
                      checked={headerState}
                      disabled={!selectable.length}
                      onCheckedChange={(v) => setSelected((s) => (v ? Array.from(new Set([...s, ...selectable])) : s.filter((n) => !selectable.includes(n))))}
                      label="Sélectionner toutes les images inutilisées affichées"
                    />
                  </th>
                  <th scope="col" className="w-14 px-2 font-semibold">Aperçu</th>
                  <th scope="col" className="px-2 font-semibold">Utilisée par</th>
                  <th scope="col" className="px-2 font-semibold">Fichier</th>
                  <th scope="col" className="w-20 px-2 text-right font-semibold">Taille</th>
                  <th scope="col" className="w-32 px-2 font-semibold">Ajoutée le</th>
                  <th scope="col" className="w-28 px-2 font-semibold">Statut</th>
                  <th scope="col" className="w-24 px-3 text-right font-semibold sticky right-0 z-[1] bg-card bg-[linear-gradient(hsl(var(--surface)/0.7),hsl(var(--surface)/0.7))] xl:static xl:bg-transparent xl:bg-none">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((f) => {
                  const sel = selected.includes(f.name);
                  const url = festivalImageUrl(f.name);
                  return (
                    <tr key={f.name} className={cn("h-[42px] border-b border-border/50 last:border-b-0", sel ? "bg-selected" : "hover:bg-hover")}>
                      <td className="pl-3 pr-1">
                        <TableCheckbox
                          checked={sel}
                          disabled={f.in_use}
                          onCheckedChange={(v) => setSelected((s) => (v ? [...s, f.name] : s.filter((n) => n !== f.name)))}
                          label={f.in_use ? "Image utilisée : supprimez-la avec le bouton de la ligne" : `Sélectionner ${fileNameFromPath(f.name)}`}
                        />
                      </td>
                      <td className="px-2 py-1"><Thumb path={f.name} alt={fileNameFromPath(f.name)} size={32} /></td>
                      <td className="px-2">
                        {f.show_title ? (
                          <span className="block max-w-[220px] truncate font-semibold" title={f.show_title}>
                            {f.show_title}
                            {f.show_archived && <span className="ml-1 font-normal text-muted-foreground">(archivé)</span>}
                          </span>
                        ) : f.program_page != null ? (
                          <Link to="/admin/festival/programme" className="block max-w-[220px] truncate font-semibold hover:underline">
                            Programme papier · page {f.program_page}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-2">
                        <span className="block max-w-[240px] truncate font-mono text-[12px]" title={f.name}>{fileNameFromPath(f.name)}</span>
                      </td>
                      <td className="px-2 text-right text-[12px] tabular-nums">{formatBytes(Number(f.size))}</td>
                      <td className="px-2 text-[12px] tabular-nums text-muted-foreground">{formatShowDateShort(f.created_at)}</td>
                      <td className="px-2">
                        {f.pending_cleanup ? (
                          <span className="inline-flex h-6 items-center rounded-md bg-warning-soft px-2 text-xs font-semibold text-warning" title={f.cleanup_error ?? undefined}>
                            À supprimer
                          </span>
                        ) : f.in_use ? (
                          <span className="inline-flex h-6 items-center rounded-md bg-success-soft px-2 text-xs font-semibold text-success">Utilisée</span>
                        ) : (
                          <span className="inline-flex h-6 items-center rounded-md bg-surface px-2 text-xs font-semibold text-foreground-secondary">Inutilisée</span>
                        )}
                      </td>
                      <td className="px-3 sticky right-0 bg-card shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)] xl:static xl:bg-transparent xl:shadow-none">
                        <div className="flex items-center justify-end gap-1">
                          {url && (
                            <RowAction label="Ouvrir l'image" onClick={() => window.open(url, "_blank", "noopener,noreferrer")}>
                              <ExternalLink />
                            </RowAction>
                          )}
                          <RowAction label="Supprimer l'image" tone="danger" onClick={() => setToDelete([f])}>
                            <Trash2 />
                          </RowAction>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && !deleting && setToDelete(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">
              Supprimer {plural(toDelete?.length ?? 0, "image")} ({formatBytes((toDelete ?? []).reduce((n, f) => n + Number(f.size), 0))}) ?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-[13px]">
                <p>Les fichiers seront définitivement effacés du stockage du Festival.</p>
                {usedInDeletion.length > 0 && (
                  <p className="flex items-start gap-1.5 rounded-md bg-warning-soft px-2.5 py-2 text-warning">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {usedInDeletion.length === 1 ? "Cette image est encore l'affiche de " : "Ces images sont encore les affiches de "}
                      <strong>{usedInDeletion.map((f) => f.show_title).join(", ")}</strong>. Le spectacle restera en place, sans affiche.
                    </span>
                  </p>
                )}
                {pagesInDeletion.length > 0 && (
                  <p className="flex items-start gap-1.5 rounded-md bg-warning-soft px-2.5 py-2 text-warning">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {pagesInDeletion.length === 1 ? "Cette image est la page " : "Ces images sont les pages "}
                      <strong>{pagesInDeletion.map((f) => f.program_page).sort((a, b) => (a ?? 0) - (b ?? 0)).join(", ")}</strong> du
                      programme papier : {pagesInDeletion.length === 1 ? "elle sera retirée" : "elles seront retirées"} du programme.
                    </span>
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={COMPACT_BTN} disabled={deleting}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className={cn(COMPACT_BTN, DANGER_BTN)}
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
            >
              {deleting ? "Suppression…" : "Supprimer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminFestivalStorage;
