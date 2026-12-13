/**
 * The interactive chart's transitions into the page a callout's link opens (ChartPointer turns the globe to the link's
 * place, then starts one). Each plays in two parts, about a second in all with the turn: on the landing, then over
 * the next page as it arrives. The second part is a view transition where the browser has them (the landing's last
 * frame and the next page as two layers, moved here), with the chart's lines on a layer of their own over both
 * (`.t-journey`, kept out of the pages' cross-fade). Without view transitions, the lines finish over the next page.
 * Then the section the link goes to gets a crosshair as it arrives, and the keyboard's focus.
 *
 * - iris: the place's ring grows into an opening onto the next page, ticks running round its edge.
 * - dive: the chart zooms into the place until the screen is its dot, and the next page comes up out of it.
 * - sweep: the place's meridian splits in two and its halves sweep apart to the edges, wiping the landing away, the
 *   next page between them, their longitudes ticking at the top.
 * - route: a dashed course runs from the place off the screen's edge on the link's side, and the view pans after it
 *   onto the next page.
 * - tape (the TV look's): the landing jolts and splits into the tape's red and cyan as tracking lines roll in, then
 *   rolls down off the screen as the next page comes in from the top, the band of tracking lines riding its edge.
 * - load (the web page look's): a browser's blue loading bar runs most of the way along the top as the landing goes
 *   blank, then the next page loads in from the top in a few bands and the bar finishes across it.
 */

import { bowAt } from "./tv.js";

export type JourneyKind = "iris" | "dive" | "sweep" | "route" | "tape" | "load";

export interface Journey {
  kind: JourneyKind;
  /** The link's place on the globe, on screen, where the journey starts. */
  from: { x: number; y: number };
  /** The side of the screen the link is on (the first side's links on the left). */
  side: "left" | "right";
  /** The landing's section. */
  section: HTMLElement;
  /** Opens the next page; resolves once it's on screen, at the section the link goes to. */
  change: () => Promise<void>;
  /** The section of the next page the link goes to, by id, or "". */
  target: string;
}

/** How long each part takes, in milliseconds: on the landing, then over the next page. */
export const TIMINGS: Record<JourneyKind, { out: number; in: number }> = {
  iris: { out: 250, in: 550 },
  dive: { out: 400, in: 450 },
  sweep: { out: 150, in: 650 },
  route: { out: 400, in: 500 },
  tape: { out: 280, in: 600 },
  load: { out: 300, in: 550 },
};

/** A browser's loading bar: the blue of an unvisited link. */
export const LOAD_BLUE = "#0000ee";

/**
 * How far along the top of the screen the loading bar has got, as a share of its width: on the landing (`part` "out")
 * most of the way, quickly at first; over the next page ("in") the rest, in its first 70%.
 */
export function loadingBar(part: "out" | "in", t: number): number {
  const share = part === "out" ? 0.7 * (1 - (1 - t) ** 3) : 0.7 + 0.3 * Math.min(1, t / 0.7);
  return Math.round(share * 1000) / 1000;
}

/** A videotape's tracking lines: mostly white, with its red and cyan. */
export const TAPE_COLOURS = ["#ffffff", "#ffffff", "#ff2d55", "#21d4fd"] as const;

/**
 * The `index`th of a band of tracking lines round `centre` (`spread` either side) at frame `frame`: where it is and
 * how wide (it starts ragged, part way in from the left), how thick, and how strong; each frame a little different.
 */
export function trackingLine(index: number, centre: number, spread: number, width: number, frame: number) {
  const across = bowAt(index + 1, frame);
  const ragged = (bowAt(index + 11, frame) + 1) / 2;
  const left = ragged * width * 0.35;
  return {
    x: Math.round(left),
    y: Math.round(centre + across * spread),
    width: Math.round(width - left * (index % 3 === 0 ? 0.2 : 1)),
    height: index % 4 === 0 ? 3 : 1,
    opacity: Math.round((0.3 + 0.55 * Math.abs(across)) * 100) / 100,
  };
}

/** The longest the next page is waited for before the journey finishes anyway. */
const PATIENCE = 3000;

/** Eased in and out (as cubic-bezier(0.65, 0, 0.35, 1), which moves the pages alongside), out, and in. */
export const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t ** 3;

