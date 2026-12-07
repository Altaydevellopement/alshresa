/**
 * Programme papier fourni en PDF : chaque page est dessinée dans le navigateur
 * (PDF.js, chargé seulement à ce moment-là) puis optimisée comme une image.
 * Le PDF lui-même n'est jamais envoyé.
 */
import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { optimizeCanvas, type OptimizeOptions, type OptimizedImage } from "./image";

export const isPdfFile = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);

/** Taille maximale d'un PDF accepté */
export const MAX_PDF_BYTES = 150 * 1024 * 1024;

let pdfjsPromise: Promise<typeof import("pdfjs-dist/legacy/build/pdf.mjs")> | null = null;

const loadPdfJs = () => {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([
      import("pdfjs-dist/legacy/build/pdf.mjs"),
      import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
    ]).then(([pdfjs, worker]) => {
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      return pdfjs;
    });
    pdfjsPromise.catch(() => {
      pdfjsPromise = null;
    });
  }
  return pdfjsPromise;
};

export interface OpenedPdf {
  pageCount: number;
  /** Dessine et optimise la page demandée (numérotée à partir de 1) */
  renderPage: (pageNumber: number) => Promise<OptimizedImage>;
  close: () => void;
}

/** Ouvre le PDF et indique son nombre de pages. */
export const openPdf = async (file: File, options: OptimizeOptions): Promise<OpenedPdf> => {
  if (file.size > MAX_PDF_BYTES) throw new Error("PDF trop lourd (150 Mo maximum).");
  let pdfjs: Awaited<ReturnType<typeof loadPdfJs>>;
  try {
    pdfjs = await loadPdfJs();
  } catch {
    throw new Error("Le lecteur de PDF n'a pas pu être chargé. Vérifiez votre connexion et réessayez.");
  }

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let doc: PDFDocumentProxy;
  try {
    doc = await task.promise;
  } catch (e) {
    void task.destroy();
    const name = e && typeof e === "object" && "name" in e ? String((e as { name: unknown }).name) : "";
    if (name === "PasswordException") {
      throw new Error("Ce PDF est protégé par un mot de passe : enregistrez-en une version sans mot de passe.");
    }
    throw new Error("Impossible de lire ce PDF : le fichier est peut-être endommagé.");
  }

  const maxDimension = options.maxDimension ?? 2000;

  const renderPage = async (pageNumber: number) => {
    const page = await doc.getPage(pageNumber);
    try {
      const base = page.getViewport({ scale: 1 });
      // Le plus grand côté de la page atteint maxDimension (rendu net des textes)
      const scale = maxDimension / Math.max(base.width, base.height);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Votre navigateur ne permet pas de préparer les pages.");
      // Fond blanc : les zones transparentes du PDF ne deviennent pas noires
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, viewport }).promise;
      const label = `${file.name.replace(/\.pdf$/i, "")} p${pageNumber}`;
      const image = await optimizeCanvas(canvas, { name: label, size: file.size }, options);
      canvas.width = 0;
      canvas.height = 0;
      return image;
    } finally {
      page.cleanup();
    }
  };

  return {
    pageCount: doc.numPages,
    renderPage,
    close: () => void task.destroy(),
  };
};
