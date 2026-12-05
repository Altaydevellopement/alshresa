import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Archive, ArchiveRestore, Ban, Copy, Eye, EyeOff, HardDrive, ImageOff, Lock, LockOpen, Mail, MoreHorizontal,
  Pencil, Plus, Search, Theater, Trash2, Undo2, Users, UserX,
} from "lucide-react";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  duplicateShow, fetchAdminShows, festivalKeys, removeShowImage, setBookingOpen, setShowArchived,
  setShowCancelled, setShowPublished, type AdminShow,
} from "@/lib/festival/api";
import { asShowState, errorMessage, formatShowDateShort, plural } from "@/lib/festival/format";
import { ShowFormDialog } from "@/components/festival/admin/ShowFormDialog";
import { DeletionDialog, type DeletionMode } from "@/components/festival/admin/DeletionDialog";
import { EmailingDialog, type EmailingPreset } from "@/components/festival/admin/EmailingDialog";
import { CleanupBanner } from "@/components/festival/admin/CleanupBanner";
import {
  COMPACT_BTN, CountPill, FillGauge, RowAction, ShowStateBadge, TableCheckbox, Thumb,
} from "@/components/festival/admin/ui";

type Filter = "current" | "archived" | "all";

/** Actions affichées dans la ligne sur grand écran, et dans le menu « ⋯ » sinon */
const WIDE_ONLY = "hidden xl:inline-flex";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "current", label: "En cours" },
  { value: "archived", label: "Archivés" },
  { value: "all", label: "Tous" },
];

const DANGER_BTN = "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90";