/** The radius from a point that reaches the farthest corner of a screen `width` × `height`. */
export const coverRadius = (x: number, y: number, width: number, height: number) => Math.hypot(Math.max(x, width - x), Math.max(y, height - y));

/** The longitude of a meridian at `x` across the screen, as the sweep reads it: "180°W" at the left, "0°", "180°E". */
export function longitudeAt(x: number, width: number): string {
  const lon = Math.round((x / width) * 360 - 180);
  return lon === 0 ? "0°" : `${Math.abs(lon)}°${lon < 0 ? "W" : "E"}`;
}

/** A point `t` (0 to 1) along the route's course: from the place, arcing up a little, off the edge on its side and lower. */
export function routePoint(from: { x: number; y: number }, side: "left" | "right", width: number, height: number, t: number) {
  const end = { x: side === "left" ? -40 : width + 40, y: from.y + height * 0.18 };
  const bend = { x: (from.x + end.x) / 2, y: from.y - height * 0.12 };
  const u = 1 - t;
  return { x: u * u * from.x + 2 * u * t * bend.x + t * t * end.x, y: u * u * from.y + 2 * u * t * bend.y + t * t * end.y };
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/** Runs `draw` every frame for `ms`, with the time gone as 0 to 1, ending on 1. */
function tween(ms: number, draw: (t: number) => void): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      draw(t);
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

const SVG = "http://www.w3.org/2000/svg";

function shape<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>, parent: Element): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  parent.append(element);
  return element;
}

const set = (element: Element, attributes: Record<string, string | number>) => {
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
};

/** Moves the landing's last frame (`old`) or the next page (`new`) while the view transition runs. */
const page = (which: "old" | "new", keyframes: Keyframe[], options: KeyframeAnimationOptions) =>
  document.documentElement.animate(keyframes, { fill: "both", ...options, pseudoElement: `::view-transition-${which}(root)` });

interface Screen {
  width: number;
  height: number;
  paper: string;
}

interface Parts {
  /** On the landing. */
  out: () => Promise<void>;
  /** The pages, once the next is drawn (a view transition only). */
  pages?: (ms: number) => void;
  /** The lines over the next page as it arrives. */
  in: () => Promise<void>;
  /** Puts the landing back, in case the next page didn't open. */
  undo?: () => void;
}

