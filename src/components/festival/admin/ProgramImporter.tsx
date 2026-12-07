import { useEffect, useRef, useState, type DragEvent } from "react";
import { AlertCircle, CheckCircle2, CircleDashed, FileText, Loader2, Play, Square, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { optimizeImage, PROGRAM_PAGE_OPTIONS, validateImageFile } from "@/lib/festival/image";
import { isPdfFile, openPdf, type OpenedPdf } from "@/lib/festival/pdf";
import { addProgramPage } from "@/lib/festival/program";
import { errorMessage, formatBytes, plural } from "@/lib/festival/format";
import { COMPACT_BTN } from "./ui";

export const PROGRAM_ACCEPT = ".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf";

type Source = { kind: "image"; file: File } | { kind: "pdf"; pdf: OpenedPdf; page: number; fileName: string };

interface Item {
  key: string;
  label: string;
  source: Source;
  status: "waiting" | "working" | "done" | "error";
  percent: number;
  size?: number;
  error?: string;
}

/** Ordre naturel des noms de fichiers : page2 avant page10 */
const byName = (a: File, b: File) => a.name.localeCompare(b.name, "fr", { numeric: true, sensitivity: "base" });

/**
 * Import des pages du programme papier : plusieurs images (photos, scans) ou un
 * PDF entier. Chaque page est optimisée dans le navigateur (WebP, 2 000 px,
 * 1 Mo maximum) puis envoyée et ajoutée à la fin du programme, dans l'ordre.
 * En cas d'échec, l'import s'arrête sur la page concernée pour ne pas mélanger
 * l'ordre : on peut réessayer ou abandonner la suite.
 */
export const ProgramImporter = ({
  pageCount,
  onPageAdded,
  onBusyChange,
}: {
  pageCount: number;
  onPageAdded: () => void;
  onBusyChange?: (busy: boolean) => void;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [running, setRunning] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const stopRequested = useRef(false);
  const pdfs = useRef<OpenedPdf[]>([]);

  const busy = running || preparing;
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange]);

  // Ne pas quitter la page pendant un import
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const closePdfs = () => {
    for (const p of pdfs.current) p.close();
    pdfs.current = [];
  };
  useEffect(() => closePdfs, []);

  const patch = (key: string, change: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...it, ...change } : it)));

  const run = async (queue: Item[], from: number) => {
    setRunning(true);
    stopRequested.current = false;
    const done = new Set(queue.filter((q) => q.status === "done").map((q) => q.key));
    let i = from;
    try {
      for (; i < queue.length; i++) {
        if (stopRequested.current) break;
        const it = queue[i];
        if (done.has(it.key)) continue;
        patch(it.key, { status: "working", percent: 0, error: undefined });
        try {
          const image =
            it.source.kind === "image"
              ? await optimizeImage(it.source.file, PROGRAM_PAGE_OPTIONS)
              : await it.source.pdf.renderPage(it.source.page);
          const label = it.source.kind === "image" ? it.source.file.name : `${it.source.fileName}-p${it.source.page}`;
          await addProgramPage(image, label, (percent) => patch(it.key, { percent }));
          done.add(it.key);
          patch(it.key, { status: "done", percent: 100, size: image.size });
          onPageAdded();
        } catch (e) {
          patch(it.key, { status: "error", error: errorMessage(e, "Cette page n'a pas pu être ajoutée.") });
          toast.error("Import interrompu", {
            description: `${it.label} : ${errorMessage(e)} Les pages suivantes n'ont pas été ajoutées.`,
          });
          return;
        }
      }
      if (stopRequested.current && i < queue.length) {
        toast.message("Import arrêté", {
          description: `${plural(done.size, "page ajoutée", "pages ajoutées")}. Les pages restantes n'ont pas été importées.`,
        });
      } else {
        toast.success(`${plural(done.size, "page ajoutée", "pages ajoutées")} au programme`);
      }
      setItems([]);
      closePdfs();
    } finally {
      setRunning(false);
    }
  };

  const start = async (fileList: FileList | File[] | null | undefined) => {
    const files = Array.from(fileList ?? []);
    if (!files.length || busy) return;
    const rejected: string[] = [];
    const accepted = files
      .filter((f) => {
        const ok = isPdfFile(f) || !validateImageFile(f);
        if (!ok) rejected.push(f.name);
        return ok;
      })
      .sort(byName);
    if (rejected.length) {
      toast.error(`${plural(rejected.length, "fichier ignoré", "fichiers ignorés")}`, {
        description: `${rejected.join(", ")} : seuls les JPEG, PNG, WebP (40 Mo maximum) et PDF sont acceptés.`,
      });
    }
    if (!accepted.length) return;

    setPreparing(true);
    const queue: Item[] = [];
    try {
      for (const file of accepted) {
        if (isPdfFile(file)) {
          const pdf = await openPdf(file, PROGRAM_PAGE_OPTIONS);
          pdfs.current.push(pdf);
          for (let p = 1; p <= pdf.pageCount; p++) {
            queue.push({
              key: `${file.name}-${file.lastModified}-${p}-${Math.random()}`,
              label: `${file.name} — page ${p}`,
              source: { kind: "pdf", pdf, page: p, fileName: file.name },
              status: "waiting",
              percent: 0,
            });
          }
        } else {
          queue.push({
            key: `${file.name}-${file.lastModified}-${Math.random()}`,
            label: file.name,
            source: { kind: "image", file },
            status: "waiting",
            percent: 0,
          });
        }
      }
    } catch (e) {
      toast.error("Ce PDF ne peut pas être importé", { description: errorMessage(e) });
      closePdfs();
      setPreparing(false);
      return;
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
    setPreparing(false);
    setItems(queue);
    void run(queue, 0);
  };

  const failedIndex = items.findIndex((it) => it.status === "error");
  const doneCount = items.filter((it) => it.status === "done").length;
  const current = items.find((it) => it.status === "working");
  const overall = items.length ? Math.round(((doneCount + (current ? current.percent / 100 : 0)) / items.length) * 100) : 0;

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    void start(e.dataTransfer.files);
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={PROGRAM_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void start(e.target.files)}
      />

      {items.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!busy) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          className={cn(
            "rounded-md border border-dashed transition-colors duration-160 ease-soft",
            dragOver ? "border-primary bg-primary-subtle/60" : "border-border-strong bg-surface/40",
          )}
        >
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="flex w-full flex-col items-center justify-center gap-1.5 rounded-md px-3 py-5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
          >
            {preparing ? (
              <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
            ) : (
              <UploadCloud className="h-5 w-5 text-primary" aria-hidden="true" />
            )}
            <span className="text-[13px] font-semibold text-foreground">
              {preparing
                ? "Lecture du PDF…"
                : pageCount
                  ? "Ajouter des pages à la fin du programme"
                  : "Glissez ici les pages du programme, ou cliquez pour les choisir"}
            </span>
            <span className="max-w-xl text-[12px] text-muted-foreground">
              Un PDF (toutes ses pages sont importées) ou plusieurs images JPEG, PNG ou WebP, ajoutées dans l'ordre de leur
              nom de fichier. Chaque page est convertie en WebP (2 000 px, 1 Mo maximum) avant l'envoi.
            </span>
          </button>
        </div>
      ) : (
        <div className="rounded-md border border-border/80 bg-card p-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-foreground" aria-live="polite">
                {running
                  ? `Import en cours : ${doneCount} / ${items.length} page${items.length > 1 ? "s" : ""}`
                  : failedIndex >= 0
                    ? `Import interrompu à la page ${failedIndex + 1} sur ${items.length}`
                    : `${doneCount} / ${items.length} pages importées`}
              </p>
              <Progress value={overall} className="mt-1.5 h-1.5" aria-label="Progression de l'import" />
            </div>
            {running ? (
              <Button
                type="button"
                variant="outline"
                className={COMPACT_BTN}
                onClick={() => {
                  stopRequested.current = true;
                }}
              >
                <Square aria-hidden="true" /> Arrêter après cette page
              </Button>
            ) : (
              failedIndex >= 0 && (
                <>
                  <Button type="button" className={COMPACT_BTN} onClick={() => void run(items, failedIndex)}>
                    <Play aria-hidden="true" /> Réessayer
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className={COMPACT_BTN}
                    onClick={() => {
                      setItems([]);
                      closePdfs();
                    }}
                  >
                    <X aria-hidden="true" /> Abandonner la suite
                  </Button>
                </>
              )
            )}
          </div>

          <ol className="mt-2 max-h-56 space-y-0.5 overflow-y-auto overscroll-contain pr-1 text-[12px]">
            {items.map((it, i) => (
              <li key={it.key} className={cn("flex items-center gap-2 rounded px-1.5 py-1", it.status === "working" && "bg-primary-subtle/60")}>
                <span className="w-6 shrink-0 text-right tabular-nums text-muted-foreground">{i + 1}</span>
                {it.status === "done" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" aria-label="Ajoutée" />
                ) : it.status === "working" ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" aria-label="En cours" />
                ) : it.status === "error" ? (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-destructive" aria-label="Échec" />
                ) : (
                  <CircleDashed className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="En attente" />
                )}
                {it.source.kind === "pdf" && <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />}
                <span className="min-w-0 flex-1 truncate" title={it.label}>{it.label}</span>
                {it.status === "working" && <span className="tabular-nums text-muted-foreground">{it.percent} %</span>}
                {it.status === "done" && it.size != null && <span className="tabular-nums text-muted-foreground">{formatBytes(it.size)}</span>}
                {it.status === "error" && <span className="max-w-[50%] truncate text-destructive" title={it.error}>{it.error}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
};
