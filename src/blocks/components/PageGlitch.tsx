"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";
import { CANVAS_NAVIGATE, type CanvasNavigate } from "../../protocol.js";

/** How long the page glitches out before the change, and the other page glitches in after it. Match the CSS. */
export const OUT_MS = 160;
export const IN_MS = 600;
/** How long the two pages cross-fade. */
const FADE_MS = 480;

/** Ends the change's view transition once the other page is on screen. */
let arrived: (() => void) | null = null;

/** Where each side's page was last left, so switching back returns there rather than to its top. */
const positions = new Map<string, number>();

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/** Not with reduced motion. */
const canGlitch = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A link to one of this site's pages, rather than a file such as /cv.pdf. */
export const isPagePath = (path: string) => !/\.[^/]*$/.test(path);

/** The two pages cross-fade, drifting apart a little, like the emblem's ghosts. */
function fade(root: HTMLElement) {
  const options: KeyframeAnimationOptions = { duration: FADE_MS, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" };
  root.animate({ opacity: [1, 0], transform: ["translateX(0)", "translateX(-12px)"] }, { ...options, pseudoElement: "::view-transition-old(root)" });
  root.animate({ opacity: [0, 1], transform: ["translateX(12px)", "translateX(0)"] }, { ...options, pseudoElement: "::view-transition-new(root)" });
}

/**
 * Like the BRIDGE emblem's glitch: this page's type gets red and cyan ghosts and scan lines cross it (data-page-glitch
 * "out", see blocks.css), then the other page cross-fades in (a view transition, where there are any) with its own
 * ghosts settling ("in"). Without view transitions, the pages simply swap between the two.
 */
function glitch(change: () => Promise<void>) {
  if (!canGlitch()) {
    void change();
    return;
  }
  const root = document.documentElement;
  root.dataset.pageGlitch = "out";
  const update = async () => {
    await Promise.race([change(), wait(2500)]);
    root.dataset.pageGlitch = "in";
    window.setTimeout(() => {
      if (root.dataset.pageGlitch === "in") delete root.dataset.pageGlitch;
    }, IN_MS);
  };
  window.setTimeout(() => {
    if (typeof document.startViewTransition !== "function") {
      void update();
      return;
    }
    const transition = document.startViewTransition(update);
    transition.ready.then(() => fade(root)).catch(() => {});
  }, OUT_MS);
}

/**
 * Going to another of the site's pages by any link (the menus, the name, the switch, the footer, a page's own links)
 * glitches like the BRIDGE emblem (see glitch). The page opens at its top, or at the section a link points to;
 * switching between the two sides' pages (`sides`) opens the other where it was last left (its top the first time).
 * In the editor's Preview too, which opens the other page itself (CANVAS_NAVIGATE). With reduced motion the page
 * simply changes.
 */
export default function PageGlitch({ sides: hrefs }: { sides: readonly string[] }) {
  const router = useRouter();
  const pathname = usePathname();

  useLayoutEffect(() => {
    arrived?.();
    arrived = null;
  }, [pathname]);

  useEffect(() => {
    const sides = new Set(hrefs);
    const switching = (from: string, to: string) => sides.has(from) && sides.has(to);
    const editor = () => !!document.documentElement.dataset.seMode;
    // The pages this one links to, ready when a link is pressed so the glitch doesn't wait on them (the editor has
    // them already).
    if (!editor()) {
      const paths = new Set<string>();
      for (const anchor of document.querySelectorAll<HTMLAnchorElement>(".t-site a[href]")) {
        const url = new URL(anchor.href);
        if (url.origin === window.location.origin && url.pathname !== window.location.pathname && isPagePath(url.pathname)) paths.add(url.pathname);
      }
      for (const path of paths) router.prefetch(path);
    }
    // Before the link's own handler (the site's name and the footer's are Next links, which then leave it be).
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor || (anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href);
      const from = window.location.pathname;
      const to = url.pathname;
      if (url.origin !== window.location.origin || to === from || !isPagePath(to)) return;
      // The editor's canvas handles its own links (see onNavigate).
      if (editor()) return;
      event.preventDefault();
      const keep = switching(from, to);
      if (keep) positions.set(from, window.scrollY);
      const section = !!url.hash;
      glitch(
        () =>
          new Promise<void>((resolve) => {
            arrived = () => {
              if (!section) window.scrollTo(0, keep ? (positions.get(to) ?? 0) : 0);
              resolve();
            };
            // A link to a section scrolls there; otherwise the page opens at the top or where it was left (above).
            router.push(`${to}${url.search}${url.hash}`, { scroll: section });
          }),
      );
    };
    // In the editor's Preview, which opens the other page without loading it.
    const onNavigate = (event: Event) => {
      const detail = (event as CustomEvent<CanvasNavigate>).detail;
      const { from, to, go, shown } = detail;
      if (from === to) return;
      if (switching(from, to)) {
        positions.set(from, window.scrollY);
        detail.top = positions.get(to) ?? 0;
      }
      if (!canGlitch()) return;
      event.preventDefault();
      glitch(() => {
        go();
        return shown;
      });
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener(CANVAS_NAVIGATE, onNavigate);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener(CANVAS_NAVIGATE, onNavigate);
    };
  }, [hrefs, router]);

  return null;
}