const AdminFestivalShows = () => {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>("current");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminShow | null>(null);
  const [pendingEditId, setPendingEditId] = useState<string | null>(null);
  const [deletion, setDeletion] = useState<{ shows: AdminShow[]; mode: DeletionMode } | null>(null);
  const [emailing, setEmailing] = useState<{ show: AdminShow; preset: EmailingPreset } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AdminShow | null>(null);
  const [notifyAfterCancel, setNotifyAfterCancel] = useState(true);
  const [imageTarget, setImageTarget] = useState<AdminShow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const shows = useQuery({ queryKey: festivalKeys.adminShows, queryFn: fetchAdminShows });
  const all = useMemo(() => shows.data ?? [], [shows.data]);

  // Après une duplication : ouvrir la copie en modification
  useEffect(() => {
    if (!pendingEditId) return;
    const copy = all.find((s) => s.id === pendingEditId);
    if (copy) {
      setEditing(copy);
      setFormOpen(true);
      setPendingEditId(null);
    }
  }, [all, pendingEditId]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all
      .filter((s) => (filter === "all" ? true : filter === "archived" ? !!s.archived_at : !s.archived_at))
      .filter((s) => !q || s.title.toLowerCase().includes(q) || s.venue.toLowerCase().includes(q));
  }, [all, filter, search]);

  // La sélection ne garde que les lignes visibles
  useEffect(() => {
    setSelected((sel) => sel.filter((id) => rows.some((r) => r.id === id)));
  }, [rows]);

  const current = all.filter((s) => !s.archived_at);
  const stats = {
    upcoming: current.filter((s) => !s.cancelled_at && new Date(s.starts_at) > new Date()).length,
    booked: current.reduce((n, s) => n + s.spectators, 0),
    capacity: current.filter((s) => !s.cancelled_at).reduce((n, s) => n + s.capacity, 0),
    adults: current.reduce((n, s) => n + s.adults, 0),
    children: current.reduce((n, s) => n + s.children, 0),
  };

  const selectedShows = rows.filter((r) => selected.includes(r.id));
  const allSelected = rows.length > 0 && selectedShows.length === rows.length;
  const headerState: boolean | "indeterminate" = allSelected ? true : selectedShows.length ? "indeterminate" : false;

  const refresh = () => qc.invalidateQueries({ queryKey: festivalKeys.all });

  const run = async (id: string, action: () => Promise<unknown>, success: string) => {
    setBusyId(id);
    try {
      await action();
      await refresh();
      toast.success(success);
    } catch (e) {
      toast.error("L'opération a échoué", { description: errorMessage(e) });
      await refresh();
    } finally {
      setBusyId(null);
    }
  };

  const onDuplicate = async (show: AdminShow) => {
    setBusyId(show.id);
    try {
      const r = await duplicateShow(show);
      await refresh();
      if (r.warnings.length) toast.warning("Spectacle dupliqué, avec une réserve", { description: r.warnings.join(" ") });
      else toast.success("Spectacle dupliqué", { description: "La copie est en brouillon : ajustez la date puis publiez-la." });
      setPendingEditId(r.showId);
    } catch (e) {
      toast.error("Duplication impossible", { description: errorMessage(e) });
    } finally {
      setBusyId(null);
    }
  };

  const confirmCancel = async () => {
    const show = cancelTarget;
    if (!show) return;
    setCancelTarget(null);
    setBusyId(show.id);
    try {
      await setShowCancelled(show.id, true);
      await refresh();
      toast.success("Spectacle annulé", {
        description: "Les réservations sont fermées. Les coordonnées des spectateurs sont conservées.",
      });
      if (notifyAfterCancel && show.reservations > 0) setEmailing({ show, preset: "cancellation" });
    } catch (e) {
      toast.error("Annulation impossible", { description: errorMessage(e) });
    } finally {
      setBusyId(null);
    }
  };

  const confirmRemoveImage = async () => {
    const show = imageTarget;
    if (!show) return;
    setImageTarget(null);
    setBusyId(show.id);
    try {
      await removeShowImage(show.id);
      toast.success("Image supprimée", { description: "Le fichier a été effacé du stockage." });
    } catch (e) {
      toast.error("Suppression de l'image incomplète", { description: errorMessage(e) });
    } finally {
      await refresh();
      setBusyId(null);
    }
  };

  const archiveSelection = async (archived: boolean) => {
    const ids = selectedShows.map((s) => s.id);
    try {
      await setShowArchived(ids, archived);
      await refresh();
      setSelected([]);
      toast.success(archived ? `${plural(ids.length, "spectacle archivé", "spectacles archivés")}.` : `${plural(ids.length, "spectacle restauré", "spectacles restaurés")}.`);
    } catch (e) {
      toast.error("L'opération a échoué", { description: errorMessage(e) });
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Theater}
        eyebrow="Festival"
        title="Spectacles"
        description="Créez les spectacles, gérez leurs affiches et suivez les réservations. Tout se fait ici, sans outil technique."
        actions={
          <>
            <Button asChild variant="outline" className={COMPACT_BTN}>
              <Link to="/admin/festival/storage"><HardDrive aria-hidden="true" /> Stockage</Link>
            </Button>
            <Button className={COMPACT_BTN} onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus aria-hidden="true" /> Nouveau spectacle
            </Button>
          </>
        }
      />

      <CleanupBanner />

      {/* Indicateurs compacts */}
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border/80 bg-border/60 text-[12px] sm:grid-cols-4">
        {[
          ["Spectacles à venir", String(stats.upcoming)],
          ["Places réservées", `${stats.booked} / ${stats.capacity}`],
          ["Adultes", String(stats.adults)],
          ["Enfants", String(stats.children)],
        ].map(([label, value]) => (
          <div key={label} className="bg-card px-3 py-2">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-[15px] font-bold tabular-nums text-foreground">{shows.isLoading ? "…" : value}</dd>
          </div>
        ))}
      </dl>

      {/* Barre d'outils */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-[30px] items-center rounded-md border border-border bg-surface/60 p-0.5" role="group" aria-label="Filtrer les spectacles">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setFilter(f.value)}
                aria-pressed={filter === f.value}
                className={cn(
                  "h-[24px] rounded-[4px] px-2.5 text-[12px] font-semibold transition-colors",
                  filter === f.value ? "bg-card text-primary-ink shadow-xs" : "text-foreground-secondary hover:text-foreground",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un spectacle"
              aria-label="Rechercher un spectacle"
              className="h-[30px] w-52 rounded-md pl-7 text-[13px] md:h-[30px]"
            />
          </div>
          <CountPill>
            {plural(rows.length, "spectacle")}
            {selectedShows.length > 0 && <span className="ml-1">· {selectedShows.length} sélectionné{selectedShows.length > 1 ? "s" : ""}</span>}
          </CountPill>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {filter !== "archived" && (
            <Button variant="outline" className={COMPACT_BTN} disabled={!selectedShows.length} onClick={() => void archiveSelection(true)}>
              <Archive aria-hidden="true" /> Archiver
            </Button>
          )}
          {filter !== "current" && (
            <Button variant="outline" className={COMPACT_BTN} disabled={!selectedShows.length} onClick={() => void archiveSelection(false)}>
              <ArchiveRestore aria-hidden="true" /> Désarchiver
            </Button>
          )}
          <Button
            variant="destructive"
            className={COMPACT_BTN}
            disabled={!selectedShows.length}
            onClick={() => setDeletion({ shows: selectedShows, mode: "shows" })}
          >
            <Trash2 aria-hidden="true" />
            Supprimer{selectedShows.length ? ` (${selectedShows.length})` : ""}
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-md border border-border/80 bg-card shadow-xs">
        {shows.isLoading ? (
          <LoadingState rows={4} className="p-3" />
        ) : shows.isError ? (
          <ErrorState description={errorMessage(shows.error)} onRetry={() => void shows.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Theater}
            title={all.length === 0 ? "Aucun spectacle pour le moment" : "Aucun spectacle dans cette liste"}
            description={all.length === 0 ? "Créez le premier spectacle du Festival : il restera en brouillon tant que vous ne le publiez pas." : undefined}
            action={
              all.length === 0 ? (
                <Button className={COMPACT_BTN} onClick={() => { setEditing(null); setFormOpen(true); }}>
                  <Plus aria-hidden="true" /> Nouveau spectacle
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-[13px] xl:min-w-[880px]">
              <thead>
                <tr className="h-9 border-b border-border bg-surface/70 text-left text-xs text-foreground-secondary">
                  <th scope="col" className="w-10 pl-3 pr-1">
                    <TableCheckbox
                      checked={headerState}
                      onCheckedChange={(v) => setSelected(v ? rows.map((r) => r.id) : [])}
                      label={allSelected ? "Tout désélectionner" : "Tout sélectionner"}
                    />
                  </th>
                  <th scope="col" className="px-2 font-semibold">Spectacle</th>
                  <th scope="col" className="w-[132px] px-2 font-semibold">Date</th>
                  <th scope="col" className="w-24 px-2 font-semibold">Places</th>
                  <th scope="col" className="w-[72px] px-2 font-semibold">Ad. / Enf.</th>
                  <th scope="col" className="w-[116px] px-2 font-semibold">Statut</th>
                  <th scope="col" className="w-[84px] pl-2 pr-3 text-right font-semibold xl:w-[222px] sticky right-0 z-[1] bg-card bg-[linear-gradient(hsl(var(--surface)/0.7),hsl(var(--surface)/0.7))] xl:static xl:bg-transparent xl:bg-none">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const isSelected = selected.includes(s.id);
                  const state = asShowState(s.state);
                  const busy = busyId === s.id;
                  return (
                    <tr
                      key={s.id}
                      className={cn(
                        "h-[42px] border-b border-border/50 last:border-b-0 transition-colors",
                        isSelected ? "bg-selected" : "hover:bg-hover",
                        busy && "opacity-60",
                      )}
                    >
                      <td className="pl-3 pr-1">
                        <TableCheckbox
                          checked={isSelected}
                          onCheckedChange={(v) => setSelected((sel) => (v ? [...sel, s.id] : sel.filter((x) => x !== s.id)))}
                          label={`Sélectionner ${s.title}`}
                        />
                      </td>
                      <td className="px-2 py-1">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Thumb path={s.image_path} alt={`Affiche de ${s.title}`} size={32} />
                          <div className="min-w-0">
                            <Link
                              to={`/admin/festival/reservations?show=${s.id}`}
                              className="block max-w-[260px] truncate font-semibold text-foreground hover:text-primary-ink hover:underline"
                              title={s.title}
                            >
                              {s.title}
                            </Link>
                            <span className="block max-w-[260px] truncate text-[12px] text-muted-foreground">{s.venue}</span>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-2 text-[12px] tabular-nums">{formatShowDateShort(s.starts_at)}</td>
                      <td className="px-2"><FillGauge booked={s.spectators} capacity={s.capacity} /></td>
                      <td className="px-2 text-[12px] tabular-nums text-foreground-secondary">{s.adults} / {s.children}</td>
                      <td className="px-2">
                        <div className="flex flex-wrap items-center gap-1">
                          <ShowStateBadge state={state} />
                          {s.status === "draft" && state !== "draft" && <ShowStateBadge state="draft" />}
                        </div>
                      </td>
                      <td className="pl-2 pr-3 sticky right-0 bg-card shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)] xl:static xl:bg-transparent xl:shadow-none">
                        <div className="flex items-center justify-end gap-1">
                          <RowAction label="Modifier" onClick={() => { setEditing(s); setFormOpen(true); }} disabled={busy}>
                            <Pencil />
                          </RowAction>
                          <RowAction label="Dupliquer" className={WIDE_ONLY} onClick={() => void onDuplicate(s)} disabled={busy}>
                            <Copy />
                          </RowAction>
                          {s.cancelled_at ? (
                            <RowAction label="Rétablir (annuler l'annulation)" className={WIDE_ONLY} onClick={() => void run(s.id, () => setShowCancelled(s.id, false), "Spectacle rétabli.")} disabled={busy}>
                              <Undo2 />
                            </RowAction>
                          ) : (
                            <RowAction label="Annuler le spectacle" className={WIDE_ONLY} onClick={() => { setNotifyAfterCancel(true); setCancelTarget(s); }} disabled={busy}>
                              <Ban />
                            </RowAction>
                          )}
                          {s.archived_at ? (
                            <RowAction label="Désarchiver" className={WIDE_ONLY} onClick={() => void run(s.id, () => setShowArchived([s.id], false), "Spectacle désarchivé.")} disabled={busy}>
                              <ArchiveRestore />
                            </RowAction>
                          ) : (
                            <RowAction label="Archiver" className={WIDE_ONLY} onClick={() => void run(s.id, () => setShowArchived([s.id], true), "Spectacle archivé : il n'apparaît plus sur le site.")} disabled={busy}>
                              <Archive />
                            </RowAction>
                          )}
                          <RowAction label="Supprimer définitivement" tone="danger" className={WIDE_ONLY} onClick={() => setDeletion({ shows: [s], mode: "shows" })} disabled={busy}>
                            <Trash2 />
                          </RowAction>
                          <DropdownMenu>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <DropdownMenuTrigger asChild>
                                  <button
                                    type="button"
                                    aria-label="Plus d'actions"
                                    disabled={busy}
                                    className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-md border border-border bg-card text-foreground-secondary transition-colors hover:border-primary-light hover:bg-hover hover:text-primary-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </button>
                                </DropdownMenuTrigger>
                              </TooltipTrigger>
                              <TooltipContent side="top" className="px-2 py-1 text-xs">Plus d'actions</TooltipContent>
                            </Tooltip>
                            <DropdownMenuContent align="end" className="w-60 text-[13px]">
                              {/* Sur petit écran, les actions de la ligne sont regroupées ici */}
                              <DropdownMenuItem className="xl:hidden" onSelect={() => { setEditing(s); setFormOpen(true); }}>
                                <Pencil className="mr-2 h-4 w-4" aria-hidden="true" /> Modifier
                              </DropdownMenuItem>
                              <DropdownMenuItem className="xl:hidden" onSelect={() => void onDuplicate(s)}>
                                <Copy className="mr-2 h-4 w-4" aria-hidden="true" /> Dupliquer
                              </DropdownMenuItem>
                              {s.cancelled_at ? (
                                <DropdownMenuItem className="xl:hidden" onSelect={() => void run(s.id, () => setShowCancelled(s.id, false), "Spectacle rétabli.")}>
                                  <Undo2 className="mr-2 h-4 w-4" aria-hidden="true" /> Rétablir le spectacle
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem className="xl:hidden" onSelect={() => { setNotifyAfterCancel(true); setCancelTarget(s); }}>
                                  <Ban className="mr-2 h-4 w-4" aria-hidden="true" /> Annuler le spectacle
                                </DropdownMenuItem>
                              )}
                              {s.archived_at ? (
                                <DropdownMenuItem className="xl:hidden" onSelect={() => void run(s.id, () => setShowArchived([s.id], false), "Spectacle désarchivé.")}>
                                  <ArchiveRestore className="mr-2 h-4 w-4" aria-hidden="true" /> Désarchiver
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem className="xl:hidden" onSelect={() => void run(s.id, () => setShowArchived([s.id], true), "Spectacle archivé : il n'apparaît plus sur le site.")}>
                                  <Archive className="mr-2 h-4 w-4" aria-hidden="true" /> Archiver
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator className="xl:hidden" />
                              <DropdownMenuItem onSelect={() => navigate(`/admin/festival/reservations?show=${s.id}`)}>
                                <Users className="mr-2 h-4 w-4" aria-hidden="true" /> Réservations et spectateurs
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => void run(s.id, () => setShowPublished(s.id, s.status !== "published"), s.status === "published" ? "Spectacle repassé en brouillon." : "Spectacle publié sur le site.")}
                              >
                                {s.status === "published" ? <EyeOff className="mr-2 h-4 w-4" aria-hidden="true" /> : <Eye className="mr-2 h-4 w-4" aria-hidden="true" />}
                                {s.status === "published" ? "Repasser en brouillon" : "Publier sur le site"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => void run(s.id, () => setBookingOpen(s.id, !s.booking_open), s.booking_open ? "Réservations fermées." : "Réservations ouvertes.")}
                              >
                                {s.booking_open ? <Lock className="mr-2 h-4 w-4" aria-hidden="true" /> : <LockOpen className="mr-2 h-4 w-4" aria-hidden="true" />}
                                {s.booking_open ? "Fermer les réservations" : "Ouvrir les réservations"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={s.reservations === 0}
                                onSelect={() => setEmailing({ show: s, preset: s.cancelled_at ? "cancellation" : "information" })}
                              >
                                <Mail className="mr-2 h-4 w-4" aria-hidden="true" /> Prévenir les spectateurs par email
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem disabled={!s.image_path} onSelect={() => setImageTarget(s)}>
                                <ImageOff className="mr-2 h-4 w-4" aria-hidden="true" /> Supprimer uniquement l'image
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={s.reservations === 0}
                                className="text-destructive focus:text-destructive"
                                onSelect={() => setDeletion({ shows: [s], mode: "spectators" })}
                              >
                                <UserX className="mr-2 h-4 w-4" aria-hidden="true" /> Supprimer tous les spectateurs
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive xl:hidden"
                                onSelect={() => setDeletion({ shows: [s], mode: "shows" })}
                              >
                                <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" /> Supprimer définitivement
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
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

      <ShowFormDialog open={formOpen} onOpenChange={setFormOpen} show={editing} />

      <DeletionDialog
        open={!!deletion}
        onOpenChange={(o) => !o && setDeletion(null)}
        shows={deletion?.shows ?? []}
        mode={deletion?.mode ?? "shows"}
        onDone={() => setSelected([])}
      />

      <EmailingDialog
        open={!!emailing}
        onOpenChange={(o) => !o && setEmailing(null)}
        show={emailing?.show ?? null}
        preset={emailing?.preset ?? "information"}
      />

      <AlertDialog open={!!cancelTarget} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Annuler « {cancelTarget?.title} » ?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-[13px]">
                <p>
                  Le spectacle restera visible sur le site avec la mention « Annulé » et plus personne ne pourra réserver.
                  Les réservations et coordonnées des spectateurs sont <strong>conservées</strong>.
                </p>
                <p>Vous pourrez rétablir le spectacle à tout moment.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          {(cancelTarget?.reservations ?? 0) > 0 && (
            <label className="flex items-center gap-2 text-[13px]">
              <Checkbox checked={notifyAfterCancel} onCheckedChange={(v) => setNotifyAfterCancel(v === true)} />
              Prévenir ensuite les {plural(cancelTarget?.reservations ?? 0, "réservation")} par email
            </label>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel className={COMPACT_BTN}>Retour</AlertDialogCancel>
            <AlertDialogAction className={cn(COMPACT_BTN, DANGER_BTN)} onClick={() => void confirmCancel()}>
              Annuler le spectacle
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!imageTarget} onOpenChange={(o) => !o && setImageTarget(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Supprimer l'affiche de « {imageTarget?.title} » ?</AlertDialogTitle>
            <AlertDialogDescription className="text-[13px]">
              Le fichier sera définitivement effacé du stockage et retiré du spectacle. Le spectacle et ses réservations sont conservés.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={COMPACT_BTN}>Annuler</AlertDialogCancel>
            <AlertDialogAction className={cn(COMPACT_BTN, DANGER_BTN)} onClick={() => void confirmRemoveImage()}>
              Supprimer l'image
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminFestivalShows;
