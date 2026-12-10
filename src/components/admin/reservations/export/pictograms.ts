import { jsPDF } from "jspdf";
import type { CellHookData } from "jspdf-autotable";
import { MEAL_ABBREVIATIONS } from "./constants";

/**
 * Pictogrammes vectoriels des exports PDF (à la place des sigles AR / SR / AM).
 * Les données du tableau gardent les sigles : seuls l'affichage et la légende changent.
 */
type Picto = "meal" | "noMeal" | "early" | "check";

const GREEN: [number, number, number] = [34, 139, 84];
const GREY: [number, number, number] = [150, 150, 150];
const RED: [number, number, number] = [200, 50, 50];
const ORANGE: [number, number, number] = [232, 140, 20];

/** Assiette avec fourchette et couteau */
const drawCutlery = (doc: jsPDF, cx: number, cy: number, s: number, color: [number, number, number]) => {
  doc.setDrawColor(...color);
  doc.setLineWidth(0.25);
  doc.circle(cx, cy, s * 0.26, "S");
  // Fourchette (gauche) : manche + 3 dents
  const fx = cx - s * 0.46;
  doc.line(fx, cy - s * 0.42, fx, cy + s * 0.42);
  doc.line(fx - s * 0.08, cy - s * 0.42, fx - s * 0.08, cy - s * 0.18);
  doc.line(fx + s * 0.08, cy - s * 0.42, fx + s * 0.08, cy - s * 0.18);
  doc.line(fx - s * 0.08, cy - s * 0.18, fx + s * 0.08, cy - s * 0.18);
  // Couteau (droite)
  const kx = cx + s * 0.46;
  doc.line(kx, cy - s * 0.42, kx, cy + s * 0.42);
  doc.setFillColor(...color);
  doc.rect(kx - s * 0.02, cy - s * 0.42, s * 0.1, s * 0.34, "F");
};

const drawPicto = (doc: jsPDF, kind: Picto, cx: number, cy: number, s: number) => {
  switch (kind) {
    case "meal":
      drawCutlery(doc, cx, cy, s, GREEN);
      break;
    case "noMeal":
      drawCutlery(doc, cx, cy, s, GREY);
      doc.setDrawColor(...RED);
      doc.setLineWidth(0.35);
      doc.line(cx - s * 0.55, cy + s * 0.45, cx + s * 0.55, cy - s * 0.45);
      break;
    case "early": {
      // Soleil levant : disque + rayons
      doc.setFillColor(...ORANGE);
      doc.setDrawColor(...ORANGE);
      doc.setLineWidth(0.25);
      doc.circle(cx, cy, s * 0.2, "F");
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i;
        doc.line(cx + Math.cos(a) * s * 0.3, cy + Math.sin(a) * s * 0.3, cx + Math.cos(a) * s * 0.46, cy + Math.sin(a) * s * 0.46);
      }
      break;
    }
    case "check":
      doc.setDrawColor(...GREEN);
      doc.setLineWidth(0.45);
      doc.line(cx - s * 0.35, cy, cx - s * 0.08, cy + s * 0.28);
      doc.line(cx - s * 0.08, cy + s * 0.28, cx + s * 0.38, cy - s * 0.3);
      break;
  }
};

/** Traduit le texte d'une case (« AM AR », « SR », « 1 »…) en pictogrammes */
const pictosFor = (text: string): Picto[] | null => {
  const parts = text.trim().split(/\s+/);
  const out: Picto[] = [];
  for (const p of parts) {
    if (p === "AM") out.push("early");
    else if (p === MEAL_ABBREVIATIONS.WITH_MEAL) out.push("meal");
    else if (p === MEAL_ABBREVIATIONS.WITHOUT_MEAL) out.push("noMeal");
    else if (p === "1") out.push("check");
    else return null;
  }
  return out.length ? out : null;
};

const isChildRow = (raw: unknown) => {
  if (!Array.isArray(raw)) return false;
  const first = typeof raw[0] === "string" ? raw[0] : (raw[0] as { content?: string })?.content ?? "";
  return !(
    first === "TOTAL" ||
    first.startsWith("Sous-total") ||
    first.startsWith("Accueil") ||
    first.startsWith("Sans Repas") ||
    first.startsWith("Classe:") ||
    first === ""
  );
};

const PICTO_KEY = "__pictos";

/** didParseCell : repère les cases à pictogrammes et masque leur sigle */
export const markPictogramCell = (data: CellHookData) => {
  if (data.section !== "body" || data.column.index < 3 || !isChildRow(data.row.raw)) return;
  const text = data.cell.text.join(" ").trim();
  // Club Ado : jour non réservé affiché « - » comme sur les autres exports
  if (text === "0") {
    data.cell.text = ["-"];
    return;
  }
  const pictos = pictosFor(text);
  if (!pictos) return;
  (data.cell as unknown as Record<string, unknown>)[PICTO_KEY] = pictos;
  data.cell.text = [""];
};

/** didDrawCell : dessine les pictogrammes centrés dans la case */
export const drawPictogramCell = (data: CellHookData) => {
  const pictos = (data.cell as unknown as Record<string, unknown>)[PICTO_KEY] as Picto[] | undefined;
  if (!pictos) return;
  const { x, y, width, height } = data.cell;
  const s = Math.min(height - 1, 3.6);
  const gap = s * 0.25;
  const total = pictos.length * s + (pictos.length - 1) * gap;
  let cx = x + (width - total) / 2 + s / 2;
  const cy = y + height / 2;
  for (const p of pictos) {
    drawPicto(data.doc as jsPDF, p, cx, cy, s);
    cx += s + gap;
  }
};

/** Légende avec les pictogrammes */
export const drawPictogramLegend = (doc: jsPDF, startY: number, teenMode: boolean) => {
  const items: [Picto, string][] = teenMode
    ? [["check", "Journée réservée"]]
    : [["meal", "Avec repas"], ["noMeal", "Sans repas"], ["early", "Accueil avant 8h30"]];
  doc.setFontSize(8);
  doc.setTextColor(0);
  doc.text("Légende :", 14, startY);
  let x = 32;
  for (const [p, label] of items) {
    drawPicto(doc, p, x, startY - 1.1, 3.6);
    doc.setTextColor(0);
    doc.text(label, x + 3.2, startY);
    x += 6 + doc.getTextWidth(label) + 6;
  }
};
