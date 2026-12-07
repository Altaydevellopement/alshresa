import {
  forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState,
  type PointerEvent as ReactPointerEvent, type TransitionEvent,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { firstPageOfSpread, fit, preload, spreadCount, spreadOfPage, spreadPages } from "./readerUtils";

export interface ReaderPage {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
}

export interface ViewHandle {
  /** Page suivante (1) ou précédente (-1) ; sans animation pour le clavier */
  go: (dir: 1 | -1, animate?: boolean) => void;
}

interface ViewProps {
  pages: ReaderPage[];
  index: number;
  onIndexChange: (index: number) => void;
  onZoom: (index: number) => void;
  size: { width: number; height: number };
  ratio: number;
  reduceMotion: boolean;
}

/** Tour de page (feuille qui pivote sur la reliure) */
const TURN_MS = 450;
/** Glissement d'une page à l'autre (mode page par page) */
const SLIDE_MS = 300;
const GAP = 16;

/** Image d'une page, sur fond blanc, avec l'ombre de la reliure côté pli */
const PageFace = ({ page, number, fold, eager }: { page: ReaderPage; number: number; fold?: "left" | "right"; eager?: boolean }) => (
  <div className="absolute inset-0 overflow-hidden bg-white">
    <img
      src={page.url}
      alt={`Page ${number}`}
      draggable={false}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className="h-full w-full select-none object-contain"
    />
    {fold && (
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-y-0 w-[7%] from-black/[0.14] to-transparent",
          fold === "left" ? "left-0 bg-gradient-to-r" : "right-0 bg-gradient-to-l",
        )}
      />
    )}
  </div>
);

// ---------------------------------------------------------------------------
// Ordinateur : double page, la feuille tourne autour de la reliure
// ---------------------------------------------------------------------------
interface Flip {
  id: number;
  dir: 1 | -1;
  from: number;
  to: number;
  /** La transition a démarré */
  started: boolean;
  /** Vrai : la feuille va vers « to » ; faux après démarrage : elle revient vers « from » */
  turned: boolean;
}

