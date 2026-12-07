import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle, ArrowLeft, ArrowRight, BookOpen, ExternalLink, GripVertical, HardDrive, Maximize2, RefreshCw,
  Theater, Trash2,
} from "lucide-react";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { festivalKeys } from "@/lib/festival/api";
import { errorMessage, formatBytes, formatShowDateShort, plural } from "@/lib/festival/format";
import { festivalImageUrl } from "@/lib/festival/storage";
import { ACCEPT_ATTRIBUTE, optimizeImage, PROGRAM_PAGE_OPTIONS } from "@/lib/festival/image";
import {
  deleteProgramPages, fetchAdminProgram, programKeys, reorderProgram, replaceProgramPage, setProgramEnabled,
  type ProgramPageRow,
} from "@/lib/festival/program";
import { CleanupBanner } from "@/components/festival/admin/CleanupBanner";
import { ProgramImporter } from "@/components/festival/admin/ProgramImporter";
import { COMPACT_BTN, CountPill, RowAction, TableCheckbox } from "@/components/festival/admin/ui";

const DANGER_BTN = "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90";

type Program = Awaited<ReturnType<typeof fetchAdminProgram>>;

/**
 * Administration › Festival › Programme papier : pages du programme à
 * feuilleter sur /festivalprogram, et activation de cette page publique.
 */
