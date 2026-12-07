/**
 * Programme papier du Festival, feuilletable sur /festivalprogram.
 *
 * Les pages sont des images WebP du bucket « festival-images » (dossier
 * programme/). Chaque opération est vérifiée côté serveur (fonctions réservées
 * aux administrateurs, règles Storage). Une image retirée part dans la file de
 * suppression commune aux affiches : un échec est retenté automatiquement.
 */
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { OptimizedImage } from "./image";
import { buildProgramPagePath, FESTIVAL_BUCKET, processCleanup, uploadFestivalImage } from "./storage";
import { festivalKeys } from "./api";
import { plural } from "./format";

export type ProgramPageRow = Database["public"]["Tables"]["festival_program_pages"]["Row"];
export type PublicProgramPage = Database["public"]["Functions"]["festival_program_pages_public"]["Returns"][number];

export const programKeys = {
  admin: [...festivalKeys.all, "program", "admin"] as const,
  public: [...festivalKeys.all, "program", "public"] as const,
  visible: [...festivalKeys.all, "program", "visible"] as const,
};

const unwrap = <T>(res: { data: T | null; error: { message: string } | null }): T => {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
};

const leftoverWarning = (n: number) =>
  `${plural(n, "ancien fichier")} n'${n > 1 ? "ont" : "a"} pas pu être supprimé${n > 1 ? "s" : ""} du stockage. ` +
  "Une nouvelle tentative sera faite automatiquement (rubrique Stockage et maintenance).";

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

/** Page publique : activation et pages (les administrateurs voient les pages même désactivées). */
export const fetchPublicProgram = async () => {
  const [enabled, pages] = await Promise.all([
    supabase.rpc("festival_program_enabled"),
    supabase.rpc("festival_program_pages_public"),
  ]);
  return { enabled: !!unwrap(enabled), pages: unwrap(pages) ?? [] };
};

export const fetchProgramVisible = async () => {
  const { data, error } = await supabase.rpc("festival_program_visible");
  // Migration pas encore installée, réseau coupé… : pas de lien
  if (error) return false;
  return !!data;
};

/** Administration : toutes les pages (avec poids et dimensions) et le réglage d'activation. */
export const fetchAdminProgram = async () => {
  const [settings, pages] = await Promise.all([
    supabase.from("global_settings").select("id, festival_program_enabled").order("created_at").limit(1).maybeSingle(),
    supabase
      .from("festival_program_pages")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
  ]);
  const s = unwrap(settings);
  return {
    settingsId: s?.id ?? null,
    enabled: !!s?.festival_program_enabled,
    pages: (unwrap(pages) ?? []) as ProgramPageRow[],
  };
};

// ---------------------------------------------------------------------------
// Écriture (administrateurs)
// ---------------------------------------------------------------------------
export const setProgramEnabled = async (settingsId: string, enabled: boolean) =>
  unwrap(
    await supabase
      .from("global_settings")
      .update({ festival_program_enabled: enabled })
      .eq("id", settingsId)
      .select("festival_program_enabled")
      .single(),
  );

/** Envoie une page optimisée et l'ajoute à la fin du programme. */
export const addProgramPage = async (
  image: OptimizedImage,
  label: string,
  onProgress: (percent: number) => void,
): Promise<string> => {
  const path = buildProgramPagePath(label);
  const upload = await uploadFestivalImage(path, image.blob, onProgress);
  await upload.promise;
  const { data, error } = await supabase.rpc("festival_program_add_page", {
    p_path: path,
    p_size: image.size,
    p_width: image.width,
    p_height: image.height,
  });
  if (error || !data) {
    // Le fichier envoyé n'est rattaché à aucune page : on le retire aussitôt
    await supabase.storage.from(FESTIVAL_BUCKET).remove([path]);
    throw new Error(`L'image a été envoyée mais la page n'a pas pu être ajoutée : ${error?.message ?? "erreur inconnue"}`);
  }
  return data;
};

/** Remplace l'image d'une page ; l'ancienne est supprimée du stockage. Renvoie d'éventuels avertissements. */
export const replaceProgramPage = async (
  pageId: string,
  image: OptimizedImage,
  label: string,
  onProgress: (percent: number) => void,
): Promise<string[]> => {
  const path = buildProgramPagePath(label);
  const upload = await uploadFestivalImage(path, image.blob, onProgress);
  await upload.promise;
  const { data: oldPath, error } = await supabase.rpc("festival_program_set_page_image", {
    p_page_id: pageId,
    p_path: path,
    p_size: image.size,
    p_width: image.width,
    p_height: image.height,
  });
  if (error) {
    await supabase.storage.from(FESTIVAL_BUCKET).remove([path]);
    throw new Error(`L'image a été envoyée mais n'a pas pu remplacer la page : ${error.message}`);
  }
  if (!oldPath) return [];
  const cleanup = await processCleanup([oldPath]);
  return cleanup.remaining.length ? [leftoverWarning(cleanup.remaining.length)] : [];
};

/** Nouvel ordre : la liste complète des pages, dans l'ordre voulu. */
export const reorderProgram = async (pageIds: string[]) => {
  unwrap(await supabase.rpc("festival_program_reorder", { p_page_ids: pageIds }));
};

/** Supprime des pages et leurs fichiers. Renvoie d'éventuels avertissements. */
export const deleteProgramPages = async (pageIds: string[]): Promise<string[]> => {
  const paths = unwrap(await supabase.rpc("festival_program_delete_pages", { p_page_ids: pageIds })) ?? [];
  if (!paths.length) return [];
  const cleanup = await processCleanup(paths);
  return cleanup.remaining.length ? [leftoverWarning(cleanup.remaining.length)] : [];
};
