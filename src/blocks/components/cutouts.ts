/**
 * Copy for Figma of the looks with cut-outs (Callouts' TV and web page looks), scrolled through to the sections: the
 * page as the screens it plays, as chartSections (charted.ts) gives the chart's.
 */

import { headingOf, headingStart, wordsBox } from "./charted.js";
import { sectionOf, sectionsAfter } from "./pinned.js";
import { bowAt, loosePath, PIN_RING } from "./tv.js";

/** The stage's parts a section's copy has, in the stage's order: the look's backdrop, the cut-outs and the lines. */
const STAGE = ":scope > :is(.t-callouts-plate, .t-cutouts, .t-tv-strewn, .t-cutout-lines, .t-tv-glass)";

/** The custom properties CutoutPointer sets on a cut-out, which a copy sets for itself. */
const MOVES = ["--focus", "--to-x", "--to-y", "--drag-x", "--drag-y"];

/**
 * The sections lie down the page in a capture (nothing's held), so each section and footer after the callouts
 * `section` is given (blocks.css, `data-charted`) at least a screen, its words in the middle as when it's held, and
 * behind it a copy of the stage (a `.t-callouts-copy` of the `look`, so it's styled as the stage is): the look's
 * backdrop (a web page's white; a TV's photo, glyphs and glass), the cut-outs with its link's photo forward and the
 * others dimmed, and that photo's line drawn in full from the section's heading to its pin. One no link goes to (the
 * footer, say) has the cut-outs at rest. `stops` are CutoutPointer's (each its link's #id and corner). Decoration,
 * hidden from screen readers. Returns a function that takes it all away again.
 */
export function cutoutSections({ section, stops, look }: { section: HTMLElement; stops: readonly { target: string; place: { at: string } }[]; look: "tv" | "web" }): () => void {
  const stage = section.querySelector<HTMLElement>(".t-callouts-stage") ?? section;
  const parts = [...stage.querySelectorAll<Element>(STAGE)];
  if (!parts.length) return () => {};
  const copies = sectionsAfter(section).map((element) => {
    const stop = stops.find(({ target }) => sectionOf(target) === element) ?? null;
    const at = stop?.place.at ?? null;
    const layer = document.createElement("div");
    layer.className = "t-callouts t-callouts-copy";
    layer.dataset.look = look;
    layer.setAttribute("aria-hidden", "true");
    layer.toggleAttribute("data-facing", at !== null);
    // The TV's dithering filter, which the section names (its own <filter> stays where it is).
    const dither = section.style.getPropertyValue("--tv-dither");
    if (dither) layer.style.setProperty("--tv-dither", dither);
    for (const part of parts) {
      const copy = part.cloneNode(true) as Element;
      for (const named of copy.querySelectorAll("[id]")) named.removeAttribute("id");
      layer.append(copy);
    }

    // Its link's photo forward, as when its section's held; the others where they rest.
    const cutouts = [...layer.querySelectorAll<HTMLElement>(".t-cutout")];
    for (const cutout of cutouts) {
      for (const name of MOVES) cutout.style.removeProperty(name);
      cutout.toggleAttribute("data-active", cutout.dataset.at === at);
      if (cutout.dataset.at === at) cutout.style.setProperty("--focus", "1");
    }
    const paths = [...layer.querySelectorAll<SVGPathElement>(".t-cutout-lines path")];
    const line = paths.find((path) => path.getAttribute("data-at") === at) ?? null;
    for (const path of paths) if (path !== line) path.remove();
    if (line) {
      line.setAttribute("d", "");
      line.style.removeProperty("--shown");
      line.removeAttribute("data-near");
      line.setAttribute("data-active", "");
    }

    element.setAttribute("data-charted", "");
    element.append(layer);
    const active = cutouts.find((cutout) => cutout.dataset.at === at);
    return {
      element,
      layer,
      stop,
      line,
      lines: layer.querySelector<SVGSVGElement>(".t-cutout-lines"),
      pin: active?.querySelector(".t-cutout-pin") ?? null,
      // As CutoutPointer numbers them, for a TV's bow.
      seed: active ? cutouts.indexOf(active) + 1 : 0,
      drawn: "",
    };
  });

  // The name's size (a TV's glyphs follow it) and the lines from the headings, once laid out and again as anything
  // moves (a font coming in, say), until the copy's taken.
  let frame = 0;
  const draw = () => {
    const fit = section.style.getPropertyValue("--fit-size");
    for (const copy of copies) {
      if (copy.layer.style.getPropertyValue("--fit-size") !== fit) {
        if (fit) copy.layer.style.setProperty("--fit-size", fit);
        else copy.layer.style.removeProperty("--fit-size");
      }
      const box = copy.lines?.getBoundingClientRect();
      if (!copy.lines || !box?.width) continue;
      const heading = copy.stop && copy.line ? headingOf(copy.stop.target) : null;
      const words = heading ? wordsBox(heading) : null;
      const pin = copy.pin?.getBoundingClientRect() ?? null;
      const key = [box.left, box.top, box.width, box.height, words?.left, words?.top, words?.right, words?.bottom, pin?.left, pin?.top, pin?.width, pin?.height].join(" ");
      if (key === copy.drawn) continue;
      copy.drawn = key;
      // In the copy's own pixels.
      copy.lines.setAttribute("viewBox", `0 0 ${Math.round(box.width)} ${Math.round(box.height)}`);
      if (!copy.line || !pin || !words?.width) continue;
      const end = { x: pin.left + pin.width / 2 - box.left, y: pin.top + pin.height / 2 - box.top };
      const start = headingStart({ x: words.left - box.left, y: words.top - box.top }, { x: words.right - box.left, y: words.bottom - box.top }, end);
      copy.line.setAttribute("d", loosePath(start, end, look === "tv" ? bowAt(copy.seed, 0) : 0, PIN_RING[look]));
    }
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(frame);
    for (const { element, layer } of copies) {
      layer.remove();
      element.removeAttribute("data-charted");
    }
  };
}
