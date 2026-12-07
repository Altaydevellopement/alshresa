/**
 * Opérations du module Festival. Chaque opération sensible est vérifiée côté
 * serveur (rôle administrateur dans les fonctions SQL + règles RLS / Storage).
 * Les fonctions renvoient des avertissements quand une étape annexe n'a pas
 * abouti : l'interface n'affiche alors pas de message de réussite.
 */
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { OptimizedImage } from "./image";
import { buildImagePath, copyFestivalImage, processCleanup, uploadFestivalImage, FESTIVAL_BUCKET } from "./storage";
import { plural } from "./format";

type Fns = Database["public"]["Functions"];
type TablesT = Database["public"]["Tables"];

export type AdminShow = Fns["festival_admin_shows"]["Returns"][number];
export type PublicShow = Fns["festival_public_shows"]["Returns"][number];
export type MyFestivalReservation = Fns["festival_my_reservations"]["Returns"][number];
export type StorageFile = Fns["festival_storage_files"]["Returns"][number];
export type DeletionSummary = Fns["festival_deletion_summary"]["Returns"][number];
export type Spectator = TablesT["festival_spectators"]["Row"];
export type Reservation = TablesT["festival_reservations"]["Row"] & { festival_spectators: Spectator[] };

export const festivalKeys = {
  all: ["festival"] as const,
  adminShows: ["festival", "admin-shows"] as const,
  reservations: (showId: string) => ["festival", "reservations", showId] as const,
  storage: ["festival", "storage"] as const,
  cleanup: ["festival", "cleanup"] as const,
  publicShows: ["festival", "public-shows"] as const,
  hasPublic: ["festival", "has-public"] as const,
  mine: ["festival", "mine"] as const,
};

const unwrap = <T>(res: { data: T | null; error: { message: string } | null }): T => {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
};

export const fetchAdminShows = async () => unwrap(await supabase.rpc("festival_admin_shows")) ?? [];

export const fetchReservations = async (showIds: string[]): Promise<Reservation[]> => {
  if (showIds.length === 0) return [];
  const data = unwrap(
    await supabase
      .from("festival_reservations")
      .select("*, festival_spectators(*)")
      .in("show_id", showIds)
      .order("created_at", { ascending: true }),
  ) as Reservation[] | null;
  return (data ?? []).map((r) => ({
    ...r,
    festival_spectators: [...(r.festival_spectators ?? [])].sort(
      (a, b) => a.created_at.localeCompare(b.created_at) || a.last_name.localeCompare(b.last_name, "fr"),
    ),
  }));
};

export const fetchDeletionSummary = async (showIds: string[]) =>
  unwrap(await supabase.rpc("festival_deletion_summary", { p_show_ids: showIds })) ?? [];

// ---------------------------------------------------------------------------
// Spectacles
// ---------------------------------------------------------------------------
export interface ShowInput {
  title: string;
  description: string | null;
  starts_at: string;
  duration_minutes: number | null;
  venue: string;
  age_recommendation: string | null;
  price: string | null;
  capacity: number;
  max_per_reservation: number;
  status: "draft" | "published";
  booking_open: boolean;
}

export type ImageChange = { kind: "keep" } | { kind: "new"; image: OptimizedImage };

/** Le spectacle est enregistré, mais l'affiche n'a pas pu l'être. */
export class PartialSaveError extends Error {
  constructor(message: string, public showId: string) {
    super(message);
  }
}

export interface SaveResult {
  showId: string;
  warnings: string[];
}

const LEFTOVER_WARNING = (n: number) =>
  `${plural(n, "ancien fichier")} n'${n > 1 ? "ont" : "a"} pas pu être supprimé${n > 1 ? "s" : ""} du stockage. ` +
  "Une nouvelle tentative sera faite automatiquement (rubrique Stockage et maintenance).";

/** Envoie l'affiche optimisée et la rattache au spectacle (l'ancienne est supprimée ensuite). */
export const attachNewImage = async (
  showId: string,
  title: string,
  image: OptimizedImage,
  onProgress: (percent: number) => void,
): Promise<string[]> => {
  const path = buildImagePath(showId, title);
  const upload = await uploadFestivalImage(path, image.blob, onProgress);
  await upload.promise;

  const { data: oldPath, error } = await supabase.rpc("festival_set_show_image", {
    p_show_id: showId,
    p_path: path,
    p_size: image.size,
    p_width: image.width,
    p_height: image.height,
  });
  if (error) {
    // Le fichier envoyé n'est rattaché à rien : on le retire aussitôt
    await supabase.storage.from(FESTIVAL_BUCKET).remove([path]);
    throw new Error(`L'image a été envoyée mais n'a pas pu être enregistrée : ${error.message}`);
  }
  if (!oldPath) return [];
  const cleanup = await processCleanup([oldPath]);
  return cleanup.remaining.length ? [LEFTOVER_WARNING(cleanup.remaining.length)] : [];
};

