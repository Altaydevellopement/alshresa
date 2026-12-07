import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, Maximize, Minimize, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { SlideView, SpreadView, type ReaderPage, type ViewHandle } from "./ProgramReader";
import { spreadCount, spreadOfPage, spreadPages, typicalRatio, useElementSize, usePrefersReducedMotion } from "./readerUtils";
import { ProgramZoom } from "./ProgramZoom";

interface ProgramBookProps {
  pages: ReaderPage[];
  index: number;
  onIndexChange: (index: number) => void;
}

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/**
 * Programme papier à feuilleter : double page sur grand écran (la feuille tourne
 * autour de la reliure), page par page sur téléphone (glisser du doigt).
 * Flèches du clavier, vignettes de toutes les pages, loupe et plein écran.
 */
export const ProgramBook = ({ pages, index, onIndexChange }: ProgramBookProps) => {
  const n = pages.length;
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<ViewHandle>(null);
  const [stageRef, size] = useElementSize<HTMLDivElement>();
  const reduceMotion = usePrefersReducedMotion();
  const [zoomIndex, setZoomIndex] = useState<number | null>(null);
  const [overview, setOverview] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const canFullscreen = typeof document !== "undefined" && !!document.fullscreenEnabled;

  const ratio = typicalRatio(pages);
  const spreadH = Math.min(size.height, size.width / 2 / ratio);
  const singleH = Math.min(size.height, size.width / ratio);
  // Double page seulement si les pages sont en hauteur et restent presque aussi grandes
  const spreadMode = n > 1 && size.width >= 640 && ratio < 0.95 && spreadH >= singleH * 0.8;

  // Pages visibles et bornes de navigation
  let visible: number[];
  let atStart: boolean;
  let atEnd: boolean;
  if (spreadMode) {
    const s = spreadOfPage(index);
    const { left, right } = spreadPages(s, n);
    visible = [left, right].filter((i): i is number => i != null);
    atStart = s === 0;
    atEnd = s >= spreadCount(n) - 1;
  } else {
    visible = [index];
    atStart = index === 0;
    atEnd = index >= n - 1;
  }
  const label =
    visible.length === 2 ? `Pages ${visible[0] + 1}–${visible[1] + 1} sur ${n}` : `Page ${visible[0] + 1} sur ${n}`;

  const go = useCallback((dir: 1 | -1, animate = true) => view.current?.go(dir, animate), []);

  // Clavier : changement de page immédiat (sans animation)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return;
      if (zoomIndex != null || overview) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        go(1, false);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        go(-1, false);
      } else if (e.key === "Home") {
        e.preventDefault();
        onIndexChange(0);
      } else if (e.key === "End") {
        e.preventDefault();
        onIndexChange(n - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, n, onIndexChange, overview, zoomIndex]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };

  const viewProps = {
    pages,
    index,
    onIndexChange,
    onZoom: (i: number) => setZoomIndex(i),
    size,
    ratio,
    reduceMotion,
  };

  return (
    <div
      ref={root}
      role="region"
      aria-roledescription="livret"
      aria-label="Programme papier du Festival"
      className={cn("flex flex-col", fullscreen && "h-full w-full bg-surface p-3 sm:p-5")}
    >
      <div
        className={cn(
          "relative overflow-hidden rounded-2xl bg-surface",
          fullscreen ? "min-h-0 flex-1" : "h-[calc(100dvh-17rem)] min-h-[340px] sm:h-[calc(100dvh-15rem)] sm:min-h-[380px] md:h-[calc(100dvh-16rem)] md:min-h-[460px]",
        )}
      >
        <div ref={stageRef} className="absolute inset-3 sm:inset-5">
          {size.width > 0 &&
            (spreadMode ? <SpreadView ref={view} {...viewProps} /> : <SlideView ref={view} {...viewProps} />)}
        </div>
      </div>

      {/* Barre d'outils */}
      <div className="mt-3 flex items-center gap-2">
        <div className="flex flex-1 items-center justify-center gap-2 sm:justify-start">
          <Button variant="outline" size="icon" aria-label="Page précédente" onClick={() => go(-1)} disabled={atStart}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <p className="min-w-[9.5rem] text-center text-sm font-semibold tabular-nums text-foreground" aria-live="polite">
            {label}
          </p>
          <Button variant="outline" size="icon" aria-label="Page suivante" onClick={() => go(1)} disabled={atEnd}>
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="icon" aria-label="Toutes les pages" title="Toutes les pages" onClick={() => setOverview(true)}>
            <LayoutGrid aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Agrandir la page" title="Agrandir la page" onClick={() => setZoomIndex(visible[0])}>
            <ZoomIn aria-hidden="true" />
          </Button>
          {canFullscreen && (
            <Button
              variant="ghost"
              size="icon"
              className="hidden sm:inline-flex"
              aria-label={fullscreen ? "Quitter le plein écran" : "Plein écran"}
              title={fullscreen ? "Quitter le plein écran" : "Plein écran"}
              onClick={toggleFullscreen}
            >
              {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
            </Button>
          )}
        </div>
      </div>
      <p className="mt-1.5 hidden text-center text-[12px] text-muted-foreground sm:block">
        {spreadMode
          ? "Cliquez sur une page ou utilisez les flèches du clavier pour tourner les pages. Double-clic pour agrandir."
          : "Glissez vers la gauche ou la droite pour tourner les pages. Touchez le centre pour agrandir."}
      </p>
      <p className="mt-1.5 text-center text-[12px] text-muted-foreground sm:hidden">
        Glissez pour tourner les pages · touchez le centre pour agrandir
      </p>

      <ProgramZoom
        pages={pages}
        index={zoomIndex ?? 0}
        open={zoomIndex != null}
        onOpenChange={(o) => {
          if (!o && zoomIndex != null) onIndexChange(zoomIndex);
          if (!o) setZoomIndex(null);
        }}
        onIndexChange={(i) => setZoomIndex(Math.max(0, Math.min(n - 1, i)))}
      />

      <Dialog open={overview} onOpenChange={setOverview}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Toutes les pages</DialogTitle>
            <DialogDescription>Choisissez une page pour l'ouvrir.</DialogDescription>
          </DialogHeader>
          <ol className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
            {pages.map((p, i) => {
              const current = visible.includes(i);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onIndexChange(i);
                      setOverview(false);
                    }}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "group block w-full rounded-lg p-1.5 text-center transition-colors duration-160 ease-soft hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      current && "bg-primary-subtle",
                    )}
                  >
                    <span
                      className={cn(
                        "block overflow-hidden rounded-[3px] border bg-white shadow-xs",
                        current ? "border-primary ring-2 ring-primary/40" : "border-border/70",
                      )}
                      style={{ aspectRatio: p.width && p.height ? `${p.width} / ${p.height}` : `${ratio}` }}
                    >
                      <img src={p.url} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
                    </span>
                    <span className="mt-1 block text-[12px] font-semibold tabular-nums text-foreground-secondary">{i + 1}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </DialogContent>
      </Dialog>
    </div>
  );
};
