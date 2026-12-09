/** Exports Excel et PDF des réservations du Festival (avant suppression notamment). */
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import type { Reservation } from "./api";
import { contactName, formatShowDateShort, KIND_LABEL } from "./format";

export interface ExportShow {
  id: string;
  title: string;
  starts_at: string;
  venue: string;
  capacity: number;
}

const slug = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

export const exportFileBase = (shows: ExportShow[]) => {
  const today = format(new Date(), "yyyy-MM-dd");
  if (shows.length === 1) return `festival-${slug(shows[0].title) || "spectacle"}-${today}`;
  return `festival-${shows.length}-spectacles-${today}`;
};

/** Une ligne par spectateur, triée par nom puis prénom (feuille d'émargement) */
const spectatorRows = (reservations: Reservation[]) =>
  reservations
    .flatMap((r) => r.festival_spectators.map((sp) => ({ sp, r })))
    .sort(
      (a, b) =>
        a.sp.last_name.localeCompare(b.sp.last_name, "fr", { sensitivity: "base" }) ||
        a.sp.first_name.localeCompare(b.sp.first_name, "fr", { sensitivity: "base" }),
    );

const counts = (r: Reservation) => {
  const adults = r.festival_spectators.filter((s) => s.kind === "adult").length;
  const children = r.festival_spectators.filter((s) => s.kind === "child").length;
  return { adults, children, total: adults + children };
};

export const exportReservationsExcel = (shows: ExportShow[], reservations: Reservation[]) => {
  const byId = new Map(shows.map((s) => [s.id, s]));
  const sorted = [...reservations].sort((a, b) => {
    const sa = byId.get(a.show_id);
    const sb = byId.get(b.show_id);
    return (sa?.starts_at ?? "").localeCompare(sb?.starts_at ?? "") || a.created_at.localeCompare(b.created_at);
  });

  const showsSheet = shows.map((s) => {
    const rs = reservations.filter((r) => r.show_id === s.id);
    const c = rs.reduce(
      (acc, r) => {
        const x = counts(r);
        return { adults: acc.adults + x.adults, children: acc.children + x.children };
      },
      { adults: 0, children: 0 },
    );
    return {
      Spectacle: s.title,
      Date: formatShowDateShort(s.starts_at),
      Lieu: s.venue,
      Capacité: s.capacity,
      Réservations: rs.length,
      Adultes: c.adults,
      Enfants: c.children,
      Spectateurs: c.adults + c.children,
    };
  });

  const reservationsSheet = sorted.map((r) => {
    const s = byId.get(r.show_id);
    const c = counts(r);
    return {
      Spectacle: s?.title ?? "",
      Date: s ? formatShowDateShort(s.starts_at) : "",
      Nom: r.contact_last_name,
      Prénom: r.contact_first_name,
      Pseudo: r.contact_nickname ?? "",
      Email: r.contact_email,
      Commune: r.contact_city,
      Adultes: c.adults,
      Enfants: c.children,
      Total: c.total,
    };
  });

  const showOrder = [...shows].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const spectatorsSheet = showOrder.flatMap((s) =>
    spectatorRows(reservations.filter((r) => r.show_id === s.id)).map(({ sp, r }) => ({
      Spectacle: s.title,
      Date: formatShowDateShort(s.starts_at),
      Nom: sp.last_name,
      Prénom: sp.first_name,
      Type: KIND_LABEL[sp.kind],
      "Réservé par": contactName(r, "first-last"),
      Commune: r.contact_city,
      Émargement: "",
    })),
  );

  const wb = XLSX.utils.book_new();
  const add = (rows: Record<string, unknown>[], name: string, widths: number[]) => {
    const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Information: "Aucune donnée" }]);
    ws["!cols"] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  };
  add(spectatorsSheet, "Émargement", [32, 18, 18, 16, 9, 24, 18, 22]);
  add(showsSheet, "Spectacles", [36, 18, 24, 10, 13, 9, 9, 12]);
  add(reservationsSheet, "Réservations", [32, 18, 18, 16, 14, 30, 18, 9, 9, 7]);
  XLSX.writeFile(wb, `${exportFileBase(shows)}.xlsx`);
};

export const exportReservationsPdf = (shows: ExportShow[], reservations: Reservation[]) => {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const sortedShows = [...shows].sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  sortedShows.forEach((show, index) => {
    if (index > 0) doc.addPage();
    const rs = reservations.filter((r) => r.show_id === show.id);
    const totals = rs.reduce(
      (acc, r) => {
        const c = counts(r);
        return { adults: acc.adults + c.adults, children: acc.children + c.children };
      },
      { adults: 0, children: 0 },
    );

    doc.setFontSize(15);
    doc.text(show.title, 14, 15);
    doc.setFontSize(10);
    doc.setTextColor(90);
    // Portrait : informations sur deux lignes
    doc.text(`${formatShowDateShort(show.starts_at)} — ${show.venue}`, 14, 21);
    doc.text(
      `${totals.adults + totals.children} spectateur(s) / ${show.capacity} places ` +
        `(${totals.adults} adulte(s), ${totals.children} enfant(s)) — ${rs.length} réservation(s)`,
      14,
      26,
    );
    doc.setTextColor(0);

    const rows = spectatorRows(rs);
    autoTable(doc, {
      startY: 31,
      head: [["Nom", "Prénom", "Type", "Réservé par", "Commune", "Émargement"]],
      body: rows.length
        ? rows.map(({ sp, r }) => [sp.last_name, sp.first_name, KIND_LABEL[sp.kind], contactName(r), r.contact_city, ""])
        : [[{ content: "Aucune réservation", colSpan: 6, styles: { halign: "center", textColor: 120 } }]],
      styles: { fontSize: 9, cellPadding: 1.8, valign: "middle", minCellHeight: 9, lineColor: [200, 200, 200], lineWidth: 0.1 },
      headStyles: { fillColor: [34, 110, 180], textColor: 255, fontStyle: "bold" }, // bleu de marque #226EB4,
      columnStyles: {
        0: { cellWidth: 32, fontStyle: "bold" },
        1: { cellWidth: 28 },
        2: { cellWidth: 16 },
        3: { cellWidth: 38 },
        4: { cellWidth: 28 },
        5: { cellWidth: 40 },
      },
      theme: "grid",
      margin: { left: 14, right: 14, bottom: 16 },
    });
  });

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(130);
    doc.text(`Festival — export du ${format(new Date(), "dd/MM/yyyy HH:mm")} — page ${i}/${pages}`, 14, 290);
  }
  doc.save(`${exportFileBase(shows)}.pdf`);
};