export const saveShow = async (
  id: string | null,
  input: ShowInput,
  image: ImageChange,
  onProgress: (percent: number) => void,
): Promise<SaveResult> => {
  let showId: string;
  if (id) {
    unwrap(await supabase.from("festival_shows").update(input).eq("id", id).select("id").single());
    showId = id;
  } else {
    const { data: row, error } = await supabase.from("festival_shows").insert(input).select("id").single();
    if (error || !row) throw new Error(error?.message ?? "Le spectacle n'a pas pu être créé.");
    showId = row.id;
  }
  if (image.kind === "keep") return { showId, warnings: [] };
  try {
    const warnings = await attachNewImage(showId, input.title, image.image, onProgress);
    return { showId, warnings };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Envoi de l'image impossible.";
    throw new PartialSaveError(`Le spectacle est enregistré, mais pas son image. ${msg}`, showId);
  }
};

/** Supprime réellement l'affiche : référence en base puis fichier dans Storage. */
export const removeShowImage = async (showId: string) => {
  const { data: current, error } = await supabase.from("festival_shows").select("image_path").eq("id", showId).single();
  if (error) throw new Error(error.message);
  const oldPath = current?.image_path;
  if (!oldPath) return;
  // Le déclencheur inscrit l'ancien fichier dans la file de suppression
  unwrap(await supabase.from("festival_shows").update({ image_path: null }).eq("id", showId).select("id").single());
  const cleanup = await processCleanup([oldPath]);
  if (cleanup.remaining.length) {
    throw new Error(
      "L'image a été retirée du spectacle, mais le fichier n'a pas pu être supprimé du stockage. " +
        "Une nouvelle tentative sera faite automatiquement (rubrique Stockage et maintenance).",
    );
  }
};

export const duplicateShow = async (show: AdminShow): Promise<SaveResult> => {
  const newId = unwrap(await supabase.rpc("festival_duplicate_show", { p_show_id: show.id })) as string;
  if (!show.image_path) return { showId: newId, warnings: [] };
  try {
    const path = buildImagePath(newId, show.title);
    await copyFestivalImage(show.image_path, path);
    const { error } = await supabase.rpc("festival_set_show_image", {
      p_show_id: newId,
      p_path: path,
      p_size: show.image_size ?? 1,
      p_width: show.image_width ?? 0,
      p_height: show.image_height ?? 0,
    });
    if (error) {
      await supabase.storage.from(FESTIVAL_BUCKET).remove([path]);
      throw new Error(error.message);
    }
    return { showId: newId, warnings: [] };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return { showId: newId, warnings: [`Le spectacle est dupliqué, mais pas son affiche. ${msg}`.trim()] };
  }
};

export const setShowCancelled = async (showId: string, cancelled: boolean) =>
  unwrap(
    await supabase
      .from("festival_shows")
      .update({ cancelled_at: cancelled ? new Date().toISOString() : null })
      .eq("id", showId)
      .select("id")
      .single(),
  );

export const setShowArchived = async (showIds: string[], archived: boolean) =>
  unwrap(
    await supabase
      .from("festival_shows")
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .in("id", showIds)
      .select("id"),
  );

export const setShowPublished = async (showId: string, published: boolean) =>
  unwrap(
    await supabase
      .from("festival_shows")
      .update({ status: published ? "published" : "draft" })
      .eq("id", showId)
      .select("id")
      .single(),
  );

export const setBookingOpen = async (showId: string, open: boolean) =>
  unwrap(await supabase.from("festival_shows").update({ booking_open: open }).eq("id", showId).select("id").single());

export interface DeleteShowsResult {
  deletedShows: number;
  deletedReservations: number;
  deletedSpectators: number;
  /** Fichiers que le stockage n'a pas encore supprimés (reprise automatique) */
  leftoverFiles: number;
}

/** Suppression définitive : données en cascade (transaction), puis fichiers Storage. */
export const deleteShows = async (showIds: string[]): Promise<DeleteShowsResult> => {
  const rows = unwrap(await supabase.rpc("festival_delete_shows", { p_show_ids: showIds })) ?? [];
  const r = rows[0];
  const queued = r?.queued_paths ?? [];
  const cleanup = queued.length ? await processCleanup(queued) : { remaining: [] as string[] };
  return {
    deletedShows: r?.deleted_shows ?? 0,
    deletedReservations: r?.deleted_reservations ?? 0,
    deletedSpectators: r?.deleted_spectators ?? 0,
    leftoverFiles: cleanup.remaining.length,
  };
};