/** Ticks round a circle of radius `r`, turned `turn` degrees: 48, every fourth longer. */
function ringTicks(x: number, y: number, r: number, turn: number): string {
  let d = "";
  for (let i = 0; i < 48; i++) {
    const angle = ((i * 7.5 + turn) * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const out = r + (i % 4 === 0 ? 12 : 6);
    d += `M${(x + r * cos).toFixed(1)} ${(y + r * sin).toFixed(1)}L${(x + out * cos).toFixed(1)} ${(y + out * sin).toFixed(1)}`;
  }
  return d;
}

const KINDS: Record<JourneyKind, (layer: SVGSVGElement, journey: Journey, screen: Screen) => Parts> = {
  iris(layer, { from: { x, y } }, { width, height }) {
    const { out: outMs, in: inMs } = TIMINGS.iris;
    const opened = 48;
    const full = coverRadius(x, y, width, height);
    const ring = shape("circle", { cx: x, cy: y, r: 9 }, layer);
    const ticks = shape("path", { d: "", opacity: 0 }, layer);
    return {
      out: () =>
        tween(outMs, (t) => {
          const r = 9 + (opened - 9) * easeOut(t);
          set(ring, { r });
          set(ticks, { d: ringTicks(x, y, r, 0), opacity: t });
        }),
      pages: (ms) => {
        page("new", [{ clipPath: `circle(${opened}px at ${x}px ${y}px)` }, { clipPath: `circle(${full}px at ${x}px ${y}px)` }], { duration: ms, easing: EASE });
        page(
          "old",
          [
            { transform: "scale(1)", transformOrigin: `${x}px ${y}px`, opacity: 1 },
            { transform: "scale(1.06)", transformOrigin: `${x}px ${y}px`, opacity: 0.7 },
          ],
          { duration: ms, easing: EASE },
        );
      },
      in: () =>
        tween(inMs, (t) => {
          const r = opened + (full - opened) * ease(t);
          set(ring, { r });
          set(ticks, { d: ringTicks(x, y, r, 60 * ease(t)) });
          layer.style.opacity = String(1 - Math.max(0, (t - 0.7) / 0.3));
        }),
    };
  },

  dive(layer, { from: { x, y }, section }, { width, height, paper }) {
    const { out: outMs, in: inMs } = TIMINGS.dive;
    const full = coverRadius(x, y, width, height);
    const dot = shape("circle", { cx: x, cy: y, r: 3, fill: paper }, layer);
    const moved: Animation[] = [];
    return {
      out: () => {
        // The chart and its marks zoom in round the place, each from where the place is in its own box; the words go.
        for (const part of section.querySelectorAll<HTMLElement>(".t-callouts-plate, .t-chart-frame, .t-chart-mark")) {
          const box = part.getBoundingClientRect();
          const origin = `${x - box.left}px ${y - box.top}px`;
          moved.push(
            part.animate(
              [
                { transform: "scale(1)", transformOrigin: origin },
                { transform: "scale(3.2)", transformOrigin: origin },
              ],
              { duration: outMs, easing: "cubic-bezier(0.5, 0, 0.75, 0)", fill: "forwards" },
            ),
          );
        }
        for (const part of section.querySelectorAll<HTMLElement>(".t-callouts-map, .t-callouts-corner, .t-chart-pause")) {
          moved.push(part.animate([{ opacity: 1 }, { opacity: 0 }], { duration: outMs / 2, fill: "forwards" }));
        }
        // The dot opens until the screen is the page's colour.
        return tween(outMs, (t) => set(dot, { r: 3 + (full - 3) * easeIn(t) }));
      },
      pages: (ms) => {
        page("old", [{ opacity: 0 }, { opacity: 0 }], { duration: ms });
        page(
          "new",
          [
            { opacity: 0, transform: "scale(0.94)", transformOrigin: `${x}px ${y}px` },
            { opacity: 1, transform: "scale(1)", transformOrigin: `${x}px ${y}px` },
          ],
          {
            duration: ms,
            easing: "cubic-bezier(0.33, 1, 0.68, 1)",
          },
        );
      },
      in: () => tween(inMs, (t) => (layer.style.opacity = String(1 - easeOut(t)))),
      undo: () => moved.forEach((animation) => animation.cancel()),
    };
  },

  sweep(layer, { from: { x, y } }, { width, height }) {
    const { out: outMs, in: inMs } = TIMINGS.sweep;
    const lines = [shape("path", { d: "" }, layer), shape("path", { d: "" }, layer)];
    const labels = [shape("text", { y: 22, "text-anchor": "end" }, layer), shape("text", { y: 22 }, layer)];
    const place = (left: number, right: number, reach: number) => {
      [left, right].forEach((at, index) => {
        set(lines[index]!, { d: `M${at.toFixed(1)} ${(y - reach).toFixed(1)}V${(y + reach).toFixed(1)}` });
        set(labels[index]!, { x: (at + (index ? 8 : -8)).toFixed(1) });
        labels[index]!.textContent = longitudeAt(at, width);
      });
    };
    const reach = Math.max(y, height - y);
    return {
      // The place's meridian, drawn up and down from it.
      out: () => tween(outMs, (t) => place(x, x, reach * easeOut(t))),
      pages: (ms) => page("new", [{ clipPath: `inset(0 ${width - x}px 0 ${x}px)` }, { clipPath: "inset(0 0px 0 0px)" }], { duration: ms, easing: EASE }),
      in: () =>
        tween(inMs, (t) => {
          const e = ease(t);
          place(x * (1 - e), x + (width - x) * e, reach);
          layer.style.opacity = String(1 - Math.max(0, (t - 0.8) / 0.2));
        }),
    };
  },

  route(layer, { from, side }, { width, height, paper }) {
    const { out: outMs, in: inMs } = TIMINGS.route;
    // Following the course off the left edge, the view pans left, so the pages move right; and the other way.
    const pan = side === "left" ? 1 : -1;
    const course = shape("path", { class: "t-journey-route", d: "" }, layer);
    const vessel = shape("circle", { cx: from.x, cy: from.y, r: 4, fill: paper }, layer);
    const drawTo = (t: number) => {
      let d = `M${from.x.toFixed(1)} ${from.y.toFixed(1)}`;
      for (let i = 1; i <= 40; i++) {
        const point = routePoint(from, side, width, height, (t * i) / 40);
        d += `L${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
      }
      set(course, { d });
      const head = routePoint(from, side, width, height, t);
      set(vessel, { cx: head.x.toFixed(1), cy: head.y.toFixed(1) });
    };
    return {
      out: () => tween(outMs, (t) => drawTo(ease(t))),
      pages: (ms) => {
        page("old", [{ transform: "translateX(0)" }, { transform: `translateX(${pan * width}px)` }], { duration: ms, easing: EASE });
        page("new", [{ transform: `translateX(${-pan * width}px)` }, { transform: "translateX(0)" }], { duration: ms, easing: EASE });
      },
      // The course pans away with the landing.
      in: () => tween(inMs, (t) => (layer.style.transform = `translateX(${pan * width * ease(t)}px)`)),
    };
  },

  tape: tapeJourney,
  load: loadJourney,
};

/** The tape's journey (KINDS.tape): a band of tracking lines, drawn each frame round `centre`. */
function trackingBand(layer: SVGSVGElement, width: number) {
  const band = shape("g", { class: "t-journey-tape" }, layer);
  const lines = Array.from({ length: 16 }, (_, index) => {
    const line = shape("rect", { x: 0, y: 0, width, height: 1 }, band);
    line.style.fill = TAPE_COLOURS[index % TAPE_COLOURS.length]!;
    line.style.stroke = "none";
    return line;
  });
  return (centre: number, spread: number, frame: number) =>
    lines.forEach((line, index) => {
      const at = trackingLine(index, centre, spread, width, frame);
      set(line, { x: at.x, y: at.y, width: at.width, height: at.height, opacity: at.opacity });
    });
}

function tapeJourney(layer: SVGSVGElement, { section }: Journey, { width, height }: Screen): Parts {
  const { out: outMs, in: inMs } = TIMINGS.tape;
  const draw = trackingBand(layer, width);
  const moved: Animation[] = [];
  const frames = (t: number, ms: number) => Math.floor((t * ms) / 40);
  return {
    // Tracking lines come up the bottom of the screen as the landing jolts and splits into red and cyan.
    out: () => {
      moved.push(
        section.animate(
          [
            { transform: "none", filter: "none" },
            { transform: "translateX(-6px) skewX(-1.5deg)", filter: "drop-shadow(4px 0 0 rgb(255 45 85 / 0.75)) drop-shadow(-4px 0 0 rgb(33 212 253 / 0.75))" },
          ],
          { duration: outMs, easing: "steps(5)", fill: "forwards" },
        ),
      );
      return tween(outMs, (t) => draw(height * (1 - 0.12 * easeOut(t)), 6 + 30 * t, frames(t, outMs)));
    },
    // The landing rolls down off the screen and the next page comes in from the top, behind the tracking lines.
    pages: (ms) => {
      page("old", [{ transform: "translateY(0)" }, { transform: `translateY(${height}px)` }], { duration: ms, easing: EASE });
      page("new", [{ clipPath: `inset(0 0 ${height}px 0)` }, { clipPath: "inset(0 0 0px 0)" }], { duration: ms, easing: EASE });
    },
    in: () =>
      tween(inMs, (t) => {
        draw(height * ease(t), 36 - 20 * t, frames(t, inMs));
        layer.style.opacity = String(1 - Math.max(0, (t - 0.8) / 0.2));
      }),
    undo: () => moved.forEach((animation) => animation.cancel()),
  };
}

/** The web page's journey (KINDS.load). */
function loadJourney(layer: SVGSVGElement, { section }: Journey, { width, height }: Screen): Parts {
  const { out: outMs, in: inMs } = TIMINGS.load;
  const bar = shape("rect", { x: 0, y: 0, width: 0, height: 3 }, layer);
  bar.style.fill = LOAD_BLUE;
  bar.style.stroke = "none";
  const moved: Animation[] = [];
  return {
    // The bar runs most of the way along the top as the landing goes blank, as a browser clears the page it's leaving.
    out: () => {
      moved.push(section.animate([{ opacity: 1 }, { opacity: 0 }], { duration: outMs, easing: "steps(3, end)", fill: "forwards" }));
      return tween(outMs, (t) => set(bar, { width: Math.round(width * loadingBar("out", t)) }));
    },
    // The next page loads in from the top, a band at a time, over the blank one.
    pages: (ms) => {
      page("new", [{ clipPath: `inset(0 0 ${height}px 0)` }, { clipPath: "inset(0 0 0px 0)" }], { duration: ms, easing: "steps(5, end)" });
    },
    // The bar finishes across the top, and goes.
    in: () =>
      tween(inMs, (t) => {
        set(bar, { width: Math.round(width * loadingBar("in", t)) });
        layer.style.opacity = String(1 - Math.max(0, (t - 0.8) / 0.2));
      }),
    undo: () => moved.forEach((animation) => animation.cancel()),
  };
}

/** Plays a journey into the next page. Resolves when it's over (or the next page couldn't be opened in time). */
export async function travel(journey: Journey): Promise<void> {
  const root = document.documentElement;
  const [width, height] = [root.clientWidth, root.clientHeight];
  const styles = getComputedStyle(journey.section);
  const layer = document.createElementNS(SVG, "svg");
  set(layer, { class: "t-journey", "aria-hidden": "true", viewBox: `0 0 ${width} ${height}` });
  layer.style.setProperty("--journey-ink", styles.getPropertyValue("--chart-ink").trim() || styles.color);
  layer.style.setProperty("--journey-font", styles.getPropertyValue("--font-ui").trim() || "system-ui, sans-serif");
  document.body.append(layer);
  root.dataset.journey = journey.kind;
  const parts = KINDS[journey.kind](layer, journey, { width, height, paper: styles.getPropertyValue("--bg").trim() || "#fff" });
  const opened = () => Promise.race([journey.change(), wait(PATIENCE)]);
  try {
    await parts.out();
    if (typeof document.startViewTransition === "function") {
      const transition = document.startViewTransition(opened);
      await transition.ready.then(
        () => parts.pages?.(TIMINGS[journey.kind].in),
        () => undefined,
      );
      await parts.in();
      await transition.finished.catch(() => undefined);
    } else {
      await opened();
      await parts.in();
    }
  } finally {
    layer.remove();
    parts.undo?.();
    delete root.dataset.journey;
  }
  arrive(journey.target);
}

/**
 * The section a journey went to, marked as it arrives: a crosshair beside its heading (over it when there's no room)
 * and a line drawn under it, in the heading's colour, gone in under two seconds. The keyboard's focus moves to it,
 * as a link to a section does (see scrollToSection).
 */
export function arrive(id: string) {
  const target = id ? document.getElementById(id) : null;
  if (!target) return;
  if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
  let box = target.getBoundingClientRect();
  if (box.width < 2 || box.height < 2) box = (target.closest("section") ?? target).getBoundingClientRect();
  const room = box.left > 44;
  const [left, top] = [box.left + window.scrollX - 40, box.top + window.scrollY - 28];
  const [width, height] = [box.width + 80, box.height + 56];
  const mark = document.createElementNS(SVG, "svg");
  set(mark, { class: "t-journey-mark", "aria-hidden": "true", width, height, viewBox: `0 0 ${width} ${height}` });
  Object.assign(mark.style, { left: `${left}px`, top: `${top}px`, color: getComputedStyle(target).color });
  // In the mark's own units: the heading's box starts at (40, 28).
  const [cx, cy] = room ? [22, 28 + box.height / 2] : [48, 12];
  const cross = shape("g", {}, mark);
  shape("circle", { cx, cy, r: 6 }, cross);
  shape("path", { d: `M${cx - 12} ${cy}H${cx + 12}M${cx} ${cy - 12}V${cy + 12}` }, cross);
  const rule = shape("path", { d: `M40 ${(28 + box.height + 8).toFixed(1)}h${Math.min(box.width, 360).toFixed(1)}`, pathLength: 1 }, mark);
  cross.style.transformOrigin = `${cx}px ${cy}px`;
  document.body.append(mark);
  cross.animate(
    [
      { opacity: 0, transform: "rotate(-90deg)" },
      { opacity: 1, transform: "rotate(0)" },
    ],
    { duration: 350, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", fill: "both" },
  );
  rule.animate(
    [
      { strokeDasharray: 1, strokeDashoffset: 1 },
      { strokeDasharray: 1, strokeDashoffset: 0 },
    ],
    { duration: 450, delay: 100, easing: "cubic-bezier(0.33, 1, 0.68, 1)", fill: "both" },
  );
  const fading = mark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 1200, fill: "forwards" });
  void fading.finished.then(
    () => mark.remove(),
    () => mark.remove(),
  );
}
