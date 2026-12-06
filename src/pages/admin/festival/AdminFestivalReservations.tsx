import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  FileSpreadsheet, FileText, Mail, Plus, Search, Theater, Ticket, Trash2, UserX, Users,
} from "lucide-react";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import {
  deleteReservations, deleteSpectators, fetchAdminShows, fetchReservations, festivalKeys,
  type AdminShow, type Reservation, type Spectator,
} from "@/lib/festival/api";
import { exportReservationsExcel, exportReservationsPdf } from "@/lib/festival/export";
import { asShowState, contactName, errorMessage, formatDay, formatShowDate, formatShowDateShort, KIND_LABEL, plural } from "@/lib/festival/format";
import { BookingForm } from "@/components/festival/BookingForm";
import { DeletionDialog } from "@/components/festival/admin/DeletionDialog";
import { EmailingDialog } from "@/components/festival/admin/EmailingDialog";
import { CleanupBanner } from "@/components/festival/admin/CleanupBanner";
import { COMPACT_BTN, CountPill, FillGauge, RowAction, ShowStateBadge, TableCheckbox, Thumb } from "@/components/festival/admin/ui";

type View = "reservations" | "spectators";
type PendingDelete =
  | { kind: "reservations"; ids: string[]; spectators: number }
  | { kind: "spectators"; ids: string[]; emptied: number };

const DANGER_BTN = "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90";

const KindTag = ({ kind }: { kind: Spectator["kind"] }) => (
  <span
    className={cn(
      "inline-flex h-5 items-center rounded-[4px] px-1.5 text-[11px] font-semibold",
      kind === "child" ? "bg-primary-subtle text-primary-ink" : "bg-surface text-foreground-secondary",
    )}
  >
    {KIND_LABEL[kind]}
  </span>
);

const pickDefaultShow = (shows: AdminShow[]) => {
  const active = shows.filter((s) => !s.archived_at);
  const now = Date.now();
  return (
    active.find((s) => new Date(s.starts_at).getTime() >= now && !s.cancelled_at) ?? active[0] ?? shows[0] ?? null
  );
};

