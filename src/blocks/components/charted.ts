/**
 * The name with callouts, scrolled through to the sections (Callouts `scroll` "sections"): the lines from the
 * sections' headings to their places on the globe (ChartPointer draws them on the page), and a Figma copy's own copy
 * of the chart behind each section (chartSections).
 */

import { CHART, goldPath, meridianShape, onGlobe, parallelsPath, tiltToSpot, TURNING } from "./Chart.js";
import { BESIDE_WIDTH, sectionOf, sectionsAfter } from "./pinned.js";

interface Point {
  x: number;
  y: number;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** A place's ring's radius, wider while its link is pointed at (as blocks.css draws it): a line stops at its edge. */
export const RING = 9;
export const RING_ACTIVE = 15;
/** How far a line's start is set off from a heading's words, in the picture's units. */
export const HEADING_GAP = 10;

/** A section's heading, by the id a link goes to: the heading itself, or the first in the section (or footer) it's in. */
const HEADINGS = "h1, h2, h3, h4, h5, h6";
export function headingOf(id: string) {
  const target = document.getElementById(id);
  return target?.matches(HEADINGS) ? target : (target?.closest("section, footer")?.querySelector<HTMLElement>(HEADINGS) ?? null);
}

/** The box round an element's words on screen (not its whole width, as a heading's own box would be). */
export function wordsBox(element: Element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
}

/**
 * Where the line from a heading to a place starts, in the picture's units: at the heading's words' box (its corners
 * `from` and `to`) where it's nearest the place, set off a little towards it.
 */
export function headingStart(from: Point, to: Point, place: Point): Point {
  const near = { x: Math.min(Math.max(place.x, from.x), to.x), y: Math.min(Math.max(place.y, from.y), to.y) };
  const away = Math.hypot(place.x - near.x, place.y - near.y) || 1;
  return { x: near.x + ((place.x - near.x) / away) * HEADING_GAP, y: near.y + ((place.y - near.y) / away) * HEADING_GAP };
}

/** A line from `start` towards `end`, stopping at the edge of a ring round it, `drawn` (0 to 1) of the way there; "" if none. */
export function leaderPath(start: Point | null, end: Point, ring: number, drawn = 1): string {
  if (!start) return "";
  const [dx, dy] = [end.x - start.x, end.y - start.y];
  const length = Math.hypot(dx, dy);
  const reach = (length - ring) * drawn;
  return length > ring && reach > 0.5 ? `M${round(start.x)} ${round(start.y)}L${round(start.x + (dx / length) * reach)} ${round(start.y + (dy / length) * reach)}` : "";
}

/** The turn (as ChartPointer keeps it, 0 to 360) that has a place at `lon` facing the viewer, as scrolling to it leaves the globe (tipped to the spot, tiltToSpot). */
export const facing = (lon: number) => ((-lon % 360) + 360) % 360;

/** The globe's parts that move aside for a section beside it (as blocks.css moves them on the page). */
const GLOBE = ".t-chart-circle, .t-chart-ticks, .t-chart-parallels, .t-chart-meridian, .t-chart-places";

/**
 * Copy for Figma: the page as the screens it plays. The sections lie down the page (nothing's held in a capture), so
 * each section and footer after the callouts `section` is given (blocks.css, `data-charted`) at least a screen, its
 * words in the middle as when it's held, and behind it a copy of the stage: the photo and the chart in their frame,
 * the globe turned and tipped to bring its link's place to the spot as scrolling to it does, the place marked and the line drawn in full
 * from its heading to it; beside the globe, the section on the half on its link's side and the globe moved over to
 * the other. One no link goes to (the footer, say) has the globe as the one before left it, unmarked. `stops` are the
 * callouts' stops (each its link's #id and place). Decoration, hidden from screen readers. Returns a function that
 * takes it all away again.
 */
export function chartSections({ section, stops }: { section: HTMLElement; stops: readonly { target: string; place: { at: string; lat: number; lon: number } }[] }): () => void {
  const plate = section.querySelector<HTMLElement>(".t-callouts-plate");
  if (!plate) return () => {};
  const frame = [...section.querySelectorAll<Element>(".t-chart-frame, .t-chart-mark")].filter((element) => !plate.contains(element));
  const beside = section.dataset.sections === "beside" && window.innerWidth >= BESIDE_WIDTH;
  let [angle, tilt] = [0, 0]; // as the meridians rest, until the first stop
  const copies = sectionsAfter(section).map((element) => {
    const stop = stops.find(({ target }) => sectionOf(target) === element) ?? null;
    if (stop) [angle, tilt] = [facing(stop.place.lon), tiltToSpot(stop.place.lat)];
    const side = beside && stop ? (stop.place.at.endsWith("left") ? "left" : "right") : "";
    const layer = document.createElement("div");
    layer.className = "t-callouts-copy";
    layer.setAttribute("aria-hidden", "true");
    const copy = plate.cloneNode(true) as HTMLElement;
    for (const extra of copy.querySelectorAll("[hidden], .t-callouts-plot")) extra.remove();
    for (const named of copy.querySelectorAll("[id]")) named.removeAttribute("id");

    // The globe turned and tipped to the place, only that place on it, marked; the perspective lines meeting where they rest.
    copy.querySelector(".t-chart-gold")?.setAttribute("d", goldPath());
    copy.querySelectorAll(".t-chart-meridian").forEach((meridian, index) => {
      const { rx, turned } = meridianShape((TURNING[index] ?? 0) + angle, tilt);
      meridian.setAttribute("rx", String(rx));
      if (turned) meridian.setAttribute("transform", `rotate(${turned} ${CHART.cx} ${CHART.cy})`);
      else meridian.removeAttribute("transform");
    });
    copy.querySelector(".t-chart-parallels")?.setAttribute("d", parallelsPath(tilt));
    for (const place of copy.querySelectorAll(".t-chart-place")) {
      if (place.getAttribute("data-at") !== stop?.place.at) {
        place.remove();
        continue;
      }
      const { x, y } = onGlobe(stop.place.lat, stop.place.lon, angle, tilt);
      for (const dot of place.querySelectorAll("circle")) {
        dot.setAttribute("cx", String(x));
        dot.setAttribute("cy", String(y));
      }
      place.querySelector("text")?.remove();
      place.removeAttribute("data-back");
      place.setAttribute("data-active", "");
      // As blocks.css draws a marked place's ring, in its attributes too.
      place.querySelector(".t-chart-place-ring")?.setAttribute("r", String(RING_ACTIVE));
      place.querySelector(".t-chart-place-ring")?.setAttribute("stroke-width", "1.6");
    }
    if (!stop) copy.querySelector(".t-chart-places")?.remove();
    const paths = [...copy.querySelectorAll<SVGPathElement>(".t-callouts-leaders path")];
    const line = paths.find((path) => path.getAttribute("data-at") === stop?.place.at) ?? null;
    for (const path of paths) if (path !== line) path.remove();
    line?.setAttribute("d", "");
    line?.removeAttribute("data-back");
    line?.setAttribute("data-active", "");

    layer.append(copy, ...frame.map((part) => part.cloneNode(true)));
    element.setAttribute("data-charted", side);
    element.append(layer);
    // Each part of the globe with its own turn (a meridian's), for moving it aside on top of that.
    const globe = [...copy.querySelectorAll(GLOBE)].map((part) => ({ part, own: part.getAttribute("transform") ?? "" }));
    return { element, layer, stop, side, angle, tilt, globe, leaders: copy.querySelector<SVGSVGElement>(".t-callouts-leaders"), line, drawn: "" };
  });

  // The globe's moved aside and the lines drawn from the headings once laid out, and again as anything moves (a font
  // coming in, say), until the copy's taken.
  let frameId = 0;
  const draw = () => {
    for (const copy of copies) {
      const matrix = copy.leaders?.getScreenCTM();
      if (!matrix || !matrix.a) continue;
      const shift = copy.side ? Math.round((((copy.side === "left" ? 1 : -1) * window.innerWidth) / 4 / matrix.a) * 10) / 10 : 0;
      const heading = copy.stop && copy.line ? headingOf(copy.stop.target) : null;
      const box = heading ? wordsBox(heading) : null;
      const place = copy.stop ? onGlobe(copy.stop.place.lat, copy.stop.place.lon, copy.angle, copy.tilt) : null;
      const key = `${shift} ${box ? [box.left, box.top, box.right, box.bottom].join(" ") : ""} ${matrix.e} ${matrix.f} ${matrix.a}`;
      if (key === copy.drawn) continue;
      copy.drawn = key;
      for (const { part, own } of copy.globe) {
        const moved = [shift ? `translate(${shift} 0)` : "", own].filter(Boolean).join(" ");
        if (moved) part.setAttribute("transform", moved);
        else part.removeAttribute("transform");
      }
      if (!copy.line || !place) continue;
      const inverse = matrix.inverse();
      const end = { x: place.x + shift, y: place.y };
      const start = box?.width ? headingStart(new DOMPoint(box.left, box.top).matrixTransform(inverse), new DOMPoint(box.right, box.bottom).matrixTransform(inverse), end) : null;
      copy.line.setAttribute("d", leaderPath(start, end, RING_ACTIVE));
    }
    frameId = requestAnimationFrame(draw);
  };
  frameId = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(frameId);
    for (const { element, layer } of copies) {
      layer.remove();
      element.removeAttribute("data-charted");
    }
  };
}