// ---------------------------------------------------------------------------
// Réservations et spectateurs
// ---------------------------------------------------------------------------
export const deleteSpectators = async (ids: string[]) =>
  unwrap(await supabase.rpc("festival_delete_spectators", { p_spectator_ids: ids }))?.[0];

export const deleteReservations = async (ids: string[]) =>
  unwrap(await supabase.rpc("festival_delete_reservations", { p_reservation_ids: ids }))?.[0];

export const clearShowSpectators = async (showIds: string[]) =>
  unwrap(await supabase.rpc("festival_clear_show_spectators", { p_show_ids: showIds }))?.[0];

export interface SpectatorInput {
  first_name: string;
  last_name: string;
  kind: "adult" | "child";
  child_id?: string | null;
}

export interface BookingInput {
  showId: string;
  contact: { first_name: string; last_name: string; email: string; city: string; nickname?: string };
  spectators: SpectatorInput[];
}

/** Une réservation existe déjà pour ce spectacle au même nom, prénom et commune (et pseudo). */
export class DuplicateBookingError extends Error {}

export const bookShow = async (input: BookingInput) => {
  const nickname = input.contact.nickname?.trim();
  const res = await supabase.rpc("festival_book", {
    p_show_id: input.showId,
    p_contact_first_name: input.contact.first_name.trim(),
    p_contact_last_name: input.contact.last_name.trim(),
    p_contact_email: input.contact.email.trim(),
    p_contact_city: input.contact.city.trim(),
    // Envoyé seulement s'il est rempli
    ...(nickname ? { p_contact_nickname: nickname } : {}),
    p_spectators: input.spectators.map((s) => ({
      first_name: s.first_name.trim(),
      last_name: s.last_name.trim(),
      kind: s.kind,
      child_id: s.child_id ?? null,
    })),
  });
  if (res.error?.hint === "festival_duplicate") throw new DuplicateBookingError(res.error.message);
  const rows = unwrap(res);
  const r = rows?.[0];
  if (!r) throw new Error("La réservation n'a pas pu être confirmée.");
  return r;
};

// ---------------------------------------------------------------------------
// Stockage
// ---------------------------------------------------------------------------
export const fetchStorageFiles = async () => unwrap(await supabase.rpc("festival_storage_files")) ?? [];

export const fetchCleanupPending = async () => unwrap(await supabase.rpc("festival_cleanup_pending")) ?? [];

/**
 * Supprime des fichiers du bucket festival-images. Pour une affiche encore
 * utilisée, la référence du spectacle est d'abord retirée ; pour une page du
 * programme papier, la page est retirée du programme.
 */
export const deleteStorageFiles = async (files: Pick<StorageFile, "name" | "in_use" | "program_page">[]) => {
  const usedPages = files.filter((f) => f.in_use && f.program_page != null).map((f) => f.name);
  const used = files.filter((f) => f.in_use && f.program_page == null).map((f) => f.name);
  const unused = files.filter((f) => !f.in_use).map((f) => f.name);
  if (used.length) {
    // Le déclencheur inscrit chaque ancienne affiche dans la file de suppression
    unwrap(await supabase.from("festival_shows").update({ image_path: null }).in("image_path", used).select("id"));
  }
  if (usedPages.length) {
    // Idem pour les pages du programme papier
    unwrap(await supabase.from("festival_program_pages").delete().in("image_path", usedPages).select("id"));
  }
  if (unused.length) {
    unwrap(await supabase.rpc("festival_queue_orphans", { p_paths: unused }));
  }
  return processCleanup(files.map((f) => f.name));
};

// ---------------------------------------------------------------------------
// Emailing (fonction Edge festival-emailing : clé Brevo côté serveur uniquement)
// ---------------------------------------------------------------------------
export interface EmailingResult {
  recipients: number;
  sent: number;
  failed: string[];
}

export const sendEmailing = async (
  showId: string,
  subject: string,
  message: string,
  only?: string[],
): Promise<EmailingResult> => {
  const { data, error } = await supabase.functions.invoke("festival-emailing", {
    body: { show_id: showId, subject, message, only: only ?? null },
  });
  if (error) {
    let detail = error.message;
    if (error instanceof FunctionsHttpError) {
      try {
        const body = await error.context.json();
        if (body?.error) detail = body.error;
      } catch {
        /* réponse non JSON */
      }
    } else if (/failed to send|fetch/i.test(detail)) {
      detail =
        "La fonction d'envoi festival-emailing est injoignable. Elle doit être déployée une fois dans Supabase (voir le README).";
    }
    throw new Error(detail);
  }
  return data as EmailingResult;
};

export const emailingRecipientsCount = async (showId: string) =>
  (unwrap(await supabase.rpc("festival_emailing_recipients", { p_show_id: showId })) ?? []).length;