export const SpreadView = forwardRef<ViewHandle, ViewProps>(
  ({ pages, index, onIndexChange, onZoom, size, ratio, reduceMotion }, ref) => {
    const n = pages.length;
    const count = spreadCount(n);
    const spread = Math.min(spreadOfPage(index), count - 1);
    const [flip, setFlip] = useState<Flip | null>(null);
    const flipRef = useRef(flip);
    flipRef.current = flip;
    const spreadRef = useRef(spread);
    spreadRef.current = spread;

    const pageH = Math.max(1, Math.floor(Math.min(size.height, size.width / 2 / ratio)));
    const pageW = Math.max(1, Math.floor(pageH * ratio));

    const commit = useCallback(
      (s: number) => {
        setFlip(null);
        onIndexChange(firstPageOfSpread(s));
      },
      [onIndexChange],
    );

    const start = useCallback(
      (from: number, dir: 1 | -1) => {
        const to = from + dir;
        if (to < 0 || to >= count) {
          setFlip(null);
          if (from !== spreadRef.current) onIndexChange(firstPageOfSpread(from));
          return;
        }
        if (from !== spreadRef.current) onIndexChange(firstPageOfSpread(from));
        setFlip({ id: performance.now(), dir, from, to, started: false, turned: false });
      },
      [count, onIndexChange],
    );

    const finish = useCallback(
      (f: Flip) => {
        if (f.turned) commit(f.to);
        else setFlip(null);
      },
      [commit],
    );

    const go = useCallback<ViewHandle["go"]>(
      (dir, animate = true) => {
        const f = flipRef.current;
        if (!animate || reduceMotion) {
          const base = f ? (f.turned ? f.to : f.from) : spreadRef.current;
          const target = Math.min(count - 1, Math.max(0, base + dir));
          setFlip(null);
          onIndexChange(firstPageOfSpread(target));
          return;
        }
        if (!f) return start(spreadRef.current, dir);
        if (dir === f.dir) {
          // Déjà en route : on termine aussitôt et on enchaîne la page suivante
          if (f.turned) start(f.to, dir);
          else setFlip({ ...f, started: true, turned: true });
        } else if (f.turned) {
          // Changement d'avis en cours de route : la feuille revient en arrière
          setFlip({ ...f, started: true, turned: false });
        } else {
          start(f.from, dir);
        }
      },
      [count, onIndexChange, reduceMotion, start],
    );
    useImperativeHandle(ref, () => ({ go }), [go]);

    // Démarre la rotation à l'image suivante (la feuille est d'abord posée à plat)
    useEffect(() => {
      if (!flip || flip.started) return;
      let r2 = 0;
      const r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() =>
          setFlip((f) => (f && f.id === flip.id ? { ...f, started: true, turned: true } : f)),
        );
      });
      return () => {
        cancelAnimationFrame(r1);
        cancelAnimationFrame(r2);
      };
    }, [flip]);

    // Filet de sécurité si la fin de transition n'est pas signalée (onglet masqué…)
    useEffect(() => {
      if (!flip?.started) return;
      const t = window.setTimeout(() => finish(flip), TURN_MS + 250);
      return () => window.clearTimeout(t);
    }, [flip, finish]);

    // Page changée depuis l'extérieur (vignettes, clavier) : la feuille en cours disparaît
    useEffect(() => {
      const f = flipRef.current;
      if (f && f.from !== spread && f.to !== spread) setFlip(null);
    }, [spread]);

    useEffect(() => {
      const next = spreadPages(Math.min(count - 1, spread + 1), n);
      const prev = spreadPages(Math.max(0, spread - 1), n);
      preload([next.left, next.right, prev.left, prev.right].map((i) => (i == null ? undefined : pages[i]?.url)));
    }, [spread, count, n, pages]);

    const onLeafEnd = (e: TransitionEvent<HTMLDivElement>) => {
      if (e.target !== e.currentTarget || e.propertyName !== "transform") return;
      const f = flipRef.current;
      if (f?.started) finish(f);
    };

    // Couverture seule (à droite) ou dernière page seule (à gauche) : le livre se recentre
    const shiftOf = (s: number) => {
      const p = spreadPages(s, n);
      return p.left == null ? -pageW / 2 : p.right == null ? pageW / 2 : 0;
    };
    const shown = flip ? (flip.turned ? flip.to : flip.from) : spread;

    let underLeft: number | null;
    let underRight: number | null;
    let leaf: { side: "left" | "right"; front: number | null; back: number | null } | null = null;
    if (!flip) {
      ({ left: underLeft, right: underRight } = spreadPages(spread, n));
    } else {
      const a = spreadPages(flip.from, n);
      const b = spreadPages(flip.to, n);
      if (flip.dir === 1) {
        underLeft = a.left;
        underRight = b.right;
        leaf = { side: "right", front: a.right, back: b.left };
      } else {
        underLeft = b.left;
        underRight = a.right;
        leaf = { side: "left", front: a.left, back: b.right };
      }
    }

    const angle = flip?.turned ? (flip.dir === 1 ? -180 : 180) : 0;
    const canPrev = spread > 0 || !!flip;
    const canNext = spread < count - 1 || !!flip;

    const half = (side: "left" | "right", pageIndex: number | null) => {
      const clickable = side === "left" ? canPrev : canNext;
      return (
        <div
          className={cn("group absolute top-0 h-full", side === "left" ? "left-0" : "right-0")}
          style={{ width: pageW }}
        >
          {pageIndex != null && (
            <>
              <PageFace page={pages[pageIndex]} number={pageIndex + 1} fold={side === "left" ? "right" : "left"} eager />
              {clickable && (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  onClick={() => go(side === "left" ? -1 : 1)}
                  onDoubleClick={() => onZoom(pageIndex)}
                  className="absolute inset-0 cursor-pointer focus:outline-none"
                >
                  {/* Indice discret au survol (souris uniquement) */}
                  <span
                    className={cn(
                      "absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 text-foreground opacity-0 shadow-md transition-opacity duration-180 ease-soft group-hover:opacity-100",
                      side === "left" ? "left-3" : "right-3",
                    )}
                  >
                    {side === "left" ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                  </span>
                </button>
              )}
            </>
          )}
        </div>
      );
    };

    return (
      <div className="flex h-full w-full items-center justify-center">
        <div
          // Recentrage animé seulement pendant un tour de page (le clavier change de page sans animation)
          className={cn("relative", flip && "transition-transform duration-450 ease-move")}
          style={{
            width: pageW * 2,
            height: pageH,
            transform: `translate3d(${shiftOf(shown)}px, 0, 0)`,
            perspective: `${Math.max(1800, pageW * 4)}px`,
          }}
        >
          {/* Ombre portée du livre, seulement sous les pages présentes */}
          <div
            key={reduceMotion ? `fade-${spread}` : "book"}
            data-motion-essential={reduceMotion ? "" : undefined}
            className={cn("absolute inset-0", reduceMotion && "animate-page-in")}
          >
            {underLeft != null && <div className="absolute left-0 top-0 h-full rounded-l-[3px] shadow-lg" style={{ width: pageW }} />}
            {underRight != null && <div className="absolute right-0 top-0 h-full rounded-r-[3px] shadow-lg" style={{ width: pageW }} />}
            {half("left", underLeft)}
            {half("right", underRight)}
          </div>

          {leaf && flip && (
            <div
              key={flip.id}
              onTransitionEnd={onLeafEnd}
              className={cn(
                "pointer-events-none absolute top-0 h-full",
                leaf.side === "right" ? "right-0" : "left-0",
                flip.started && "transition-transform duration-450 ease-move",
              )}
              style={{
                width: pageW,
                transformStyle: "preserve-3d",
                transformOrigin: leaf.side === "right" ? "left center" : "right center",
                transform: `rotateY(${angle}deg)`,
              }}
            >
              <div className="absolute inset-0 shadow-lg [backface-visibility:hidden]">
                {leaf.front != null && (
                  <PageFace page={pages[leaf.front]} number={leaf.front + 1} fold={leaf.side === "right" ? "left" : "right"} eager />
                )}
                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-black transition-opacity duration-450 ease-move"
                  style={{ opacity: flip.turned ? 0.22 : 0 }}
                />
              </div>
              <div className="absolute inset-0 shadow-lg [backface-visibility:hidden] [transform:rotateY(180deg)]">
                {leaf.back != null && (
                  <PageFace page={pages[leaf.back]} number={leaf.back + 1} fold={leaf.side === "right" ? "right" : "left"} eager />
                )}
                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-black transition-opacity duration-450 ease-move"
                  style={{ opacity: flip.turned ? 0 : 0.22 }}
                />
              </div>
            </div>
          )}

          {/* Pli central */}
          {underLeft != null && underRight != null && (
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-black/10" />
          )}
        </div>
      </div>
    );
  },
);
SpreadView.displayName = "SpreadView";