const AdminFestivalReservations = () => {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<View>("reservations");
  const [search, setSearch] = useState("");
  const [selectedRes, setSelectedRes] = useState<string[]>([]);
  const [selectedSp, setSelectedSp] = useState<string[]>([]);
  const [pending, setPending] = useState<PendingDelete | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const shows = useQuery({ queryKey: festivalKeys.adminShows, queryFn: fetchAdminShows });
  const allShows = useMemo(() => shows.data ?? [], [shows.data]);
  const showId = params.get("show");
  const show = allShows.find((s) => s.id === showId) ?? null;

  // Spectacle par défaut : le prochain à venir
  useEffect(() => {
    if (!shows.isSuccess || show) return;
    const def = pickDefaultShow(allShows);
    if (def) setParams({ show: def.id }, { replace: true });
  }, [shows.isSuccess, show, allShows, setParams]);

  useEffect(() => {
    setSelectedRes([]);
    setSelectedSp([]);
    setSearch("");
  }, [showId]);

  const reservations = useQuery({
    queryKey: festivalKeys.reservations(showId ?? "none"),
    queryFn: () => fetchReservations(showId ? [showId] : []),
    enabled: !!showId,
  });

  const q = search.trim().toLowerCase();
  const resRows = useMemo(() => {
    const list = reservations.data ?? [];
    if (!q) return list;
    return list.filter((r) =>
      [r.reservation_number, r.contact_first_name, r.contact_last_name, r.contact_nickname ?? "", r.contact_email, r.contact_city,
        ...r.festival_spectators.flatMap((s) => [s.first_name, s.last_name])]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [reservations.data, q]);

  const spRows = useMemo(() => {
    const list = (reservations.data ?? []).flatMap((r) => r.festival_spectators.map((s) => ({ ...s, reservation: r })));
    const filtered = q
      ? list.filter((s) =>
          [s.first_name, s.last_name, s.reservation.reservation_number, s.reservation.contact_last_name, s.reservation.contact_nickname ?? "", s.reservation.contact_city]
            .join(" ")
            .toLowerCase()
            .includes(q),
        )
      : list;
    return filtered.sort((a, b) => a.last_name.localeCompare(b.last_name, "fr") || a.first_name.localeCompare(b.first_name, "fr"));
  }, [reservations.data, q]);

  const refresh = () => qc.invalidateQueries({ queryKey: festivalKeys.all });

  const askDeleteReservations = (ids: string[]) => {
    const spectators = (reservations.data ?? []).filter((r) => ids.includes(r.id)).reduce((n, r) => n + r.festival_spectators.length, 0);
    setPending({ kind: "reservations", ids, spectators });
  };

  const askDeleteSpectators = (ids: string[]) => {
    // Réservations qui n'auront plus aucun spectateur (supprimées avec)
    const emptied = (reservations.data ?? []).filter(
      (r) => r.festival_spectators.length > 0 && r.festival_spectators.every((s) => ids.includes(s.id)),
    ).length;
    setPending({ kind: "spectators", ids, emptied });
  };

  const confirmDelete = async () => {
    if (!pending) return;
    setDeleting(true);
    try {
      if (pending.kind === "reservations") {
        const r = await deleteReservations(pending.ids);
        toast.success(`${plural(r?.deleted_reservations ?? 0, "réservation supprimée", "réservations supprimées")}`, {
          description: `${plural(r?.deleted_spectators ?? 0, "spectateur effacé", "spectateurs effacés")}. Les places sont de nouveau disponibles.`,
        });
        setSelectedRes([]);
      } else {
        const r = await deleteSpectators(pending.ids);
        toast.success(`${plural(r?.deleted_spectators ?? 0, "spectateur supprimé", "spectateurs supprimés")}`, {
          description:
            (r?.deleted_reservations
              ? `${plural(r.deleted_reservations, "réservation devenue vide supprimée", "réservations devenues vides supprimées")}. `
              : "") + "Les places sont de nouveau disponibles.",
        });
        setSelectedSp([]);
      }
      setPending(null);
    } catch (e) {
      toast.error("Suppression impossible", { description: errorMessage(e) });
    } finally {
      setDeleting(false);
      await refresh();
    }
  };

  const runExport = async (kind: "excel" | "pdf") => {
    if (!show) return;
    setExporting(true);
    try {
      const data = await fetchReservations([show.id]);
      if (kind === "excel") exportReservationsExcel([show], data);
      else exportReservationsPdf([show], data);
      toast.success(kind === "excel" ? "Export Excel téléchargé." : "Export PDF téléchargé.");
    } catch (e) {
      toast.error("Export impossible", { description: errorMessage(e) });
    } finally {
      setExporting(false);
    }
  };

  const activeShows = allShows.filter((s) => !s.archived_at);
  const archivedShows = allShows.filter((s) => s.archived_at);
  const state = show ? asShowState(show.state) : null;

  // Sélection (en-têtes)
  const resIds = resRows.map((r) => r.id);
  const resSel = resIds.filter((id) => selectedRes.includes(id));
  const resHeader: boolean | "indeterminate" = resIds.length && resSel.length === resIds.length ? true : resSel.length ? "indeterminate" : false;
  const spIds = spRows.map((s) => s.id);
  const spSel = spIds.filter((id) => selectedSp.includes(id));
  const spHeader: boolean | "indeterminate" = spIds.length && spSel.length === spIds.length ? true : spSel.length ? "indeterminate" : false;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Ticket}
        eyebrow="Festival"
        title="Réservations et spectateurs"
        description="Consultez, exportez et supprimez les réservations d'un spectacle. Les places et statistiques sont mises à jour aussitôt."
        actions={
          <Button asChild variant="outline" className={COMPACT_BTN}>
            <Link to="/admin/festival"><Theater aria-hidden="true" /> Spectacles</Link>
          </Button>
        }
      />

      <CleanupBanner />

      {shows.isLoading ? (
        <LoadingState rows={3} />
      ) : shows.isError ? (
        <ErrorState description={errorMessage(shows.error)} onRetry={() => void shows.refetch()} />
      ) : allShows.length === 0 ? (
        <EmptyState
          icon={Theater}
          title="Aucun spectacle"
          description="Créez d'abord un spectacle dans la rubrique Spectacles."
          action={<Button asChild className={COMPACT_BTN}><Link to="/admin/festival">Créer un spectacle</Link></Button>}
        />
      ) : (
        <>
          {/* Choix du spectacle + résumé */}
          <div className="flex flex-col gap-3 rounded-md border border-border/80 bg-card p-3 shadow-xs lg:flex-row lg:items-center">
            <Select value={showId ?? undefined} onValueChange={(v) => setParams({ show: v })}>
              <SelectTrigger className="h-8 w-full rounded-md text-[13px] lg:w-80" aria-label="Choisir un spectacle">
                <SelectValue placeholder="Choisir un spectacle" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel className="text-[12px]">Spectacles</SelectLabel>
                  {activeShows.map((s) => (
                    <SelectItem key={s.id} value={s.id} className="text-[13px]">
                      {s.title} · {formatShowDateShort(s.starts_at)}
                    </SelectItem>
                  ))}
                </SelectGroup>
                {archivedShows.length > 0 && (
                  <SelectGroup>
                    <SelectLabel className="text-[12px]">Archivés</SelectLabel>
                    {archivedShows.map((s) => (
                      <SelectItem key={s.id} value={s.id} className="text-[13px]">
                        {s.title} · {formatShowDateShort(s.starts_at)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
              </SelectContent>
            </Select>

            {show && state && (
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Thumb path={show.image_path} alt="" size={34} />
                  <div className="min-w-0 text-[12px]">
                    <p className="truncate font-semibold capitalize-first">{formatShowDate(show.starts_at)}</p>
                    <p className="truncate text-muted-foreground">{show.venue}</p>
                  </div>
                </div>
                <FillGauge booked={show.spectators} capacity={show.capacity} />
                <div className="text-[12px] tabular-nums text-foreground-secondary">
                  <span className="font-semibold text-foreground">{show.adults}</span> adulte{show.adults > 1 ? "s" : ""} ·{" "}
                  <span className="font-semibold text-foreground">{show.children}</span> enfant{show.children > 1 ? "s" : ""} ·{" "}
                  <span className="font-semibold text-foreground">{show.remaining}</span> place{show.remaining > 1 ? "s" : ""} libre{show.remaining > 1 ? "s" : ""}
                </div>
                <ShowStateBadge state={state} />
              </div>
            )}
          </div>

          {show && (
            <>
              {/* Barre d'outils */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex h-[30px] items-center rounded-md border border-border bg-surface/60 p-0.5" role="group" aria-label="Affichage">
                    {([["reservations", "Par réservation"], ["spectators", "Spectateurs"]] as const).map(([v, label]) => (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={view === v}
                        onClick={() => setView(v)}
                        className={cn(
                          "h-[24px] rounded-[4px] px-2.5 text-[12px] font-semibold transition-colors",
                          view === v ? "bg-card text-primary-ink shadow-xs" : "text-foreground-secondary hover:text-foreground",
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Nom, email, commune, n°"
                      aria-label="Rechercher"
                      className="h-[30px] w-56 rounded-md pl-7 text-[13px] md:h-[30px]"
                    />
                  </div>
                  <CountPill>
                    {view === "reservations" ? plural(resRows.length, "réservation") : plural(spRows.length, "spectateur")}
                    {(view === "reservations" ? resSel.length : spSel.length) > 0 && (
                      <span className="ml-1">· {view === "reservations" ? resSel.length : spSel.length} sélectionné(s)</span>
                    )}
                  </CountPill>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button className={COMPACT_BTN} onClick={() => setBookOpen(true)} disabled={!!show.cancelled_at || show.remaining === 0}>
                    <Plus aria-hidden="true" /> Nouvelle réservation
                  </Button>
                  <Button variant="outline" className={COMPACT_BTN} onClick={() => void runExport("excel")} disabled={exporting}>
                    <FileSpreadsheet aria-hidden="true" /> Excel
                  </Button>
                  <Button variant="outline" className={COMPACT_BTN} onClick={() => void runExport("pdf")} disabled={exporting}>
                    <FileText aria-hidden="true" /> PDF
                  </Button>
                  <Button variant="outline" className={COMPACT_BTN} onClick={() => setEmailOpen(true)} disabled={show.reservations === 0}>
                    <Mail aria-hidden="true" /> Email
                  </Button>
                  {view === "reservations" ? (
                    <Button variant="destructive" className={COMPACT_BTN} disabled={!resSel.length} onClick={() => askDeleteReservations(resSel)}>
                      <Trash2 aria-hidden="true" /> Supprimer{resSel.length ? ` (${resSel.length})` : ""}
                    </Button>
                  ) : (
                    <Button variant="destructive" className={COMPACT_BTN} disabled={!spSel.length} onClick={() => askDeleteSpectators(spSel)}>
                      <Trash2 aria-hidden="true" /> Supprimer{spSel.length ? ` (${spSel.length})` : ""}
                    </Button>
                  )}
                  <Button variant="destructive" className={COMPACT_BTN} disabled={show.reservations === 0} onClick={() => setClearOpen(true)}>
                    <UserX aria-hidden="true" /> Tout supprimer
                  </Button>
                </div>
              </div>

              <div className="overflow-hidden rounded-md border border-border/80 bg-card shadow-xs">
                {reservations.isLoading ? (
                  <LoadingState rows={4} className="p-3" />
                ) : reservations.isError ? (
                  <ErrorState description={errorMessage(reservations.error)} onRetry={() => void reservations.refetch()} />
                ) : (reservations.data ?? []).length === 0 ? (
                  <EmptyState icon={Users} title="Aucune réservation pour ce spectacle" compact />
                ) : view === "reservations" ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] border-collapse text-[13px]">
                      <thead>
                        <tr className="h-9 border-b border-border bg-surface/70 text-left text-xs text-foreground-secondary">
                          <th scope="col" className="w-10 pl-3 pr-1">
                            <TableCheckbox
                              checked={resHeader}
                              onCheckedChange={(v) => setSelectedRes(v ? resIds : [])}
                              label="Sélectionner toutes les réservations affichées"
                            />
                          </th>
                          <th scope="col" className="w-24 px-2 font-semibold">N°</th>
                          <th scope="col" className="px-2 font-semibold">Réservé par</th>
                          <th scope="col" className="w-28 px-2 font-semibold">Commune</th>
                          <th scope="col" className="px-2 font-semibold">Spectateurs</th>
                          <th scope="col" className="w-12 px-2 text-right font-semibold">Pl.</th>
                          <th scope="col" className="w-24 px-2 font-semibold">Le</th>
                          <th scope="col" className="w-14 px-3 text-right font-semibold sticky right-0 z-[1] bg-card bg-[linear-gradient(hsl(var(--surface)/0.7),hsl(var(--surface)/0.7))] xl:static xl:bg-transparent xl:bg-none">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {resRows.map((r: Reservation) => {
                          const sel = selectedRes.includes(r.id);
                          return (
                            <tr key={r.id} className={cn("min-h-[40px] border-b border-border/50 last:border-b-0", sel ? "bg-selected" : "hover:bg-hover")}>
                              <td className="py-2 pl-3 pr-1 align-top">
                                <TableCheckbox
                                  checked={sel}
                                  onCheckedChange={(v) => setSelectedRes((s) => (v ? [...s, r.id] : s.filter((x) => x !== r.id)))}
                                  label={`Sélectionner la réservation ${r.reservation_number}`}
                                />
                              </td>
                              <td className="px-2 py-2 align-top font-mono text-[12px]">{r.reservation_number}</td>
                              <td className="px-2 py-2 align-top">
                                <span className="block font-semibold">
                                  {r.contact_last_name} {r.contact_first_name}
                                  {r.contact_nickname && (
                                    <span className="ml-1 font-normal text-foreground-secondary">« {r.contact_nickname} »</span>
                                  )}
                                </span>
                                <a href={`mailto:${r.contact_email}`} className="block max-w-[220px] truncate text-[12px] text-muted-foreground hover:text-primary-ink hover:underline">
                                  {r.contact_email}
                                </a>
                              </td>
                              <td className="px-2 py-2 align-top text-[12px]">{r.contact_city}</td>
                              <td className="px-2 py-2 align-top">
                                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                                  {r.festival_spectators.map((s) => (
                                    <li key={s.id} className="flex items-center gap-1.5 text-[12px]">
                                      {s.last_name} {s.first_name} <KindTag kind={s.kind} />
                                    </li>
                                  ))}
                                </ul>
                              </td>
                              <td className="px-2 py-2 text-right align-top tabular-nums">{r.festival_spectators.length}</td>
                              <td className="px-2 py-2 align-top text-[12px] tabular-nums text-muted-foreground">
                                {formatDay(r.created_at)}
                                {r.created_by_admin && <span className="block">par l'accueil</span>}
                              </td>
                              <td className="px-3 py-1.5 text-right align-top sticky right-0 bg-card shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)] xl:static xl:bg-transparent xl:shadow-none">
                                <RowAction label="Supprimer la réservation" tone="danger" onClick={() => askDeleteReservations([r.id])}>
                                  <Trash2 />
                                </RowAction>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] border-collapse text-[13px]">
                      <thead>
                        <tr className="h-9 border-b border-border bg-surface/70 text-left text-xs text-foreground-secondary">
                          <th scope="col" className="w-10 pl-3 pr-1">
                            <TableCheckbox
                              checked={spHeader}
                              onCheckedChange={(v) => setSelectedSp(v ? spIds : [])}
                              label="Sélectionner tous les spectateurs affichés"
                            />
                          </th>
                          <th scope="col" className="px-2 font-semibold">Nom</th>
                          <th scope="col" className="px-2 font-semibold">Prénom</th>
                          <th scope="col" className="w-20 px-2 font-semibold">Type</th>
                          <th scope="col" className="w-24 px-2 font-semibold">N° résa</th>
                          <th scope="col" className="px-2 font-semibold">Réservé par</th>
                          <th scope="col" className="w-28 px-2 font-semibold">Commune</th>
                          <th scope="col" className="w-14 px-3 text-right font-semibold sticky right-0 z-[1] bg-card bg-[linear-gradient(hsl(var(--surface)/0.7),hsl(var(--surface)/0.7))] xl:static xl:bg-transparent xl:bg-none">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {spRows.map((s) => {
                          const sel = selectedSp.includes(s.id);
                          return (
                            <tr key={s.id} className={cn("h-[38px] border-b border-border/50 last:border-b-0", sel ? "bg-selected" : "hover:bg-hover")}>
                              <td className="pl-3 pr-1">
                                <TableCheckbox
                                  checked={sel}
                                  onCheckedChange={(v) => setSelectedSp((x) => (v ? [...x, s.id] : x.filter((i) => i !== s.id)))}
                                  label={`Sélectionner ${s.first_name} ${s.last_name}`}
                                />
                              </td>
                              <td className="px-2 font-semibold">{s.last_name}</td>
                              <td className="px-2">{s.first_name}</td>
                              <td className="px-2"><KindTag kind={s.kind} /></td>
                              <td className="px-2 font-mono text-[12px]">{s.reservation.reservation_number}</td>
                              <td className="px-2 text-[12px]">{contactName(s.reservation)}</td>
                              <td className="px-2 text-[12px]">{s.reservation.contact_city}</td>
                              <td className="px-3 text-right sticky right-0 bg-card shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.12)] xl:static xl:bg-transparent xl:shadow-none">
                                <RowAction label="Supprimer ce spectateur" tone="danger" onClick={() => askDeleteSpectators([s.id])}>
                                  <Trash2 />
                                </RowAction>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}

      {/* Confirmation des suppressions individuelles ou groupées */}
      <AlertDialog open={!!pending} onOpenChange={(o) => !o && !deleting && setPending(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">
              {pending?.kind === "reservations"
                ? `Supprimer ${plural(pending.ids.length, "réservation")} ?`
                : `Supprimer ${plural(pending?.ids.length ?? 0, "spectateur")} ?`}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-1.5 text-[13px]">
                {pending?.kind === "reservations" ? (
                  <p>
                    {plural(pending.spectators, "spectateur")} ainsi que les noms, emails et communes associés seront définitivement effacés.
                  </p>
                ) : (
                  <p>
                    Les noms et prénoms seront définitivement effacés.
                    {pending && pending.kind === "spectators" && pending.emptied > 0 &&
                      ` ${plural(pending.emptied, "réservation n'aura", "réservations n'auront")} plus de spectateur et ser${pending.emptied > 1 ? "ont" : "a"} supprimée${pending.emptied > 1 ? "s" : ""} avec ses coordonnées.`}
                  </p>
                )}
                <p>Les places libérées redeviennent aussitôt réservables.</p>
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

      {show && (
        <>
          <DeletionDialog open={clearOpen} onOpenChange={setClearOpen} shows={[show]} mode="spectators" />
          <EmailingDialog open={emailOpen} onOpenChange={setEmailOpen} show={show} preset={show.cancelled_at ? "cancellation" : "information"} />
          <Dialog open={bookOpen} onOpenChange={setBookOpen}>
            <DialogContent className="max-h-[92dvh] max-w-2xl gap-3 overflow-y-auto p-4 sm:p-5">
              <DialogHeader className="space-y-1 text-left">
                <DialogTitle className="text-base">Nouvelle réservation — {show.title}</DialogTitle>
                <DialogDescription className="text-[12px]">
                  Saisie par l'accueil (par exemple pour une réservation par téléphone). {plural(show.remaining, "place libre", "places libres")}.
                </DialogDescription>
              </DialogHeader>
              <BookingForm
                key={`${show.id}-${bookOpen}`}
                mode="admin"
                show={{ id: show.id, title: show.title, remaining: show.remaining, max_per_reservation: show.max_per_reservation }}
                onCancel={() => setBookOpen(false)}
                onSuccess={async (r) => {
                  setBookOpen(false);
                  await refresh();
                  toast.success(`Réservation ${r.reservation_number} enregistrée`, {
                    description: `${plural(r.spectators.length, "place")} · ${plural(r.remaining, "place restante", "places restantes")}.`,
                  });
                }}
              />
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
};

export default AdminFestivalReservations;
