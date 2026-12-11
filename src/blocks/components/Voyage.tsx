"use client";

import { useEffect, useRef, useState } from "react";
import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { sideAttr } from "../ui.js";
import { coverRadius } from "./SideToggle.js";

type Phase = "sail" | "settle" | "flip" | "done";

/** The sea is drawn in these units and stretched to the screen. */
export const SEA = { width: 1440, height: 900 };

/** Three swell lines, back to front: how far down, how big their waves, how strong. The front one carries the emblem. */
const LINES = [
  { base: 0.5, amp: 0.45, opacity: 0.3 },
  { base: 0.56, amp: 0.7, opacity: 0.55 },
  { base: 0.63, amp: 1, opacity: 1 },
];
const FRONT = LINES.length - 1;

/** Seconds to cross the screen; when it settles and flips by itself; how long each part of the ending takes (ms). */
const CROSSING_S = 14;
const AUTO_MS = 8000;
const SETTLE_MS = 900;
const FLIP_MS = 260;
const OPEN_MS = 700;
/** How much bigger the emblem is once it has settled. */
const SETTLED_SCALE = 2;
const KEY = "t-voyage-seen";

/** The height of a swell line at x (sea units) and time t (s); `calm` scales the waves down as the emblem settles. */
export function swell(x: number, t: number, line = FRONT, calm = 1) {
  const { base, amp } = LINES[line] ?? LINES[FRONT]!;
  const a = SEA.height * 0.028 * amp * calm;
  const long = (2 * Math.PI) / (SEA.width * 0.42);
  const short = (2 * Math.PI) / (SEA.width * 0.21);
  return SEA.height * base + a * Math.sin(long * x - 1.1 * t + line) + a * 0.45 * Math.sin(short * x + 0.7 * t + line * 2);
}

/** A swell line as an SVG path. */
export function swellPath(t: number, line: number, calm = 1) {
  const step = 24;
  let d = "";
  for (let x = -step; x <= SEA.width + step; x += step) d += `${d ? "L" : "M"}${x} ${swell(x, t, line, calm).toFixed(1)}`;
  return d;
}

const lerp = (from: number, to: number, p: number) => from + (to - from) * p;
const easeIn = (p: number) => p * p * p;
const easeOut = (p: number) => 1 - (1 - p) ** 3;
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);

/**
 * A full-screen intro over the page: the emblem rides the front swell across the screen until a click, tap, scroll
 * or key (or eight seconds) settles it in the middle, where it flips like a coin, and its back opens out as a hole
 * onto the page underneath. Without JavaScript the sea fades away on its own; with reduced motion it isn't shown.
 * In Site Editor it stands still in the page while editing (so it can be selected) and plays again in Preview;
 * Copy for Figma leaves it out.
 */
