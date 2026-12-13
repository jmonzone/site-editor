import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import Callouts from "../src/blocks/components/Callouts.js";
import { GLYPH_ROW, GLYPHS, glyphPath, glyphSize, type GlyphName } from "../src/blocks/components/glyphs.js";
import { LOAD_BLUE, loadingBar, TAPE_COLOURS, TIMINGS, trackingLine } from "../src/blocks/components/journey.js";
import { BOIL_MS, BOW, bowAt, loosePath, PIN_RING, TV_FONTS } from "../src/blocks/components/tv.js";
import { underlineOf } from "../src/client/canvas/svg.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, prefetch: () => {} }), usePathname: () => "/" }));

const schema = defineSite({
  name: "TV",
  site: { ...templateSite({ name: "TV", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const render = (data: Record<string, unknown>) => {
  const content = normalizeContent(schema, { site: { name: "BOAT+BRIDGE" }, pages: { home: { blocks: [{ id: "callouts-1", type: "callouts", data }] } } });
  return renderToStaticMarkup(createElement(Callouts as never, { id: "callouts-1", data: content.pages.home!.blocks[0]!.data, site: content.site }));
};

const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");
const pointer = readFileSync(new URL("../src/blocks/components/CutoutPointer.tsx", import.meta.url), "utf8");

const tv = {
  lead: "By way of",
  look: "tv",
  photo: { src: "/images/still.webp", alt: "A still from a film" },
  topLeft: { label: "Newsstand", href: "/boat/home-11", text: "BOAT's films and stories.", image: { src: "/images/film.webp", alt: "A still from a film" } },
  bottomLeft: { label: "Marketplace", href: "/boat/market" },
  topRight: { label: "Crew", href: "/bridge#team" },
  bottomRight: { label: "Contact", href: "/bridge#contact" },
};

const PIN =
  '<svg class="t-cutout-pin" viewBox="0 0 7 7" aria-hidden="true" focusable="false" shape-rendering="crispEdges" style="--px:7"><path d="M3 0h1v1h-1zM3 1h1v1h-1zM2 2h3v1h-3zM0 3h7v1h-7zM2 4h3v1h-3zM3 5h1v1h-1zM3 6h1v1h-1z"></path></svg>';

describe("the name with callouts, on a TV", () => {
  it("is the photo on an old screen, each link's photo a cut-out in its margins with a glyph pinned to it, the decoration hidden from screen readers", () => {
    const html = render(tv);
    expect(html).toContain('<section class="t-callouts" data-look="tv" style="--tv-dither:url(#callouts-1-dither)"><svg class="t-tv-defs" width="0" height="0" aria-hidden="true" focusable="false">');
    // The photos in a few tones a colour, as an early computer's screen had them.
    expect(html).toContain('<filter id="callouts-1-dither" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="discrete" tableValues="0 0.2 0.45 0.7 0.9 1">');
    expect(html).toContain(
      '<div class="t-callouts-plate"><img class="t-callouts-photo" src="/images/still.webp" alt="A still from a film" data-se-field="photo"/></div><ul class="t-cutouts" aria-hidden="true">',
    );
    expect([...html.matchAll(/<li class="t-cutout" data-at="([a-z-]+)"/g)].map((match) => match[1])).toEqual(["top-left", "bottom-left", "top-right", "bottom-right"]);
    // Its photo in a frame, editable there; without one, its pin alone.
    expect(html).toContain(
      `<li class="t-cutout" data-at="top-left" data-photo=""><span class="t-cutout-frame"><img class="t-cutout-photo" src="/images/film.webp" alt="A still from a film" data-se-field="topLeft.image"/></span>${PIN}</li>`,
    );
    expect(html).toContain(`<li class="t-cutout" data-at="bottom-left">${PIN}</li>`);
    // A line for each, which the script draws, and the glass over it all.
    expect(html).toContain('<svg class="t-cutout-lines" aria-hidden="true" focusable="false"><path data-at="top-left" d=""></path><path data-at="bottom-left" d=""></path>');
    expect(html).toContain('<span class="t-tv-trail" aria-hidden="true"></span><span class="t-tv-glass" aria-hidden="true"></span>');
    expect(html).toContain('<p class="t-tv-strewn" aria-hidden="true">');
    // The cut-outs and lines before the name, so it's over them; the glass is over everything but takes no clicks.
    expect(html.indexOf("t-cutouts")).toBeLessThan(html.indexOf("t-callouts-map"));
    expect(html.indexOf("t-cutout-lines")).toBeLessThan(html.indexOf("t-callouts-map"));
    expect(css).toMatch(/\.t-tv-glass \{\n {2}position: absolute;\n {2}inset: 0;\n {2}z-index: 3;\n {2}overflow: hidden;\n {2}pointer-events: none;/);
    // The other looks have none of it.
    for (const look of ["chart", ""]) {
      const other = render({ ...tv, look });
      expect(other).not.toMatch(/t-tv-|--tv-dither|VT323|<span aria-hidden="true">\(<\/span>/);
    }
  });

  it("is the name big, lowercase and glowing in a plain sans, its links lowercase in parentheses, its small type in an early terminal's font", () => {
    const html = render(tv);
    expect(html).toContain('<h1 class="t-callouts-name"><span data-se-field="site:name">BOAT+BRIDGE</span></h1><p class="t-tv-glyph-row" aria-hidden="true">');
    // Read as their names: the parentheses are for show.
    expect(html).toContain(
      '<a class="t-callout-label" href="/boat/home-11"><span aria-hidden="true">(</span><span data-se-field="topLeft.label">Newsstand</span><span aria-hidden="true">)</span></a>',
    );
    for (const href of TV_FONTS) expect(html).toContain(`<link rel="stylesheet" href="${href.replace("&", "&amp;")}" data-precedence="default"/>`);
    expect(css).toContain('  --tv-sans: "Arimo", Arial, Helvetica, sans-serif;\n  --tv-pixel: "VT323", ui-monospace, Menlo, monospace;');
    expect(css).toContain('.t-callouts[data-look="tv"] .t-callouts-name {\n  color: #ffffff;\n  font-family: var(--tv-sans);\n  font-weight: 400;\n  text-transform: lowercase;');
    expect(css).toContain('.t-callouts[data-look="tv"] .t-callouts-lead {\n  color: rgb(255 255 255 / 0.85);\n  font-family: var(--tv-pixel);');
    // Narrower than the screen, leaving its margins to the cut-outs; the full width on a phone.
    expect(css).toContain(
      '.t-callouts:is([data-look="tv"], [data-look="web"]):not([data-scroll]),\n.t-callouts:is([data-look="tv"], [data-look="web"]) .t-callouts-stage {\n  padding-inline: var(--cutout-margin);\n}',
    );
    expect(css).toContain('.t-callouts:is([data-look="tv"], [data-look="web"]) {\n  --cutout-margin: max(var(--gutter), 21vw);');
    expect(css).toMatch(/@media \(max-width: 700px\) \{\n {2}\.t-callouts:is\(\[data-look="tv"\], \[data-look="web"\]\) \{\n {4}--cutout-margin: var\(--gutter\);/);
    // Dark whatever the colour set, as a screen is.
    expect(css).toContain('.t-site .t-callouts[data-look="tv"],\n.t-callouts[data-look="tv"] {\n  --bg: #050608;');
  });

  it("draws its glyphs in pixels: a sparkle, an asterisk, a ring, a plus, a dot and a speck, • * ° + · under the name", () => {
    expect(glyphPath("plus")).toBe("M2 0h1v1h-1zM2 1h1v1h-1zM0 2h5v1h-5zM2 3h1v1h-1zM2 4h1v1h-1z");
    expect(glyphPath("speck")).toBe("M0 0h2v1h-2zM0 1h2v1h-2z");
    expect(glyphPath("ring")).toBe("M1 0h3v1h-3zM0 1h1v1h-1zM4 1h1v1h-1zM0 2h1v1h-1zM4 2h1v1h-1zM0 3h1v1h-1zM4 3h1v1h-1zM1 4h3v1h-3z");
    for (const name of Object.keys(GLYPHS) as GlyphName[]) {
      const { width, height } = glyphSize(name);
      expect(width).toBe(height);
      for (const row of GLYPHS[name]) expect(row).toMatch(new RegExp(`^[.#]{${width}}$`));
    }
    expect(GLYPH_ROW).toEqual(["dot", "star", "ring", "plus", "speck"]);
    const html = render(tv);
    const row = html.slice(html.indexOf('<p class="t-tv-glyph-row"'), html.indexOf('<ul class="t-callouts-links">'));
    expect([...row.matchAll(/viewBox="0 0 (\d) \1"/g)].map((match) => Number(match[1]))).toEqual([3, 7, 5, 5, 2]);
    // Each as many pixels across as it has, on one grid, its edges sharp.
    expect(css).toContain(".t-tv-glyph-row svg {\n  width: calc(var(--px) * var(--pixel));");
    expect(css).toMatch(/svg:is\(\.t-cutout-pin, \.t-tv-spark\),\n\.t-tv-strewn svg,\n\.t-tv-glyph-row svg \{\n {2}fill: #ffffff;\n {2}shape-rendering: crispEdges;/);
  });

  it("runs a loose line from each link to the pin on its photo, bowed a little and, moving, redrawn a few times a second", () => {
    // Straight, bowed to one side or the other, stopping short of the pin; part of the way while it's drawn in.
    expect(loosePath({ x: 0, y: 0 }, { x: 100, y: 0 }, 0, 10)).toBe("M0 0Q45 0 90 0");
    expect(loosePath({ x: 0, y: 0 }, { x: 100, y: 0 }, 1, 10)).toBe(`M0 0Q45 ${100 * BOW} 90 0`);
    expect(loosePath({ x: 0, y: 0 }, { x: 100, y: 0 }, -1, 10)).toBe(`M0 0Q45 ${-100 * BOW} 90 0`);
    expect(loosePath({ x: 0, y: 0 }, { x: 100, y: 0 }, 0, 10, 0.5)).toBe("M0 0Q22.5 0 45 0");
    expect(loosePath(null, { x: 100, y: 0 }, 0, 10)).toBe("");
    expect(loosePath({ x: 95, y: 0 }, { x: 100, y: 0 }, 0, 10)).toBe("");
    expect(loosePath({ x: 0, y: 0 }, { x: 100, y: 0 }, 0, 10, 0)).toBe("");
    // Each line's bow the same for the same redraw, different from line to line and redraw to redraw.
    const bows = Array.from({ length: 200 }, (_, step) => bowAt(1, step));
    for (const bow of bows) expect(Math.abs(bow)).toBeLessThanOrEqual(1);
    expect(new Set(bows).size).toBe(200);
    expect(bowAt(3, 7)).toBe(bowAt(3, 7));
    expect(bowAt(1, 7)).not.toBe(bowAt(2, 7));
    expect(BOIL_MS).toBe(125);
    expect(pointer).toContain('const moving = loose && motion && !lessMotion.matches && !section.hasAttribute("data-paused");');
    expect(pointer).toContain("const step = moving ? Math.floor(now / BOIL_MS) : 0;");
    expect(pointer).toContain("const d = loosePath(start, end, loose ? bowAt(spot.seed, step) : 0, PIN_RING[look], reach);");
    expect(PIN_RING.tv).toBe(11);
    expect(css).toContain('.t-callouts:is([data-look="tv"], [data-look="web"]) .t-callout-line {\n  display: none;\n}');
  });

  it("animated, switches on, sticks its photos up and draws its lines in, then drifts and twinkles, with a button to pause it", () => {
    const html = render({ ...tv, motion: true });
    expect(html).toContain('<section class="t-callouts" data-look="tv" data-motion="" style="--tv-dither:url(#callouts-1-dither)">');
    expect(html).toContain('<path data-at="top-left" d="" pathLength="1"></path>');
    expect(html).toContain('<button type="button" class="t-chart-pause">Pause motion</button>');
    // Only for visitors who don't ask for less motion, and all paused by the button.
    const moving = css.slice(css.indexOf('@media (prefers-reduced-motion: no-preference) {\n  .t-callouts[data-look="tv"]'));
    expect(moving).toMatch(/^@media \(prefers-reduced-motion: no-preference\) \{\n {2}\.t-callouts\[data-look="tv"\]\[data-motion\] \.t-callouts-plate \{\n {4}animation: tv-on /);
    expect(moving).toContain('  .t-callouts[data-look="tv"][data-motion] .t-cutout-frame {\n    animation: tv-drift 9s ease-in-out -2s infinite alternate;');
    expect(moving).toContain('  .t-callouts[data-look="tv"][data-motion] .t-cutout-lines path {\n    animation: chart-draw 0.7s ease-out 1.4s backwards;');
    expect(moving).toContain(
      '  .t-callouts[data-look="tv"][data-motion][data-paused] :is(.t-cutout-frame, .t-tv-strewn svg, .t-tv-glyph-row svg, .t-cutout[data-active] .t-cutout-pin),\n  .t-callouts[data-look="tv"][data-motion][data-paused] .t-tv-glass::after {\n    animation-play-state: paused;',
    );
    for (const name of ["tv-on", "tv-tune", "tv-stick", "tv-drift", "tv-pop", "tv-twinkle", "tv-roll", "tv-spark"]) expect(css).toContain(`@keyframes ${name} {`);
    // Still without motion: no pause button, the lines drawn whole.
    expect(render(tv)).not.toMatch(/t-chart-pause|pathLength/);
  });

  it("interactive, brings a link's photo forward as it's pointed at or tabbed to, leaves a trail of glyphs, and lets the photos be dragged", () => {
    const html = render({ ...tv, interactive: true });
    expect(html).toContain('<section class="t-callouts" data-look="tv" data-interactive=""');
    // Straightened, grown and brought forward; the others dimmed meanwhile.
    expect(css).toContain(
      ".t-cutout {\n  --tilt: 0deg;\n  --grow: 1.22;\n  position: absolute;\n  width: min(15vw, 28svh);\n  pointer-events: auto;\n  translate: calc(var(--drag-x, 0px) + var(--to-x, 0px) * var(--focus, 0)) calc(var(--drag-y, 0px) + var(--to-y, 0px) * var(--focus, 0));\n  rotate: calc(var(--tilt) * (1 - var(--focus, 0)));\n  scale: calc(1 + (var(--grow) - 1) * var(--focus, 0));",
    );
    expect(css).toContain(".t-callouts[data-facing] .t-cutout:not([data-active]) {\n  opacity: 0.4;\n}");
    expect(pointer).toContain("const corner = bound ?? scrolled ?? hovered ?? focused;");
    // Only focus from the keyboard brings a photo forward; the trail not for touch or less motion; no dragging while editing.
    expect(pointer).toContain('focused = link?.matches(":focus-visible") ? cornerOf(link) : null;');
    expect(pointer).toContain('if (event.pointerType === "touch" || lessMotion.matches || !trail) return;');
    expect(pointer).toContain('if (!spot || event.button !== 0 || event.pointerType === "touch" || editor() === "edit") return;');
    expect(css).toContain(".t-tv-spark {\n  position: absolute;\n  width: calc(var(--px) * 2px);");
  });

  it("scrolled through the cards, brings each link's photo forward to the middle beside its card, which has no photo of its own", () => {
    const html = render({ ...tv, motion: true, interactive: true, scroll: true });
    expect(html).toContain(
      '<section class="t-callouts" data-look="tv" data-motion="" data-interactive="" data-scroll="cards" style="--stops:4;--tv-dither:url(#callouts-1-dither)"><div class="t-callouts-stage"><svg class="t-tv-defs"',
    );
    expect(html).toContain('<li id="callouts-1-top-left" class="t-callout-card" data-at="top-left" tabindex="-1"><p class="t-callout-card-count" aria-hidden="true">01 / 04</p>');
    expect(html).not.toContain("t-callout-card-photo");
    expect(css).toContain('.t-callouts[data-scroll="cards"] .t-cutout {\n  --grow: 2.1;\n}');
    expect(pointer).toContain('const toX = deck.clientWidth * (phone ? 0.5 : 0.5 + (spot.at.endsWith("left") ? -FORWARD : FORWARD));');
    // One line at a time, with its link and card.
    expect(css).toContain(".t-callouts[data-scroll] .t-cutout-lines path {\n  opacity: var(--shown, 0);\n  visibility: hidden;\n}");
    expect(pointer).toContain("const parts = ([card ? spot.callout : null, spot.line] as (Element | null)[]).filter(styled);");
  });

  it("scrolled to the sections, fills the screen with each, its photo forward and a line from its heading to the pin", () => {
    const sections = { ...tv, motion: true, interactive: true, scroll: true, scrollTo: "sections", sectionsLayout: "beside" };
    // Never beside: the cut-outs have the screen's margins.
    expect(render(sections)).toContain('data-scroll="sections" data-sections="full" style="--tv-dither:url(#callouts-1-dither)"><div class="t-callouts-stage">');
    expect(pointer).toContain('const pinned = scroll === "sections" ? pinSections({ section, sweep: section.querySelector<HTMLElement>(".t-callouts-sweep"), stops, lessMotion }) : null;');
    expect(pointer).toContain("if (words?.width && words.bottom >= 0 && words.top <= window.innerHeight) from = words;");
    expect(css).toContain('.t-callouts[data-scroll="sections"] .t-cutout {\n  --grow: 1.35;\n}');
  });

  it("with the tape journey, rolls tracking lines down into the next page, about a second in all", () => {
    const options = (field: string) => (schema.blocks.callouts.fields as unknown as Record<string, { options: readonly { value: string }[] }>)[field]!.options.map((option) => option.value);
    expect(options("look")).toContain("tv");
    expect(options("journey")).toContain("tape");
    expect(TIMINGS.tape.out + TIMINGS.tape.in).toBeGreaterThanOrEqual(750);
    expect(TIMINGS.tape.out + TIMINGS.tape.in).toBeLessThanOrEqual(900);
    expect(TAPE_COLOURS).toEqual(["#ffffff", "#ffffff", "#ff2d55", "#21d4fd"]);
    // Each line ragged at its left, round the band's middle, the same for the same frame.
    for (let index = 0; index < 16; index++) {
      for (let frame = 0; frame < 20; frame++) {
        const line = trackingLine(index, 300, 40, 1000, frame);
        expect(line.x).toBeGreaterThanOrEqual(0);
        expect(line.x).toBeLessThanOrEqual(350);
        expect(Math.abs(line.y - 300)).toBeLessThanOrEqual(40);
        expect(line.width).toBeLessThanOrEqual(1000);
        expect(line.opacity).toBeGreaterThanOrEqual(0.3);
        expect(line.opacity).toBeLessThanOrEqual(0.85);
        expect(trackingLine(index, 300, 40, 1000, frame)).toEqual(line);
      }
    }
    // From the pin of the photo clicked, once it's come forward.
    expect(pointer).toContain(
      'await travel({ kind: journey, from: { x: pin.left + pin.width / 2, y: pin.top + pin.height / 2 }, side: corner.endsWith("left") ? "left" : "right", section, change, target });',
    );
  });
});

describe("the name with callouts, as a web page", () => {
  const web = { ...tv, look: "web" };
  const journeys = readFileSync(new URL("../src/blocks/components/journey.ts", import.meta.url), "utf8");
  const webCss = css.slice(css.indexOf("/* The web page look (Callouts"), css.indexOf("@keyframes web-load {"));

  it("is a page as a browser shows one unstyled: each link's photo as it is in the margins, no photo behind, no glyphs", () => {
    const html = render(web);
    expect(html).toContain('<section class="t-callouts" data-look="web"><ul class="t-cutouts" aria-hidden="true">');
    expect([...html.matchAll(/<li class="t-cutout" data-at="([a-z-]+)"/g)].map((match) => match[1])).toEqual(["top-left", "bottom-left", "top-right", "bottom-right"]);
    // Its photo unframed, editable there; the pin only where its line ends.
    expect(html).toContain(
      '<li class="t-cutout" data-at="top-left" data-photo=""><span class="t-cutout-frame"><img class="t-cutout-photo" src="/images/film.webp" alt="A still from a film" data-se-field="topLeft.image"/></span><span class="t-cutout-pin"></span></li>',
    );
    expect(html).toContain('<svg class="t-cutout-lines" aria-hidden="true" focusable="false"><path data-at="top-left" d=""></path>');
    expect(html.indexOf("t-cutout-lines")).toBeLessThan(html.indexOf("t-callouts-map"));
    // The links as they're written; nothing of the TV's, and the photo behind left out.
    expect(html).toContain('<a class="t-callout-label" href="/boat/home-11"><span data-se-field="topLeft.label">Newsstand</span></a>');
    expect(html).not.toMatch(/t-tv-|t-callouts-plate|t-callouts-photo|--tv-dither|fonts\.googleapis|shape-rendering|<span aria-hidden="true">\(<\/span>/);
  });

  it("is white, the name big and lowercase in Helvetica, the rest in Times at one size, the links blue and underlined", () => {
    expect(css).toContain('.t-site .t-callouts[data-look="web"],\n.t-callouts[data-look="web"] {\n  --bg: #ffffff;\n  --fg: #000000;');
    expect(webCss).toContain(
      '  --web-serif: "Times New Roman", Times, serif;\n  --web-sans: Helvetica, Arial, sans-serif;\n  --web-link: #0000ee;\n  --web-visited: #551a8b;\n  --web-active: #ee0000;\n  --web-size: 20px;',
    );
    expect(webCss).toContain(
      '.t-callouts[data-look="web"] .t-callouts-name {\n  color: var(--fg);\n  font-family: var(--web-sans);\n  font-weight: 400;\n  line-height: 0.8;\n  text-transform: lowercase;\n}',
    );
    expect(webCss).toContain(
      '.t-callouts[data-look="web"] :is(.t-callout-label, .t-callouts-corner, .t-callout-open) {\n  color: var(--web-link);\n  font-family: var(--web-serif);\n  font-size: var(--web-size);\n  font-weight: 400;\n  letter-spacing: 0;\n  text-decoration: underline;',
    );
    expect(webCss).toContain(".t-callout-open):visited {\n  color: var(--web-visited);\n}");
    expect(webCss).toContain(".t-callout-open):active {\n  color: var(--web-active);\n}");
    // No glow, no frame, no tilt: nothing of the TV's reaches a web page.
    expect(webCss).not.toMatch(/text-shadow|drop-shadow|--tilt|box-shadow/);
    for (const rule of [".t-cutout-frame {\n  aspect-ratio: 4 / 5;", ".t-cutout-frame::before {", ".t-cutout-photo {\n  height: 100%;", '.t-cutout[data-at="top-left"] {\n  --tilt: -7deg;']) {
      expect(css).toContain(`.t-callouts[data-look="tv"] ${rule}`);
    }
  });

  it("animated, loads its photos in a band at a time, one after another, then draws its lines in, and nothing's left moving to pause", () => {
    const html = render({ ...web, motion: true });
    expect(html).toContain('<section class="t-callouts" data-look="web" data-motion="">');
    expect(html).toContain('<path data-at="top-left" d="" pathLength="1"></path>');
    expect(html).not.toContain("t-chart-pause");
    expect(webCss).toContain('  .t-callouts[data-look="web"][data-motion] .t-cutout-photo {\n    animation: web-load 0.8s steps(5, end) 0.2s backwards;\n  }');
    expect(webCss).toContain('  .t-callouts[data-look="web"][data-motion] .t-cutout-lines path {\n    animation: chart-draw 0.5s linear 1.5s backwards;\n  }');
    expect(webCss).not.toContain("infinite");
    expect(css).toContain("@keyframes web-load {\n  from {\n    clip-path: inset(0 0 100% 0);\n  }");
  });

  it("interactive, brings a link's photo forward and turns its line blue, its lines straight to the photos' edges", () => {
    const html = render({ ...web, motion: true, interactive: true });
    expect(html).toContain('<section class="t-callouts" data-look="web" data-motion="" data-interactive="">');
    expect(html).not.toContain("t-tv-trail");
    expect(PIN_RING.web).toBe(0);
    expect(loosePath({ x: 0, y: 0 }, { x: 100, y: 0 }, 0, PIN_RING.web)).toBe("M0 0Q50 0 100 0");
    expect(pointer).toContain('const loose = look === "tv";');
    expect(webCss).toContain('.t-callouts[data-look="web"] .t-cutout-lines path[data-active] {\n  stroke: var(--web-link);\n}');
    expect(webCss).toContain('.t-callouts[data-look="web"][data-interactive] {\n  cursor: auto;\n}');
  });

  it("scrolled through to the sections, always fills the screen, and the sections are unstyled too", () => {
    const html = render({ ...web, motion: true, interactive: true, scroll: true, scrollTo: "sections", sectionsLayout: "beside" });
    expect(html).toContain(
      '<section class="t-callouts" data-look="web" data-motion="" data-interactive="" data-scroll="sections" data-sections="full"><div class="t-callouts-stage"><ul class="t-cutouts"',
    );
    expect(html).toContain('<span class="t-callouts-sweep" aria-hidden="true"></span>');
    expect(webCss).toContain(
      '.t-site:has(.t-callouts[data-look="web"][data-scroll="sections"]) :is(section, footer):is(main > *, [data-se-block] > *, .t-site > *):not(.t-callouts) {\n  --bg: #ffffff;\n  --fg: #000000;',
    );
    expect(webCss).toContain('  --font-display: "Times New Roman", Times, serif;\n  --font-body: "Times New Roman", Times, serif;\n  --font-ui: "Times New Roman", Times, serif;');
    expect(webCss).toContain('.t-site:has(.t-callouts[data-look="web"][data-scroll="sections"]) .t-button {\n  padding: 0;\n  border-color: transparent;\n  background: none;');
    // Scrolled through the cards, the card has no photo of its own: the cut-out comes forward.
    const cards = render({ ...web, interactive: true, scroll: true });
    expect(cards).toContain('data-scroll="cards" style="--stops:4">');
    expect(cards).not.toContain("t-callout-card-photo");
  });

  it("with the page load journey, runs a blue loading bar along the top, then loads the next page in from the top, under a second", () => {
    const options = (field: string) => (schema.blocks.callouts.fields as unknown as Record<string, { options: readonly { value: string }[] }>)[field]!.options.map((option) => option.value);
    expect(options("look")).toEqual(["plain", "chart", "tv", "web"]);
    expect(options("journey")).toContain("load");
    expect(TIMINGS.load.out + TIMINGS.load.in).toBeGreaterThanOrEqual(750);
    expect(TIMINGS.load.out + TIMINGS.load.in).toBeLessThanOrEqual(900);
    expect(LOAD_BLUE).toBe("#0000ee");
    // Most of the way while the landing goes blank, the rest as the next page loads.
    expect([loadingBar("out", 0), loadingBar("out", 0.5), loadingBar("out", 1)]).toEqual([0, 0.612, 0.7]);
    expect([loadingBar("in", 0), loadingBar("in", 0.35), loadingBar("in", 0.7), loadingBar("in", 1)]).toEqual([0.7, 0.85, 1, 1]);
    expect(journeys).toContain('page("new", [{ clipPath: `inset(0 0 ${height}px 0)` }, { clipPath: "inset(0 0 0px 0)" }], { duration: ms, easing: "steps(5, end)" });');
  });
});

describe("the TV and web page looks, copied for Figma", () => {
  const cutouts = readFileSync(new URL("../src/blocks/components/cutouts.ts", import.meta.url), "utf8");
  const svg = readFileSync(new URL("../src/client/canvas/svg.ts", import.meta.url), "utf8");

  it("scrolled to the sections, copies every screen it plays: each section over its own copy of the stage, its link's photo forward", () => {
    expect(pointer).toContain('const copied = scroll === "sections" && editor() === "capture" ? cutoutSections({ section, stops, look }) : null;');
    expect(pointer).toContain("copied?.();");
    // A copy of the stage of the same look, so it's styled as the stage is: a web page's white behind each section.
    expect(cutouts).toContain('layer.className = "t-callouts t-callouts-copy";\n    layer.dataset.look = look;');
    expect(cutouts).toContain('const STAGE = ":scope > :is(.t-callouts-plate, .t-cutouts, .t-tv-strewn, .t-cutout-lines, .t-tv-glass)";');
    expect(css).toMatch(/\.t-site \.t-callouts\[data-look="web"\],\n\.t-callouts\[data-look="web"\] \{\n {2}--bg: #ffffff;[^}]*background: var\(--bg\);/);
    // Laid out as when it's held: a screen at least, its words in the middle; the copy behind them, the stage's parts a screen tall in the middle.
    expect(cutouts).toContain('element.setAttribute("data-charted", "");');
    expect(css).toContain(':root[data-se-mode="capture"] .t-site [data-charted] {\n  min-height: 100svh;\n  align-content: center;\n}');
    expect(css).toContain(".t-callouts-copy > :is(.t-cutouts, .t-cutout-lines, .t-tv-strewn, .t-tv-glass) {\n  inset: calc(50% - 50svh) 0 auto;\n  height: 100svh;\n}");
    // Absolutely placed behind the section's words, though it's a `.t-callouts` too (whose own rule comes first).
    expect(css.indexOf(".t-callouts-copy {\n  --chart-ink")).toBeGreaterThan(css.indexOf(".t-callouts {\n  --name-size"));
    expect(css).toMatch(/\.t-callouts-copy \{[^}]*position: absolute;\n {2}inset: 0;\n {2}z-index: -1;/);
    // Its link's photo forward and the others dimmed; the line from the section's heading to the pin, the others gone.
    expect(cutouts).toContain('if (cutout.dataset.at === at) cutout.style.setProperty("--focus", "1");');
    expect(cutouts).toContain('layer.toggleAttribute("data-facing", at !== null);');
    expect(cutouts).toContain("for (const path of paths) if (path !== line) path.remove();");
    expect(cutouts).toContain('copy.line.setAttribute("d", loosePath(start, end, look === "tv" ? bowAt(copy.seed, 0) : 0, PIN_RING[look]));');
    // Upright: dom-to-svg draws an element as the upright box round it.
    expect(css).toContain(':root[data-se-mode="capture"] .t-cutout {\n  rotate: none;\n}');
  });

  it("draws underlines as thin boxes of their colour, where the browser draws them, so they reach Figma with the links", () => {
    expect(underlineOf("underline", "1px", "2px", "rgb(0, 0, 238)", 20)).toEqual({ thickness: 1, offset: 2, color: "rgb(0, 0, 238)" });
    expect(underlineOf("underline line-through", "auto", "auto", "rgb(0, 0, 0)", 20)).toEqual({ thickness: 1, offset: 2, color: "rgb(0, 0, 0)" });
    expect(underlineOf("underline", "from-font", "auto", "rgb(0, 0, 0)", 48)).toEqual({ thickness: 3, offset: 4.8, color: "rgb(0, 0, 0)" });
    for (const [line, color] of [
      ["none", "rgb(0, 0, 0)"],
      ["line-through", "rgb(0, 0, 0)"],
      ["underline", "rgba(0, 0, 0, 0)"],
      ["underline", "transparent"],
    ]) {
      expect(underlineOf(line!, "1px", "2px", color!, 20)).toBeNull();
    }
    // While the SVG is made, and taken away after; only where the decoration reaches (not into a hidden label, say).
    expect(svg).toMatch(/const restoreUnderlines = drawUnderlines\(root\);\n\s*const restoreWords = splitSpacedWords\(root\);/);
    expect(svg).toMatch(/restoreWords\(\);\n\s*restoreUnderlines\(\);/);
    expect(svg).toContain(
      'const outOfLine = (style: CSSStyleDeclaration) => style.position === "absolute" || style.position === "fixed" || style.float !== "none" || /^inline-(block|flex|grid|table)$/.test(style.display);',
    );
    expect(svg).toContain("box.style.top = `${line.bottom - descent + underline.offset - origin.top}px`;");
    expect(svg).toContain('owner.style.setProperty("text-decoration-line", "none", "important");');
  });
});
