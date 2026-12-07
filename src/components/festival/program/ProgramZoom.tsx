import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReaderPage } from "./ProgramReader";

const LEVELS = [1, 1.5, 2, 3, 4];

const TOOL_BTN =
  "inline-flex h-10 w-10 items-center justify-center rounded-lg text-white transition-colors duration-160 ease-soft hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-35 [&_svg]:h-5 [&_svg]:w-5";

const ToolButton = ({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={TOOL_BTN}>
    {children}
  </button>
);

/**
 * Loupe plein écran : une page à la fois, agrandie jusqu'à 400 %.
 * Glisser (souris) ou faire défiler (doigt) pour se déplacer ; double-clic pour zoomer.
 */
export const ProgramZoom = ({
  pages,
  index,
  onIndexChange,
  open,
  onOpenChange,
}: {
  pages: ReaderPage[];
  index: number;
  onIndexChange: (index: number) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const page = pages[index];
  const scroller = useRef<HTMLDivElement | null>(null);
  // Le portail de la fenêtre se monte après le premier rendu : on mesure dès que la zone existe
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const scrollRef = useCallback((el: HTMLDivElement | null) => {
    scroller.current = el;
    setScrollEl(el);
  }, []);
  const [level, setLevel] = useState(0);
  const [box, setBox] = useState({ width: 0, height: 0 });
  // Point à garder sous les yeux après un changement de zoom (proportions 0–1 du contenu)
  const anchor = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const pan = useRef<{ id: number; x: number; y: number; left: number; top: number; moved: boolean } | null>(null);

  useEffect(() => setLevel(0), [index, open]);

  useEffect(() => {
    const el = scrollEl;
    if (!el) return;
    const update = () => setBox({ width: el.clientWidth, height: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [scrollEl]);

  const zoom = LEVELS[level];
  const ratio = page?.width && page?.height ? page.width / page.height : 1 / Math.SQRT2;
  const fitH = Math.max(1, Math.min(box.height - 32, (box.width - 32) / ratio));
  const imgH = Math.round(fitH * zoom);
  const imgW = Math.round(imgH * ratio);

  useLayoutEffect(() => {
    const el = scroller.current;
    const a = anchor.current;
    if (!el || !a) return;
    anchor.current = null;
    el.scrollLeft = a.x * el.scrollWidth - a.cx;
    el.scrollTop = a.y * el.scrollHeight - a.cy;
  }, [level]);

  const changeLevel = (next: number, at?: { clientX: number; clientY: number }) => {
    const el = scroller.current;
    const clamped = Math.max(0, Math.min(LEVELS.length - 1, next));
    if (!el || clamped === level) return;
    const rect = el.getBoundingClientRect();
    const cx = at ? at.clientX - rect.left : el.clientWidth / 2;
    const cy = at ? at.clientY - rect.top : el.clientHeight / 2;
    anchor.current = {
      x: (el.scrollLeft + cx) / el.scrollWidth,
      y: (el.scrollTop + cy) / el.scrollHeight,
      cx,
      cy,
    };
    setLevel(clamped);
  };

  // Glisser avec la souris pour se déplacer dans la page agrandie (le doigt fait défiler nativement)
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !scroller.current) return;
    pan.current = { id: e.pointerId, x: e.clientX, y: e.clientY, left: scroller.current.scrollLeft, top: scroller.current.scrollTop, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pan.current;
    const el = scroller.current;
    if (!p || p.id !== e.pointerId || !el) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) > 4) {
      p.moved = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Pointeur déjà relâché : le déplacement continue sans capture
      }
    }
    if (p.moved) {
      el.scrollLeft = p.left - dx;
      el.scrollTop = p.top - dy;
    }
  };
  const endPan = () => {
    pan.current = null;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" && level === 0) {
      e.preventDefault();
      onIndexChange(Math.min(pages.length - 1, index + 1));
    } else if (e.key === "ArrowLeft" && level === 0) {
      e.preventDefault();
      onIndexChange(Math.max(0, index - 1));
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      changeLevel(level + 1);
    } else if (e.key === "-") {
      e.preventDefault();
      changeLevel(level - 1);
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/90 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:duration-200 data-[state=closed]:duration-150" />
        <DialogPrimitive.Content
          onKeyDown={onKeyDown}
          className="fixed inset-0 z-50 flex flex-col pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:duration-200 data-[state=closed]:duration-150"
        >
          <DialogPrimitive.Title className="sr-only">Page {index + 1} du programme, agrandie</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Utilisez les boutons plus et moins pour zoomer, les flèches pour changer de page, Échap pour fermer.
          </DialogPrimitive.Description>

          <div className="flex h-14 shrink-0 items-center gap-1 px-2 text-white sm:px-4">
            <span className="min-w-0 flex-1 truncate pl-2 text-sm font-semibold tabular-nums" aria-live="polite">
              Page {index + 1} / {pages.length}
            </span>
            <ToolButton label="Réduire" onClick={() => changeLevel(level - 1)} disabled={level === 0}>
              <Minus />
            </ToolButton>
            <span className="w-12 text-center text-sm font-semibold tabular-nums">{Math.round(zoom * 100)} %</span>
            <ToolButton label="Agrandir" onClick={() => changeLevel(level + 1)} disabled={level === LEVELS.length - 1}>
              <Plus />
            </ToolButton>
            <span className="mx-1 h-6 w-px bg-white/25" aria-hidden="true" />
            <DialogPrimitive.Close aria-label="Fermer" title="Fermer" className={TOOL_BTN}>
              <X />
            </DialogPrimitive.Close>
          </div>

          <div
            ref={scrollRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endPan}
            onPointerCancel={endPan}
            onDoubleClick={(e) => changeLevel(level === 0 ? 2 : 0, e)}
            className={cn(
              "relative min-h-0 flex-1 overflow-auto overscroll-contain",
              level > 0 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in",
            )}
          >
            {/* Centré tant que la page tient dans l'écran, défilable au-delà */}
            <div className="flex min-h-full min-w-full items-center justify-center p-4" style={{ width: Math.max(box.width, imgW + 32), height: Math.max(box.height, imgH + 32) }}>
              {page && (
                <img
                  src={page.url}
                  alt={`Page ${index + 1} du programme`}
                  draggable={false}
                  className="max-w-none select-none rounded-[3px] bg-white shadow-lg"
                  style={{ width: imgW, height: imgH }}
                />
              )}
            </div>
          </div>

          <div className="flex h-16 shrink-0 items-center justify-center gap-3 text-white">
            <ToolButton label="Page précédente" onClick={() => onIndexChange(index - 1)} disabled={index === 0}>
              <ChevronLeft />
            </ToolButton>
            <span className="text-[13px] text-white/75">Double-clic ou boutons + / − pour zoomer</span>
            <ToolButton label="Page suivante" onClick={() => onIndexChange(index + 1)} disabled={index >= pages.length - 1}>
              <ChevronRight />
            </ToolButton>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