const AdminFestivalProgram = () => {
  const qc = useQueryClient();
  const program = useQuery({ queryKey: programKeys.admin, queryFn: fetchAdminProgram });
  const pages = useMemo(() => program.data?.pages ?? [], [program.data]);
  const enabled = !!program.data?.enabled;

  const [selected, setSelected] = useState<string[]>([]);
  const [toDelete, setToDelete] = useState<ProgramPageRow[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [importing, setImporting] = useState(false);
  const [replacing, setReplacing] = useState<{ id: string; percent: number; phase: "optimizing" | "uploading" } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<ProgramPageRow | null>(null);

  // La sélection ne garde que les pages existantes
  useEffect(() => {
    setSelected((sel) => sel.filter((id) => pages.some((p) => p.id === id)));
  }, [pages]);

  const refresh = () => qc.invalidateQueries({ queryKey: festivalKeys.all });

  const totalSize = pages.reduce((n, p) => n + (p.image_size ?? 0), 0);
  const lastAdded = pages.reduce<string | null>((max, p) => (!max || p.created_at > max ? p.created_at : max), null);
  const selectedPages = pages.filter((p) => selected.includes(p.id));
  const allSelected = pages.length > 0 && selectedPages.length === pages.length;
  const headerState: boolean | "indeterminate" = allSelected ? true : selectedPages.length ? "indeterminate" : false;
  const locked = importing || deleting || !!replacing;

  // ---------------------------------------------------------------------------
  // Activation de la page publique
  // ---------------------------------------------------------------------------
  const toggle = async (value: boolean) => {
    const id = program.data?.settingsId;
    if (!id) {
      toast.error("Réglages introuvables", { description: "La table des paramètres généraux est vide." });
      return;
    }
    setToggling(true);
    try {
      await setProgramEnabled(id, value);
      await refresh();
      toast.success(value ? "Page du programme activée" : "Page du programme désactivée", {
        description: value
          ? pages.length
            ? "Les visiteurs peuvent feuilleter le programme sur /festivalprogram."
            : "Ajoutez des pages : en attendant, les visiteurs voient « Le programme sera bientôt en ligne »."
          : "Les visiteurs voient un message d'attente. Vous gardez l'aperçu.",
      });
    } catch (e) {
      toast.error("Changement impossible", { description: errorMessage(e) });
    } finally {
      setToggling(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Ordre des pages (mise à jour immédiate, annulée si le serveur refuse)
  // ---------------------------------------------------------------------------
  const applyOrder = async (ids: string[]) => {
    const previous = qc.getQueryData<Program>(programKeys.admin);
    if (!previous) return;
    const byId = new Map(previous.pages.map((p) => [p.id, p]));
    qc.setQueryData<Program>(programKeys.admin, {
      ...previous,
      pages: ids.map((id, i) => ({ ...(byId.get(id) as ProgramPageRow), sort_order: i })),
    });
    try {
      await reorderProgram(ids);
    } catch (e) {
      qc.setQueryData(programKeys.admin, previous);
      toast.error("Nouvel ordre non enregistré", { description: errorMessage(e) });
    } finally {
      void qc.invalidateQueries({ queryKey: programKeys.public });
      void qc.invalidateQueries({ queryKey: festivalKeys.storage });
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= pages.length || from === to) return;
    const ids = pages.map((p) => p.id);
    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id);
    void applyOrder(ids);
  };

  // ---------------------------------------------------------------------------
  // Remplacement d'une page
  // ---------------------------------------------------------------------------
  const pickReplacement = (page: ProgramPageRow) => {
    replaceTarget.current = page;
    replaceInput.current?.click();
  };

  const onReplaceFile = async (file: File | undefined) => {
    const page = replaceTarget.current;
    if (replaceInput.current) replaceInput.current.value = "";
    if (!file || !page) return;
    setReplacing({ id: page.id, percent: 0, phase: "optimizing" });
    try {
      const image = await optimizeImage(file, PROGRAM_PAGE_OPTIONS);
      setReplacing({ id: page.id, percent: 0, phase: "uploading" });
      const warnings = await replaceProgramPage(page.id, image, file.name, (percent) =>
        setReplacing({ id: page.id, percent, phase: "uploading" }),
      );
      if (warnings.length) toast.warning("Page remplacée, avec une réserve", { description: warnings.join(" ") });
      else toast.success("Page remplacée", { description: `${formatBytes(image.size)} · ${image.width}×${image.height} · WebP` });
    } catch (e) {
      toast.error("Remplacement impossible", { description: errorMessage(e) });
    } finally {
      setReplacing(null);
      await refresh();
    }
  };

  // ---------------------------------------------------------------------------
  // Suppression
  // ---------------------------------------------------------------------------
  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const warnings = await deleteProgramPages(toDelete.map((p) => p.id));
      if (warnings.length) {
        toast.warning("Pages retirées du programme, avec une réserve", { description: warnings.join(" ") });
      } else {
        toast.success(`${plural(toDelete.length, "page supprimée", "pages supprimées")}`, {
          description: `${formatBytes(toDelete.reduce((n, p) => n + (p.image_size ?? 0), 0))} libérés dans le stockage.`,
        });
      }
      setSelected([]);
      setToDelete(null);
    } catch (e) {
      toast.error("Suppression impossible", { description: errorMessage(e) });
    } finally {
      setDeleting(false);
      await refresh();
    }
  };

  // Toutes les pages partent : le programme devient vide
  const removesAll = !!toDelete && toDelete.length === pages.length;
  const deletingAll = removesAll && pages.length > 1;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={BookOpen}
        eyebrow="Festival"
        title="Programme papier"
        description="Déposez les pages du programme papier : les visiteurs le feuillettent sur la page /festivalprogram, que vous activez ou désactivez ici."
        actions={
          <>
            <Button asChild variant="outline" className={COMPACT_BTN}>
              <Link to="/admin/festival"><Theater aria-hidden="true" /> Spectacles</Link>
            </Button>
            <Button asChild variant="outline" className={COMPACT_BTN}>
              <Link to="/admin/festival/storage"><HardDrive aria-hidden="true" /> Stockage</Link>
            </Button>
            <Button asChild variant="outline" className={COMPACT_BTN}>
              <a href="/festivalprogram" target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden="true" /> {enabled ? "Voir la page" : "Aperçu"}
              </a>
            </Button>
          </>
        }
      />

      <CleanupBanner />

      {/* Activation */}
      <section
        aria-labelledby="program-visibility"
        className={cn(
          "flex flex-wrap items-start gap-3 rounded-md border px-3 py-3 shadow-xs",
          enabled ? "border-success/30 bg-success-soft/60" : "border-border/80 bg-card",
        )}
      >
        <Switch
          id="program-enabled"
          checked={enabled}
          onCheckedChange={(v) => void toggle(v)}
          disabled={program.isLoading || toggling || !program.data}
          aria-describedby="program-visibility-help"
          className="mt-0.5"
        />
        <div className="min-w-0 flex-1">
          <label htmlFor="program-enabled" id="program-visibility" className="text-[13px] font-semibold text-foreground">
            Page publique <span className="font-mono text-[12px]">/festivalprogram</span> {enabled ? "activée" : "désactivée"}
          </label>
          <p id="program-visibility-help" className="text-[12px] text-foreground-secondary">
            {enabled
              ? pages.length
                ? "Les visiteurs peuvent feuilleter le programme. Un lien « Programme du Festival » apparaît dans le menu et sur la page Festival."
                : "La page est ouverte mais vide : les visiteurs voient « Le programme sera bientôt en ligne »."
              : "Les visiteurs voient un message d'attente et aucun lien n'apparaît dans le menu. Vous pouvez préparer les pages et les vérifier avec l'aperçu."}
          </p>
        </div>
        {enabled && pages.length === 0 && (
          <span className="inline-flex h-6 items-center gap-1 rounded-md bg-warning-soft px-2 text-xs font-semibold text-warning">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Aucune page
          </span>
        )}
      </section>

      {/* Indicateurs */}
      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-border/80 bg-border/60 text-[12px]">
        {[
          ["Pages", String(pages.length)],
          ["Espace occupé", formatBytes(totalSize)],
          ["Dernier ajout", lastAdded ? formatShowDateShort(lastAdded) : "—"],
        ].map(([label, value]) => (
          <div key={label} className="bg-card px-3 py-2">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-[15px] font-bold tabular-nums text-foreground">{program.isLoading ? "…" : value}</dd>
          </div>
        ))}
      </dl>

      <ProgramImporter pageCount={pages.length} onPageAdded={() => void refresh()} onBusyChange={setImporting} />

      {/* Barre d'outils */}
      {pages.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-[30px] items-center gap-2 rounded-md border border-border bg-card px-2.5 text-[13px] font-semibold">
              <TableCheckbox
                checked={headerState}
                onCheckedChange={(v) => setSelected(v ? pages.map((p) => p.id) : [])}
                label={allSelected ? "Tout désélectionner" : "Tout sélectionner"}
              />
              Tout sélectionner
            </label>
            <CountPill>
              {plural(pages.length, "page")}
              {selectedPages.length > 0 && <span className="ml-1">· {selectedPages.length} sélectionnée{selectedPages.length > 1 ? "s" : ""}</span>}
            </CountPill>
            <span className="hidden text-[12px] text-muted-foreground md:inline">Glissez une vignette pour changer l'ordre.</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className={COMPACT_BTN} onClick={() => void refresh()} disabled={program.isFetching}>
              <RefreshCw className={cn(program.isFetching && "animate-spin")} aria-hidden="true" /> Actualiser
            </Button>
            <Button variant="destructive" className={COMPACT_BTN} disabled={!selectedPages.length || locked} onClick={() => setToDelete(selectedPages)}>
              <Trash2 aria-hidden="true" /> Supprimer la sélection{selectedPages.length ? ` (${selectedPages.length})` : ""}
            </Button>
            <Button variant="destructive" className={COMPACT_BTN} disabled={locked} onClick={() => setToDelete(pages)}>
              <Trash2 aria-hidden="true" /> Vider le programme
            </Button>
          </div>
        </div>
      )}

      {/* Pages */}
      <div className="rounded-md border border-border/80 bg-card p-3 shadow-xs">
        {program.isLoading ? (
          <LoadingState rows={3} />
        ) : program.isError ? (
          <ErrorState description={errorMessage(program.error)} onRetry={() => void program.refetch()} />
        ) : pages.length === 0 ? (
          <EmptyState
            picto="program"
            title="Aucune page pour le moment"
            description="Importez le PDF du programme papier, ou les photos / scans de ses pages, avec la zone ci-dessus."
            compact
          />
        ) : (
          <ol
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
            onDragOver={(e) => dragId && e.preventDefault()}
          >
            {pages.map((p, i) => {
              const isSelected = selected.includes(p.id);
              const isReplacing = replacing?.id === p.id;
              const url = festivalImageUrl(p.image_path);
              const isDropTarget = dragId != null && dropIndex === i && dragId !== p.id;
              return (
                <li
                  key={p.id}
                  draggable={!locked}
                  onDragStart={(e) => {
                    setDragId(p.id);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", p.id);
                  }}
                  onDragEnter={() => dragId && setDropIndex(i)}
                  onDragOver={(e) => {
                    if (!dragId) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const from = pages.findIndex((x) => x.id === dragId);
                    setDragId(null);
                    setDropIndex(null);
                    if (from >= 0) move(from, i);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setDropIndex(null);
                  }}
                  className={cn(
                    "group relative flex flex-col rounded-md border bg-card p-1.5 transition-[border-color,background-color,opacity] duration-160 ease-soft",
                    isSelected ? "border-primary bg-selected" : "border-border/70 hover:border-primary-light",
                    dragId === p.id && "opacity-40",
                    isDropTarget && "border-primary ring-2 ring-primary/40",
                  )}
                >
                  <div className="flex items-center gap-1.5 pb-1.5">
                    <TableCheckbox
                      checked={isSelected}
                      onCheckedChange={(v) => setSelected((sel) => (v ? [...sel, p.id] : sel.filter((x) => x !== p.id)))}
                      label={`Sélectionner la page ${i + 1}`}
                    />
                    <span className="flex-1 text-[13px] font-bold tabular-nums">Page {i + 1}</span>
                    <GripVertical className="hidden h-4 w-4 cursor-grab text-muted-foreground md:block" aria-hidden="true" />
                  </div>

                  <button
                    type="button"
                    onClick={() => url && window.open(url, "_blank", "noopener,noreferrer")}
                    className="relative block overflow-hidden rounded-[4px] border border-border/60 bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    style={{ aspectRatio: p.image_width && p.image_height ? `${p.image_width} / ${p.image_height}` : "1 / 1.414" }}
                    aria-label={`Ouvrir la page ${i + 1} en grand`}
                  >
                    {url && <img src={url} alt="" loading="lazy" decoding="async" draggable={false} className="h-full w-full object-contain" />}
                    {isReplacing && (
                      <span className="absolute inset-x-0 bottom-0 space-y-1 bg-card/95 p-2 text-[11px] font-semibold">
                        {replacing.phase === "optimizing" ? "Optimisation…" : `Envoi… ${replacing.percent} %`}
                        <Progress value={replacing.phase === "optimizing" ? 5 : replacing.percent} className="h-1" />
                      </span>
                    )}
                  </button>

                  <p className="mt-1 truncate text-[11px] tabular-nums text-muted-foreground">
                    {formatBytes(p.image_size)}
                    {p.image_width ? ` · ${p.image_width}×${p.image_height}` : ""}
                  </p>

                  <div className="mt-1 flex items-center justify-between gap-1">
                    <div className="flex gap-1">
                      <RowAction label="Déplacer vers la gauche" onClick={() => move(i, i - 1)} disabled={i === 0 || locked}>
                        <ArrowLeft />
                      </RowAction>
                      <RowAction label="Déplacer vers la droite" onClick={() => move(i, i + 1)} disabled={i === pages.length - 1 || locked}>
                        <ArrowRight />
                      </RowAction>
                    </div>
                    <div className="flex gap-1">
                      <RowAction label="Ouvrir en grand" onClick={() => url && window.open(url, "_blank", "noopener,noreferrer")} className="hidden sm:inline-flex">
                        <Maximize2 />
                      </RowAction>
                      <RowAction label="Remplacer l'image" onClick={() => pickReplacement(p)} disabled={locked}>
                        <RefreshCw />
                      </RowAction>
                      <RowAction label="Supprimer la page" tone="danger" onClick={() => setToDelete([p])} disabled={locked}>
                        <Trash2 />
                      </RowAction>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <input
        ref={replaceInput}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void onReplaceFile(e.target.files?.[0])}
      />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && !deleting && setToDelete(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">
              {deletingAll
                ? `Vider le programme (${plural(toDelete?.length ?? 0, "page")}) ?`
                : toDelete?.length === 1
                  ? `Supprimer la page ${pages.findIndex((p) => p.id === toDelete[0].id) + 1} ?`
                  : `Supprimer ${plural(toDelete?.length ?? 0, "page")} ?`}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-[13px]">
                <p>
                  {toDelete?.length === 1 ? "L'image sera définitivement effacée" : "Les images seront définitivement effacées"} du stockage
                  ({formatBytes((toDelete ?? []).reduce((n, p) => n + (p.image_size ?? 0), 0))}).
                  {!removesAll && " Les pages suivantes sont renumérotées."}
                </p>
                {enabled && removesAll && (
                  <p className="flex items-start gap-1.5 rounded-md bg-warning-soft px-2.5 py-2 text-warning">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>La page publique est activée : les visiteurs verront « Le programme sera bientôt en ligne ».</span>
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
              {deleting ? "Suppression…" : deletingAll ? "Vider le programme" : "Supprimer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminFestivalProgram;
