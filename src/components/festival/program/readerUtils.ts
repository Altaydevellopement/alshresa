import { useEffect, useRef, useState } from "react";
import type { ReaderPage } from "./ProgramReader";

// Outils de la liseuse du programme papier (mise en page, préférences, préchargement)

export const usePrefersReducedMotion = () => {
  const [reduce, setReduce] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduce(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);
  return reduce;
};

export const useElementSize = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
};

/** Proportions (largeur / hauteur) les plus courantes des pages ; A5/A4 par défaut. */
export const typicalRatio = (pages: ReaderPage[]) => {
  const ratios = pages
    .filter((p) => p.width && p.height)
    .map((p) => (p.width as number) / (p.height as number))
    .sort((a, b) => a - b);
  return ratios.length ? ratios[Math.floor(ratios.length / 2)] : 1 / Math.SQRT2;
};

/** Taille d'une page qui tient dans le cadre donné (proportions conservées) */
export const fit = (page: ReaderPage, box: { width: number; height: number }, fallback: number) => {
  const r = page.width && page.height ? page.width / page.height : fallback;
  const height = Math.max(1, Math.min(box.height, box.width / r));
  return { width: Math.round(height * r), height: Math.round(height) };
};

export const preload = (urls: (string | undefined)[]) => {
  for (const url of urls) {
    if (!url) continue;
    const img = new Image();
    img.decoding = "async";
    img.src = url;
  }
};

// Livret : la couverture est seule à droite, puis les pages vont par deux
// (2-3, 4-5…) ; avec un nombre pair de pages, la dernière est seule à gauche.
export const spreadCount = (n: number) => Math.floor(n / 2) + 1;
export const spreadOfPage = (i: number) => (i <= 0 ? 0 : Math.floor((i + 1) / 2));
export const firstPageOfSpread = (s: number) => (s === 0 ? 0 : 2 * s - 1);
export const spreadPages = (s: number, n: number) => ({
  left: s === 0 ? null : 2 * s - 1,
  right: 2 * s < n ? 2 * s : null,
});