export default function Voyage({ data, site }: Props<"voyage">) {
  const sea = useRef<HTMLElement>(null);
  const boat = useRef<HTMLDivElement>(null);
  const coin = useRef<HTMLDivElement>(null);
  const settleNow = useRef<(() => void) | null>(null);
  /**
   * Site Editor's mode on the canvas ("edit", "preview", "capture"; none on the live site), counted each time it
   * changes, so going back to Preview plays the intro again.
   */
  const [mode, setMode] = useState<{ value: string | undefined; run: number }>({ value: undefined, run: 0 });
  /** Where the intro is, in which run. */
  const [state, setState] = useState<{ phase: Phase; run: number } | null>(null);
  const phase = state?.run === mode.run ? state.phase : null;

  useEffect(() => {
    const root = document.documentElement;
    const read = () => setMode((previous) => (previous.value === root.dataset.seMode ? previous : { value: root.dataset.seMode, run: previous.run + 1 }));
    read();
    const watch = new MutationObserver(read);
    watch.observe(root, { attributes: true, attributeFilter: ["data-se-mode"] });
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const area = sea.current;
    const ship = boat.current;
    const face = coin.current;
    const current = document.documentElement.dataset.seMode;
    if (!area || !ship || !face || current === "edit" || current === "capture") return;
    const run = mode.run;
    const setPhase = (next: Phase) => setState({ phase: next, run });
    const live = current === undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || (live && data.oncePerVisit && sessionStorage.getItem(KEY))) {
      setPhase("done");
      return;
    }
    setPhase("sail");
    const paths = Array.from(area.querySelectorAll<SVGPathElement>(".t-voyage-swell"));
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";

    const start = performance.now();
    let stage: Phase = "sail";
    let stageAt = start;
    let last = start;
    let x = SEA.width * 0.3;
    let at = { x, y: swell(x, 0), deg: 0 };
    let from = at;
    let hole: { cx: number; cy: number; r: number; cover: number } | null = null;
    let frame = 0;

    const place = (px: number, py: number, deg: number, scale: number, anchor: number) => {
      ship.style.left = `${(px / SEA.width) * 100}%`;
      ship.style.top = `${(py / SEA.height) * 100}%`;
      ship.style.transform = `translate(-50%, -${anchor}%) rotate(${deg}deg) scale(${scale})`;
    };
    const settle = () => {
      if (stage !== "sail") return;
      stage = "settle";
      stageAt = performance.now();
      from = at;
      setPhase("settle");
    };
    settleNow.current = settle;
    const finish = () => {
      stage = "done";
      cleanup();
      if (live && data.oncePerVisit) sessionStorage.setItem(KEY, "1");
      setPhase("done");
    };

    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const box = area.getBoundingClientRect();
      const calm = stage === "sail" ? 1 : lerp(1, 0.25, easeOut(Math.min(1, (now - stageAt) / SETTLE_MS)));
      paths.forEach((path, line) => path.setAttribute("d", swellPath(t, line, calm)));

      if (stage === "sail") {
        x += (SEA.width / CROSSING_S) * dt;
        if (x > SEA.width + 120) x = -120;
        const y = swell(x, t);
        // The slope on screen, where the sea is stretched to the window.
        const slope = ((swell(x + 4, t) - swell(x - 4, t)) / 8) * (box.height / SEA.height) / (box.width / SEA.width);
        at = { x, y, deg: (Math.atan(slope) * 180) / Math.PI };
        place(at.x, at.y, at.deg, 1, 78);
      } else if (stage === "settle") {
        const p = easeInOut(Math.min(1, (now - stageAt) / SETTLE_MS));
        place(lerp(from.x, SEA.width / 2, p), lerp(from.y, SEA.height / 2, p), lerp(from.deg, 0, p), lerp(1, SETTLED_SCALE, p), lerp(78, 50, p));
        if (p >= 1) {
          stage = "flip";
          stageAt = now;
          setPhase("flip");
        }
      } else if (stage === "flip") {
        const elapsed = now - stageAt;
        if (elapsed < FLIP_MS) {
          // The first half of a coin's flip, to edge-on.
          face.style.transform = `rotateY(${90 * easeIn(elapsed / FLIP_MS)}deg)`;
        } else {
          if (!hole) {
            const disc = ship.getBoundingClientRect();
            const cx = disc.left + disc.width / 2 - box.left;
            const cy = disc.top + disc.height / 2 - box.top;
            hole = { cx, cy, r: disc.width / 2, cover: coverRadius(cx, cy, box.width, box.height) };
            ship.style.opacity = "0";
          }
          // The second half: the coin's back is a window onto the page, turning to face us, then opening out.
          const opening = elapsed - FLIP_MS;
          let rx: number;
          let ry: number;
          if (opening < FLIP_MS) {
            rx = hole.r * easeOut(opening / FLIP_MS);
            ry = hole.r;
          } else {
            const q = easeInOut(Math.min(1, (opening - FLIP_MS) / OPEN_MS));
            rx = ry = lerp(hole.r, hole.cover, q);
            if (q >= 1) {
              finish();
              return;
            }
          }
          const mask = `radial-gradient(ellipse ${Math.max(0.1, rx)}px ${ry}px at ${hole.cx}px ${hole.cy}px, transparent 99%, #000 100%)`;
          area.style.maskImage = mask;
          area.style.setProperty("-webkit-mask-image", mask);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const auto = window.setTimeout(settle, AUTO_MS);
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      settle();
    };
    const onTouch = (event: TouchEvent) => {
      event.preventDefault();
      settle();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Tab" && event.key !== "Shift") settle();
    };
    area.addEventListener("pointerdown", settle);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchmove", onTouch, { passive: false });
    window.addEventListener("keydown", onKey);

    function cleanup() {
      cancelAnimationFrame(frame);
      window.clearTimeout(auto);
      area!.removeEventListener("pointerdown", settle);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("keydown", onKey);
      root.style.overflow = overflow;
      settleNow.current = null;
    }
    return () => {
      cleanup();
      area.style.maskImage = "";
      area.style.removeProperty("-webkit-mask-image");
      ship.style.cssText = "";
      face.style.transform = "";
    };
  }, [mode.run, data.oncePerVisit]);

  if (phase === "done") return null;
  const startX = SEA.width * 0.3;
  const emblem = site.emblem?.src ? site.emblem : null;
  return (
    <section ref={sea} className="t-voyage" data-phase={phase ?? undefined} aria-label="Intro" {...sideAttr(data.side, data.colors)}>
      <svg className="t-voyage-sea" viewBox={`0 0 ${SEA.width} ${SEA.height}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {LINES.map((line, i) => (
          <path key={i} className="t-voyage-swell" d={swellPath(0, i)} style={{ opacity: line.opacity }} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div ref={boat} className="t-voyage-boat" style={{ left: `${(startX / SEA.width) * 100}%`, top: `${(swell(startX, 0) / SEA.height) * 100}%` }}>
        <div ref={coin} className="t-voyage-coin">
          {emblem ? (
            // eslint-disable-next-line @next/next/no-img-element -- the site's emblem, at any size
            <img className="t-voyage-emblem" src={emblem.src} alt="" draggable={false} {...field("site:emblem")} />
          ) : (
            <span className="t-voyage-dot" />
          )}
        </div>
      </div>
      {data.prompt && (
        <button type="button" className="t-voyage-prompt" onClick={() => settleNow.current?.()} {...field("prompt")}>
          {data.prompt}
        </button>
      )}
    </section>
  );
}
