/**
 * Optimisation des affiches du Festival, entièrement dans le navigateur, avant l'envoi :
 *  - conversion en WebP (natif quand le navigateur sait l'encoder, sinon encodeur
 *    WebAssembly chargé à la demande — nécessaire sur iPhone / Safari) ;
 *  - 1 600 px maximum sur le plus grand côté, proportions conservées ;
 *  - qualité 80 %, abaissée si besoin pour viser 100–300 Ko ;
 *  - 1 Mo maximum (qualité puis dimensions réduites jusqu'à y parvenir).
 * Seule la version optimisée est envoyée : l'original ne quitte jamais l'appareil.
 */

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const ACCEPT_ATTRIBUTE = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";

export const MAX_DIMENSION = 1600;
export const TARGET_BYTES = 300 * 1024;
export const MAX_BYTES = 1024 * 1024;
/** Taille maximale du fichier choisi (avant optimisation) */
export const MAX_INPUT_BYTES = 40 * 1024 * 1024;

/** Qualités essayées pour rester sous 300 Ko sans dégrader visiblement l'image */
const TARGET_QUALITIES = [0.8, 0.72, 0.65];
/** Qualités de secours pour passer sous 1 Mo */
const LIMIT_QUALITIES = [0.58, 0.5, 0.45];
const MIN_DIMENSION = 600;

export interface OptimizedImage {
  blob: Blob;
  width: number;
  height: number;
  size: number;
  quality: number;
  originalName: string;
  originalSize: number;
  originalWidth: number;
  originalHeight: number;
}

const EXT_OK = /\.(jpe?g|png|webp)$/i;

/** Message d'erreur explicite, ou null si le fichier est accepté. */
export const validateImageFile = (file: File): string | null => {
  const typeOk = (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type);
  if (!typeOk && !(file.type === "" && EXT_OK.test(file.name))) {
    return "Format non accepté : choisissez une image JPEG, PNG ou WebP.";
  }
  if (file.size === 0) return "Le fichier est vide.";
  if (file.size > MAX_INPUT_BYTES) return "Image trop lourde (40 Mo maximum avant optimisation).";
  return null;
};

type Source = { image: CanvasImageSource; width: number; height: number; release: () => void };

const loadSource = async (file: File): Promise<Source> => {
  // createImageBitmap applique l'orientation EXIF des photos de téléphone
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { image: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      /* repli sur <img> ci-dessous */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { image: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("Impossible de lire cette image : le fichier est peut-être endommagé.");
  }
};

const draw = (source: Source, width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Votre navigateur ne permet pas de préparer l'image.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source.image, 0, 0, width, height);
  return canvas;
};

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

let nativeWebp: Promise<boolean> | null = null;
/** Le navigateur sait-il encoder du WebP ? (Safari renvoie un PNG à la place) */
const supportsNativeWebp = () => {
  if (!nativeWebp) {
    nativeWebp = (async () => {
      try {
        const c = document.createElement("canvas");
        c.width = 2;
        c.height = 2;
        const blob = await toBlob(c, "image/webp", 0.8);
        return blob?.type === "image/webp";
      } catch {
        return false;
      }
    })();
  }
  return nativeWebp;
};

const encodeWebp = async (canvas: HTMLCanvasElement, quality: number): Promise<Blob> => {
  if (await supportsNativeWebp()) {
    const blob = await toBlob(canvas, "image/webp", quality);
    if (blob && blob.type === "image/webp") return blob;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Votre navigateur ne permet pas de préparer l'image.");
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { default: encode } = await import("@jsquash/webp/encode");
  const buffer = await encode(data, { quality: Math.round(quality * 100) });
  return new Blob([buffer], { type: "image/webp" });
};

export interface OptimizeOptions {
  /** Plus grand côté en pixels (1 600 par défaut ; 2 000 pour les pages du programme) */
  maxDimension?: number;
  /** Poids visé tant que la qualité reste bonne (300 Ko par défaut) */
  targetBytes?: number;
}

/** Réglages des pages du programme papier : plus grandes que les affiches, pour lire les petits textes. */
export const PROGRAM_PAGE_OPTIONS: OptimizeOptions = { maxDimension: 2000, targetBytes: 450 * 1024 };

/** Convertit, redimensionne et compresse l'image choisie. */
export const optimizeImage = async (file: File, options: OptimizeOptions = {}): Promise<OptimizedImage> => {
  const invalid = validateImageFile(file);
  if (invalid) throw new Error(invalid);
  const source = await loadSource(file);
  return optimizeSource(source, { name: file.name, size: file.size }, options);
};

/**
 * Même optimisation à partir d'un canvas déjà dessiné (page d'un PDF rendue
 * dans le navigateur, par exemple). Le canvas n'est pas modifié.
 */
export const optimizeCanvas = (
  canvas: HTMLCanvasElement,
  original: { name: string; size: number },
  options: OptimizeOptions = {},
): Promise<OptimizedImage> =>
  optimizeSource({ image: canvas, width: canvas.width, height: canvas.height, release: () => {} }, original, options);

const optimizeSource = async (
  source: Source,
  original: { name: string; size: number },
  { maxDimension = MAX_DIMENSION, targetBytes = TARGET_BYTES }: OptimizeOptions,
): Promise<OptimizedImage> => {
  try {
    const { width: w0, height: h0 } = source;
    if (!w0 || !h0) throw new Error("Impossible de lire les dimensions de l'image.");

    const scale = Math.min(1, maxDimension / Math.max(w0, h0));
    let width = Math.max(1, Math.round(w0 * scale));
    let height = Math.max(1, Math.round(h0 * scale));
    let canvas = draw(source, width, height);

    let quality = TARGET_QUALITIES[0];
    let blob = await encodeWebp(canvas, quality);

    // 1. Viser le poids cible (300 Ko pour une affiche) tant que la qualité reste bonne
    for (const q of TARGET_QUALITIES.slice(1)) {
      if (blob.size <= targetBytes) break;
      quality = q;
      blob = await encodeWebp(canvas, quality);
    }
    // 2. Limite stricte : 1 Mo (qualité d'abord, puis dimensions)
    for (const q of LIMIT_QUALITIES) {
      if (blob.size <= MAX_BYTES) break;
      quality = q;
      blob = await encodeWebp(canvas, quality);
    }
    while (blob.size > MAX_BYTES && Math.max(width, height) > MIN_DIMENSION) {
      width = Math.round(width * 0.85);
      height = Math.round(height * 0.85);
      canvas = draw(source, width, height);
      blob = await encodeWebp(canvas, quality);
    }
    if (blob.size > MAX_BYTES) {
      throw new Error("Impossible de réduire cette image sous 1 Mo. Essayez avec une autre image.");
    }

    return {
      blob,
      width,
      height,
      size: blob.size,
      quality,
      originalName: original.name,
      originalSize: original.size,
      originalWidth: w0,
      originalHeight: h0,
    };
  } finally {
    source.release();
  }
};
