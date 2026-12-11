"use client";

import { useEffect, useRef } from "react";

/** How long the header's emblem takes to glitch in (or out), in ms. */
export const GLITCH_MS = 480;
/** How far its place must come back out below the header before the header's emblem goes, so it doesn't flicker at the edge. */
export const SLACK = 16;

/**
 * Whether the header has the emblem: once its place in the page has gone up behind the header (its bottom past the
 * header's), until it comes back out below the header.
 */
export function inHeader(placeBottom: number, headerBottom: number, docked: boolean) {
  return docked ? placeBottom < headerBottom + SLACK : placeBottom <= headerBottom;
}

/** The red and cyan copies of a glitch (as the emblem's own ghosts), pulled `px` apart, after the emblem's own filter. */
const split = (base: string, px: number) => `${base === "none" ? "" : `${base} `}drop-shadow(${-px}px 0 #ff2a4f) drop-shadow(${px}px 0 #19e6ff)`;

/**
 * The header's emblem glitching in from the left: it jumps toward its place in steps (none in between), cut to strips,
 * skewed and split into red and cyan, and lands plain, with its own filter (`base`). Played backwards, it glitches out.
 */
export function glitchIn(base: string): Keyframe[] {
  const frames: [number, number, string, string, number, number][] = [
    // offset, x (% of its width), skew, clip (inset), split (px), opacity
    [0, -320, "-14deg", "0 0 0 0", 4, 0],
    [0.12, -240, "10deg", "12% 0 52% 0", 5, 1],
    [0.24, -170, "0deg", "48% 0 8% 0", 3, 1],
    [0.36, -110, "-8deg", "0 0 64% 0", 6, 0.6],
    [0.48, -60, "0deg", "30% 0 22% 0", 2, 1],
    [0.6, -24, "6deg", "0 0 0 0", 4, 1],
    [0.72, 8, "0deg", "56% 0 0 0", 2, 1],
    [0.84, -3, "0deg", "0 0 0 0", 1, 1],
  ];
  return [
    ...frames.map(([offset, x, skew, clip, px, opacity]) => ({
      offset,
      easing: "steps(1, end)",
      opacity,
      transform: `translateX(${x}%) skewX(${skew})`,
      clipPath: `inset(${clip})`,
      filter: split(base, px),
    })),
    { offset: 1, opacity: 1, transform: "none", clipPath: "inset(0 0 0 0)", filter: base },
  ];
}

/**
 * For a glitch emblem that becomes the header's emblem (its "Becomes the header's emblem" setting): while it shows in
 * the page, the header leaves its own emblem out (see blocks.css, from the first paint); once it's scrolled away up
 * behind the header, the header makes room for its emblem, which glitches in from the left; when it comes back out
 * below the header, the header's emblem glitches back out (turning back mid-way if need be) and the room closes. A page
 * opened scrolled down starts with it in the header. With reduced motion it shows and goes without the glitch; with
 * no emblem in the header (a phone) nothing changes; while editing and in Copy for Figma, it's as at the top.
 */
export default function EmblemDock() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const stage = marker.current?.closest(".t-glitch")?.querySelector<HTMLElement>(".t-glitch-stage");
    if (!stage) return;
    // Looked up each time: the header can be drawn again (another page, or edited).
    const header = () => document.querySelector<HTMLElement>(".t-site > .t-header");
    const logo = () => header()?.querySelector<HTMLImageElement>(".t-header-brand .t-brand-emblem") ?? null;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let docked = false;
    let frame = 0;
    let glitch: Animation | null = null;

    /** The header with room for its emblem, or closed up without it. */
    const room = (open: boolean) => {
      const top = header();
      if (top && top.hasAttribute("data-emblem") !== open) top.toggleAttribute("data-emblem", open);
    };

    const stop = () => {
      glitch?.cancel();
      glitch = null;
    };

    /** Once a glitch is over, the header as it should be now, with the emblem's own styles (not the glitch's last frame). */
    const settle = () => {
      room(docked);
      stop();
    };

    const show = (inside: boolean) => {
      const spot = logo();
      if (!spot || still.matches) {
        stop();
        room(inside);
        return;
      }
      if (inside) room(true);
      if (glitch && glitch.effect instanceof KeyframeEffect && glitch.effect.target === spot && glitch.playState === "running") {
        // Turning back mid-way.
        glitch.reverse();
      } else {
        stop();
        glitch = spot.animate(glitchIn(getComputedStyle(spot).filter), { duration: GLITCH_MS, fill: "both", direction: inside ? "normal" : "reverse" });
      }
      glitch.finished.then(settle, () => {});
    };

    const away = () => {
      const top = header();
      const spot = logo();
      const mode = document.documentElement.dataset.seMode;
      // As at the top: while editing, in a capture, with no header, or with no emblem in it (on a phone).
      if (mode === "edit" || mode === "capture" || !top || !spot || getComputedStyle(spot).display === "none") return null;
      return { top, spot };
    };

    const update = () => {
      frame = 0;
      const now = away();
      if (!now) {
        docked = false;
        stop();
        room(false);
        return;
      }
      const want = inHeader(stage.getBoundingClientRect().bottom, now.top.getBoundingClientRect().bottom, docked);
      if (want !== docked) {
        docked = want;
        show(want);
      } else if (!glitch) {
        // Kept so, should the header have been drawn again.
        room(docked);
      }
    };
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    // Where it starts: in the header already for a page opened scrolled down, without the glitch.
    const first = away();
    if (first) {
      docked = inHeader(stage.getBoundingClientRect().bottom, first.top.getBoundingClientRect().bottom, false);
      room(docked);
    }
    const modes = new MutationObserver(soon);
    modes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-se-mode"] });
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    return () => {
      cancelAnimationFrame(frame);
      stop();
      modes.disconnect();
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
      header()?.removeAttribute("data-emblem");
    };
  }, []);

  return <span ref={marker} hidden />;
}