// ---------------------------------------------------------------------------
// Téléphone (ou pages à l'italienne) : une page à la fois, glissement au doigt
// ---------------------------------------------------------------------------
const rubberBand = (d: number, dim: number) => (1 - 1 / ((Math.abs(d) * 0.55) / dim + 1)) * dim * Math.sign(d);

export const SlideView = forwardRef<ViewHandle, ViewProps>(
  ({ pages, index, onIndexChange, onZoom, size, ratio, reduceMotion }, ref) => {
    const n = pages.length;
    const [offset, setOffset] = useState(0);
    const [anim, setAnim] = useState<{ dir: -1 | 0 | 1; ms: number } | null>(null);
    const animRef = useRef(anim);
    animRef.current = anim;
    const indexRef = useRef(index);
    indexRef.current = index;
    const drag = useRef<{
      id: number; x0: number; y0: number; axis: "x" | "y" | null; samples: { x: number; t: number }[];
    } | null>(null);
    const step = size.width + GAP;

    /** Termine aussitôt un glissement en cours (nouvelle action de l'utilisateur) */
    const settleNow = useCallback(() => {
      const a = animRef.current;
      if (a && a.dir !== 0) onIndexChange(indexRef.current + a.dir);
      setAnim(null);
      setOffset(0);
    }, [onIndexChange]);

    const slideTo = useCallback(
      (dir: -1 | 0 | 1, ms: number) => {
        const target = indexRef.current + dir;
        if (dir !== 0 && (target < 0 || target >= n)) dir = 0;
        if (reduceMotion) {
          setAnim(null);
          setOffset(0);
          if (dir !== 0) onIndexChange(indexRef.current + dir);
          return;
        }
        setAnim({ dir, ms });
        setOffset(-dir * step);
      },
      [n, onIndexChange, reduceMotion, step],
    );

    useImperativeHandle(
      ref,
      () => ({
        go: (dir, animate = true) => {
          const a = animRef.current;
          if (!animate || (a && a.dir !== 0)) {
            // Clavier, ou nouvel appui pendant un glissement : changement immédiat
            const base = a && a.dir !== 0 ? indexRef.current + a.dir : indexRef.current;
            setAnim(null);
            setOffset(0);
            onIndexChange(Math.min(n - 1, Math.max(0, base + dir)));
            return;
          }
          slideTo(dir, SLIDE_MS);
        },
      }),
      [n, onIndexChange, slideTo],
    );

    const onTrackEnd = (e: TransitionEvent<HTMLDivElement>) => {
      if (e.target !== e.currentTarget || e.propertyName !== "transform") return;
      settleNow();
    };

    useEffect(() => {
      if (!anim) return;
      const t = window.setTimeout(settleNow, anim.ms + 250);
      return () => window.clearTimeout(t);
    }, [anim, settleNow]);

    useEffect(() => {
      preload([pages[index + 1]?.url, pages[index + 2]?.url, pages[index - 1]?.url]);
    }, [index, pages]);

    const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (drag.current) return;
      if (animRef.current) settleNow();
      drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, axis: null, samples: [{ x: e.clientX, t: e.timeStamp }] };
    };

    const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x0;
      const dy = e.clientY - d.y0;
      if (!d.axis) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
          d.axis = "x";
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Pointeur déjà relâché : le glissement continue sans capture
          }
        } else if (Math.abs(dy) > 8) {
          d.axis = "y";
        }
      }
      if (d.axis !== "x") return;
      d.samples.push({ x: e.clientX, t: e.timeStamp });
      if (d.samples.length > 6) d.samples.shift();
      const atEdge = (dx > 0 && indexRef.current === 0) || (dx < 0 && indexRef.current === n - 1);
      setOffset(atEdge ? rubberBand(dx, size.width) : dx);
    };

    const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      drag.current = null;
      const dx = e.clientX - d.x0;
      if (d.axis === "x") {
        const first = d.samples[0];
        const last = d.samples[d.samples.length - 1];
        const vx = last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0; // px/ms
        let dir: -1 | 0 | 1 = 0;
        if ((dx < -size.width * 0.2 || vx < -0.45) && indexRef.current < n - 1) dir = 1;
        else if ((dx > size.width * 0.2 || vx > 0.45) && indexRef.current > 0) dir = -1;
        // La page finit son trajet à la vitesse du geste (sans dépasser 300 ms)
        const remaining = dir === 0 ? Math.abs(dx) : step - Math.abs(dx);
        const ms = Math.round(Math.min(SLIDE_MS, Math.max(160, remaining / Math.max(Math.abs(vx), 1))));
        slideTo(dir, dir === 0 ? 220 : ms);
        return;
      }
      if (d.axis === "y") return;
      // Appui simple : bords = tourner, centre = agrandir
      const rect = e.currentTarget.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      if (x < 0.3) slideTo(-1, SLIDE_MS);
      else if (x > 0.7) slideTo(1, SLIDE_MS);
      else onZoom(indexRef.current);
    };

    const onPointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      drag.current = null;
      if (d.axis === "x") slideTo(0, 220);
    };

    return (
      <div
        className="relative h-full w-full cursor-pointer select-none overflow-hidden [touch-action:pan-y_pinch-zoom]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <div
          key={reduceMotion ? `fade-${index}` : "track"}
          data-motion-essential={reduceMotion ? "" : undefined}
          onTransitionEnd={onTrackEnd}
          className={cn(
            "absolute inset-0",
            anim && "transition-transform ease-drawer",
            reduceMotion && "animate-page-in",
          )}
          style={{ transform: `translate3d(${offset}px, 0, 0)`, transitionDuration: anim ? `${anim.ms}ms` : undefined }}
        >
          {[-1, 0, 1].map((k) => {
            const i = index + k;
            const page = pages[i];
            if (!page) return null;
            const box = fit(page, size, ratio);
            return (
              <div
                key={page.id}
                className="absolute inset-0 flex items-center justify-center"
                style={{ transform: `translate3d(${k * step}px, 0, 0)` }}
                aria-hidden={k !== 0}
              >
                <div className="relative overflow-hidden rounded-[3px] bg-white shadow-lg" style={box}>
                  <PageFace page={page} number={i + 1} eager={k === 0} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  },
);
SlideView.displayName = "SlideView";
