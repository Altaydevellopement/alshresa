/**
 * Affiches du Festival dans Supabase Storage (bucket « festival-images » uniquement).
 *
 * - L'envoi passe par l'API Storage avec la session de l'administrateur : les
 *   règles côté serveur n'acceptent que les administrateurs, le format WebP,
 *   1 Mo maximum et le dossier spectacles/<id du spectacle>/.
 * - Les fichiers à supprimer sont d'abord inscrits dans la file
 *   festival_storage_cleanup (automatiquement, par la base). processCleanup
 *   les supprime puis demande au serveur de vérifier qu'ils ont bien disparu :
 *   un échec laisse le fichier dans la file, retenté plus tard.
 */
import { nanoid } from "nanoid";
import { supabase } from "@/integrations/supabase/client";

export const FESTIVAL_BUCKET = "festival-images";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

/** URL publique d'une affiche (bucket public, fichiers aux noms uniques). */
export const festivalImageUrl = (path: string | null | undefined) =>
  path ? supabase.storage.from(FESTIVAL_BUCKET).getPublicUrl(path).data.publicUrl : null;

/** Nom de fichier lisible tiré du chemin (spectacles/<id>/<nom>.webp → <nom>.webp) */
export const fileNameFromPath = (path: string) => path.split("/").pop() ?? path;

const slugify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50) || "affiche";

const randomSuffix = () => nanoid(10).toLowerCase().replace(/[^a-z0-9]/g, "x");

/** Chemin d'une nouvelle affiche : spectacles/<id>/<titre>-<aléatoire>.webp */
export const buildImagePath = (showId: string, title: string) =>
  `spectacles/${showId}/${slugify(title)}-${randomSuffix()}.webp`;

/** Chemin d'une page du programme papier : programme/page-<nom du fichier>-<aléatoire>.webp */
export const buildProgramPagePath = (label: string) =>
  `programme/${slugify(`page ${label.replace(/\.[a-z0-9]+$/i, "")}`).replace(/-+$/, "")}-${randomSuffix()}.webp`;

const explainStorageError = (status: number, raw: string) => {
  const text = raw.toLowerCase();
  if (status === 413 || text.includes("too large") || text.includes("maximum allowed size")) {
    return "Image trop volumineuse : 1 Mo maximum.";
  }
  if (text.includes("mime") || text.includes("invalid_mime_type")) {
    return "Format refusé par le stockage (seul le WebP optimisé est accepté).";
  }
  if (status === 401 || status === 403 || text.includes("row-level security") || text.includes("unauthorized")) {
    return "Envoi refusé : votre session a peut-être expiré ou vous n'êtes pas administrateur. Reconnectez-vous.";
  }
  if (text.includes("already exists") || text.includes("duplicate")) {
    return "Un fichier portant ce nom existe déjà. Réessayez.";
  }
  if (text.includes("bucket not found")) {
    return "Le stockage des images du Festival n'est pas encore installé (bucket festival-images introuvable).";
  }
  return `L'envoi a échoué (erreur ${status || "réseau"}).`;
};

export interface UploadHandle {
  promise: Promise<void>;
  abort: () => void;
}

/**
 * Envoie le fichier optimisé avec suivi réel de la progression (XMLHttpRequest).
 * onProgress reçoit un pourcentage de 0 à 100.
 */
export const uploadFestivalImage = async (
  path: string,
  blob: Blob,
  onProgress: (percent: number) => void,
): Promise<UploadHandle> => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Session expirée : reconnectez-vous pour envoyer l'image.");

  const xhr = new XMLHttpRequest();
  const url = `${SUPABASE_URL}/storage/v1/object/${FESTIVAL_BUCKET}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;

  const promise = new Promise<void>((resolve, reject) => {
    xhr.open("POST", url);
    xhr.setRequestHeader("authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", SUPABASE_KEY);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("content-type", "image/webp");
    // Les noms de fichiers sont uniques : l'affiche peut rester longtemps en cache
    xhr.setRequestHeader("cache-control", "max-age=31536000");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(explainStorageError(xhr.status, xhr.responseText || "")));
      }
    };
    xhr.onerror = () => reject(new Error("Connexion interrompue pendant l'envoi de l'image. Vérifiez votre réseau et réessayez."));
    xhr.onabort = () => reject(new Error("Envoi annulé."));
    xhr.ontimeout = () => reject(new Error("L'envoi a pris trop de temps. Réessayez."));
    xhr.timeout = 120_000;
    xhr.send(blob);
  });

  return { promise, abort: () => xhr.abort() };
};

export interface CleanupResult {
  /** Chemins traités avec succès (fichier supprimé ou déjà absent) */
  removed: string[];
  /** Chemins toujours en attente (une nouvelle tentative sera faite) */
  remaining: string[];
  error?: string;
}

/**
 * Supprime réellement les fichiers inscrits dans la file de suppression.
 * Sans argument : traite toute la file (reprise après un échec).
 */
export const processCleanup = async (paths?: string[]): Promise<CleanupResult> => {
  let list = paths;
  if (!list) {
    const { data, error } = await supabase.rpc("festival_cleanup_pending");
    if (error) return { removed: [], remaining: [], error: error.message };
    list = (data ?? []).map((r) => r.path);
  }
  list = Array.from(new Set(list.filter(Boolean)));
  if (list.length === 0) return { removed: [], remaining: [] };

  const removed: string[] = [];
  const remaining: string[] = [];
  let lastError: string | undefined;

  for (let i = 0; i < list.length; i += 100) {
    const chunk = list.slice(i, i + 100);
    const { error: storageError } = await supabase.storage.from(FESTIVAL_BUCKET).remove(chunk);
    // Le serveur vérifie lui-même quels fichiers ont réellement disparu
    const { data: left, error: reportError } = await supabase.rpc("festival_cleanup_report", {
      p_paths: chunk,
      p_error: storageError?.message ?? null,
    });
    if (reportError) {
      lastError = reportError.message;
      remaining.push(...chunk);
      continue;
    }
    const leftSet = new Set(left ?? []);
    for (const p of chunk) (leftSet.has(p) ? remaining : removed).push(p);
    if (storageError) lastError = storageError.message;
  }
  return { removed, remaining, error: remaining.length ? lastError ?? "Fichier toujours présent" : undefined };
};

/** Copie une affiche vers un autre spectacle (duplication). */
export const copyFestivalImage = async (fromPath: string, toPath: string) => {
  const { error } = await supabase.storage.from(FESTIVAL_BUCKET).copy(fromPath, toPath);
  if (error) throw new Error(`Copie de l'affiche impossible : ${error.message}`);
};
