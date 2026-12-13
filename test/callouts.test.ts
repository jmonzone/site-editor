import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import Callouts from "../src/blocks/components/Callouts.js";
import {
  cardShown,
  goldPath,
  leaderDrawn,
  meridianShape,
  meridianWidth,
  onGlobe,
  parallelsPath,
  partDrawn,
  PLACES,
  plotReadout,
  plotted,
  scrollTilt,
  scrollTurn,
  TICKS,
  tiltToSpot,
  TURNING,
  turnToFace,
  VANISH_RANGE,
} from "../src/blocks/components/Chart.js";
import { facing, headingStart, HEADING_GAP, leaderPath, RING, RING_ACTIVE } from "../src/blocks/components/charted.js";
import { fitSize } from "../src/blocks/components/FitName.js";
import { pageSize, partsShown, sectionTimes, shownAt, sideAt, STEPS, throughAt, type Times } from "../src/blocks/components/pinned.js";
import { coverRadius, ease, longitudeAt, routePoint, TIMINGS } from "../src/blocks/components/journey.js";
import { anchoredX, anchorFor, textStrokeOf } from "../src/client/canvas/svg.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, prefetch: () => {} }), usePathname: () => "/" }));

const schema = defineSite({
  name: "Callouts",
  site: { ...templateSite({ name: "Callouts", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const render = (data: Record<string, unknown>) => {
  const content = normalizeContent(schema, { site: { name: "BOAT+BRIDGE" }, pages: { home: { blocks: [{ id: "callouts-1", type: "callouts", data }] } } });
  return renderToStaticMarkup(createElement(Callouts as never, { id: "callouts-1", data: content.pages.home!.blocks[0]!.data, site: content.site }));
};

const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");

const links = {
  lead: "By way of",
  topLeft: { label: "Newsstand", href: "/boat/home-11" },
  bottomLeft: { label: "Marketplace", href: "/boat/market" },
  topRight: { label: "Crew", href: "/bridge#team" },
  bottomRight: { label: "Contact", href: "/bridge#contact" },
  corner: { label: "Main Landing Page", href: "/landing" },
};

describe("the name with callouts", () => {
  it("is the name as the page's heading, the line over it, and the links, the first side's before the second's", () => {
    const html = render(links);
    expect(html).toContain('<a class="t-callouts-corner" href="/landing"><span data-se-field="corner.label">Main Landing Page</span></a>');
    expect(html).toContain(
      '<div class="t-callouts-name-box"><p class="t-callouts-lead" data-se-field="lead">By way of</p><h1 class="t-callouts-name"><span data-se-field="site:name">BOAT+BRIDGE</span></h1><ul class="t-callouts-links">',
    );
    expect(html).toContain('<li class="t-callout" data-at="top-left"><a class="t-callout-label" href="/boat/home-11"><span data-se-field="topLeft.label">Newsstand</span></a>');
    expect([...html.matchAll(/data-at="([a-z-]+)"/g)].map((match) => match[1])).toEqual(["top-left", "bottom-left", "top-right", "bottom-right"]);
    // A line from each link to the name, left out for screen readers: down to it from above on the left, up from below.
    expect(html).toContain(
      '<svg class="t-callout-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><line x1="0" y1="0" x2="100" y2="100" vector-effect="non-scaling-stroke"></line></svg>',
    );
    expect(html).toContain(
      'data-at="bottom-left"><a class="t-callout-label" href="/boat/market"><span data-se-field="bottomLeft.label">Marketplace</span></a><svg class="t-callout-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><line x1="0" y1="100" x2="100" y2="0"',
    );
  });

  it("can put a few words in place of the name, as on a page-not-found page", () => {
    expect(render({ ...links, lead: "Page not found", name: "Off the chart" })).toContain(
      '<p class="t-callouts-lead" data-se-field="lead">Page not found</p><h1 class="t-callouts-name"><span data-se-field="name">Off the chart</span></h1>',
    );
    // Left out (as on every landing made before it), the site's name.
    expect(render(links)).toContain('<h1 class="t-callouts-name"><span data-se-field="site:name">BOAT+BRIDGE</span></h1>');
    expect(render({ ...links, name: "" })).toContain('<h1 class="t-callouts-name"><span data-se-field="site:name">BOAT+BRIDGE</span></h1>');
  });

  it("leaves out a removed link, the line over the name and the corner link", () => {
    const html = render({ ...links, lead: null, topRight: null, corner: null });
    expect(html).not.toContain("t-callouts-lead");
    expect(html).not.toContain("t-callouts-corner");
    expect(html).not.toContain('data-at="top-right"');
    expect(html).toContain('data-at="bottom-right"');
  });

  it("sizes the name to the width, keeps everything in proportion to it, and on a phone lists the links under it", () => {
    // A little under, so a Figma copy set a few percent wider still clears the edge.
    expect(fitSize(100, 800, 1200)).toBeCloseTo(138);
    expect(fitSize(100, 0, 1200)).toBeNull();
    expect(css).toContain("--name-size: min(var(--fit-size, 10.5vw), 24svh);");
    // Measured again once the theme's font has loaded (it's wider than the fallback), and nothing widens the page.
    const fitName = readFileSync(new URL("../src/blocks/components/FitName.tsx", import.meta.url), "utf8");
    expect(fitName).toContain('document.fonts.addEventListener("loadingdone", fit);');
    expect(fitName).toContain("resized.observe(name);");
    expect(css).toMatch(/\.t-callouts \{[^}]*overflow-x: clip;/);
    expect(css).toMatch(/\.t-callouts-name \{[^}]*letter-spacing: 0;/);
  });

  it("copies to Figma as laid out: in the fonts the page uses, its spaced-out words where the browser put them", () => {
    // The capture loads every face the text uses before measuring, so nothing is laid out in a fallback face.
    const capture = readFileSync(new URL("../src/server/capture.ts", import.meta.url), "utf8");
    expect(capture).toContain('await Promise.all([...wanted].map(([font, characters]) => document.fonts.load(font, [...characters].join("")).catch(() => [])));');
    // Figma has no word spacing: each word of word-spaced text is placed on its own, and the page put back after.
    const svg = readFileSync(new URL("../src/client/canvas/svg.ts", import.meta.url), "utf8");
    expect(svg).toContain("const restoreWords = splitSpacedWords(root);");
    expect(svg).toContain("restoreWords();");
    expect(svg).toContain('for (const text of svg.querySelectorAll("text")) if (!text.textContent?.trim()) text.remove();');
    // Centred text is placed by its middle and right-set text by its end, so it stays put at Figma's widths.
    expect(svg).toContain("const restoreAnchors = markTextAnchors(root);");
    expect(svg).toContain("anchorLines(svg);");
    expect(svg).toContain('if (style.getPropertyValue("--se-figma-anchor").trim() !== "on") continue;');
    expect(css).toMatch(/\.t-callouts \{[^}]*--se-figma-anchor: on;/);
    expect(anchorFor("center", "ltr")).toBe("middle");
    expect(anchorFor("right", "ltr")).toBe("end");
    expect(anchorFor("end", "ltr")).toBe("end");
    expect(anchorFor("start", "rtl")).toBe("end");
    expect(anchorFor("left", "ltr")).toBe("start");
    expect(anchorFor("justify", "ltr")).toBe("start");
    expect(anchoredX(100, 200, "middle")).toBe(200);
    expect(anchoredX(100, 200, "end")).toBe(300);
    expect(anchoredX(100, 200, "start")).toBe(100);
    // Text strokes, which dom-to-svg leaves out, are drawn: a ring under the letters as a stroked copy beneath them.
    expect(svg).toContain("const textStrokes = markTextStrokes(root);");
    expect(svg).toContain("textStrokes.restore();");
    expect(svg).toContain("strokeText(svg, textStrokes.strokes);\n  anchorLines(svg);");
    expect(textStrokeOf("12.8px", "rgb(240, 240, 229)", "stroke")).toEqual({ width: 12.8, color: "rgb(240, 240, 229)", under: true });
    expect(textStrokeOf("2px", "rgb(0, 0, 0)", "normal")).toEqual({ width: 2, color: "rgb(0, 0, 0)", under: false });
    expect(textStrokeOf("0px", "rgb(0, 0, 0)", "stroke")).toBeNull();
    expect(textStrokeOf("3px", "rgba(0, 0, 0, 0)", "stroke")).toBeNull();
    // The name and the labels say how they're aligned, which changes nothing on the page.
    expect(css).toMatch(/\.t-callouts-name \{[^}]*text-align: center;/);
    expect(css).toMatch(/\.t-callout\[data-at\$="left"\] \.t-callout-label \{[^}]*text-align: right;/);
    expect(css).toContain('.t-callout[data-at$="left"] {\n  right: 71%;\n}');
    expect(css).toContain(".t-callout-label:is(:hover, :focus-visible) + .t-callout-line {");
    expect(css).toMatch(/@media \(max-width: 700px\) \{\n {2}\.t-callouts-name-box \{[^@]*\.t-callout-line \{\n {4}display: none;/);
  });
});

describe("the name with callouts, as a chart", () => {
  const chart = { ...links, look: "chart", photo: { src: "/images/still-stipple.webp", alt: "A stippled print of the bay" } };

  it("puts the photo under it all, a few faint lines over it and small marks in the corners, all but the photo hidden from screen readers", () => {
    const html = render(chart);
    expect(html).toContain(
      '<section class="t-callouts" data-look="chart"><div class="t-callouts-plate"><img class="t-callouts-photo" src="/images/still-stipple.webp" alt="A stippled print of the bay" data-se-field="photo"/><svg class="t-callouts-chart" viewBox="0 0 1500 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">',
    );
    // A globe round the name with a compass's ticks, and perspective lines on a horizon: no words or numbers.
    expect(html).toContain('<circle class="t-chart-circle" cx="750" cy="450" r="300"></circle>');
    expect(html).toContain(
      '<g class="t-chart-faint"><path class="t-chart-parallels" d="M490.2 300H1009.8M490.2 600H1009.8"></path><ellipse class="t-chart-meridian" cx="750" cy="450" rx="150" ry="300"></ellipse></g>',
    );
    expect(TICKS.match(/M/g)).toHaveLength(36);
    expect(TICKS.startsWith("M1050 450L1064 450M1045.4 502.1L1052.3 503.3")).toBe(true);
    expect(html).toContain('<path class="t-chart-gold" d="M0 720H1500M520 720L-40 610M520 720L-40 820M520 720L260 940M520 720L900 940M520 720L1540 900"></path>');
    expect(html).not.toContain("<text");
    // A frame through the corner marks.
    expect(html).toContain('<span class="t-chart-frame" aria-hidden="true"></span><svg class="t-chart-mark" data-at="top-left"');
    expect(css).toContain(".t-chart-frame {\n  position: absolute;\n  inset: calc(var(--mark-inset) + var(--mark-size) / 2);");
    expect([...html.matchAll(/<svg class="t-chart-mark" data-at="([a-z-]+)" viewBox="0 0 24 24" aria-hidden="true" focusable="false">/g)].map((match) => match[1])).toEqual([
      "top-left",
      "top-right",
      "bottom-left",
      "bottom-right",
    ]);
    // Without a photo, the lines alone on the page's colours; the plain look has none of it.
    expect(render({ ...chart, photo: null })).toContain('<div class="t-callouts-plate"><svg class="t-callouts-chart"');
    const plain = render(links);
    expect(plain).toContain('<section class="t-callouts">');
    for (const part of ["t-callouts-plate", "t-chart-mark", "t-chart-frame"]) expect(plain).not.toContain(part);
  });

  it("is a lighter photo and faint lines, the type ringed in the page's colour", () => {
    // The photo lighter and the lines faint, in the colour set's accent and second accent, the type ringed in the page's colour.
    expect(css).toMatch(/\.t-callouts-photo \{\n {2}position: absolute;\n {2}inset: 0;\n {2}width: 100%;\n {2}height: 100%;\n {2}object-fit: cover;\n {2}opacity: 0\.25;\n\}/);
    expect(css).toContain("--chart-ink: var(--accent);\n  --chart-gold: var(--color-second-accent, #c9973d);");
    expect(css).toContain('.t-callouts[data-look="chart"] :is(.t-callouts-name, .t-callout-label) {\n  -webkit-text-stroke: 0.08em var(--bg);\n  paint-order: stroke fill;\n}');
  });

  it("animated, draws its lines in as the page opens, then turns the globe, with a button to pause it", () => {
    const html = render({ ...chart, motion: true });
    expect(html).toContain('<section class="t-callouts" data-look="chart" data-motion="">');
    // Each line drawn as one length, and three meridians, resting where the turning starts from.
    expect(html).toContain('<circle class="t-chart-circle" cx="750" cy="450" r="300" pathLength="1"></circle>');
    expect([...html.matchAll(/<ellipse class="t-chart-meridian" data-turn="(\d)" cx="750" cy="450" rx="([\d.]+)" ry="300" pathLength="1">/g)].map((match) => [match[1], match[2]])).toEqual([
      ["0", "289.8"],
      ["1", "77.6"],
      ["2", "212.1"],
    ]);
    expect(TURNING.map(meridianWidth)).toEqual([289.8, 77.6, 212.1]);
    expect(html).toContain('<button type="button" class="t-chart-pause">Pause motion</button>');
    // Still, none of it; and only the chart look moves.
    expect(render(chart)).not.toMatch(/data-motion|pathLength|t-chart-pause/);
    expect(render({ ...links, motion: true })).not.toMatch(/data-motion|t-chart-pause/);
  });

  it("moves only for visitors who don't ask for less motion, holds each drawing only while it runs, and pauses the turning", () => {
    const motion = css.slice(css.indexOf("@media (prefers-reduced-motion: no-preference) {\n  .t-callouts[data-motion]"), css.indexOf("@keyframes chart-fade"));
    expect(motion).toContain(".t-callouts[data-motion] .t-chart-circle {\n    animation: chart-draw 1.4s ease-in-out 0.4s backwards;\n  }");
    expect(motion).not.toMatch(/forwards|both/);
    // Everything but the turning ends within 5 seconds (it ends by 3.1s), so only the turning needs the button.
    const once = [...motion.matchAll(/animation(?:-delay)?:\s*([^;]+);/g)].flatMap((match) => match[1]!.split(",")).filter((part) => !part.includes("infinite"));
    const times = (part: string) => [...part.matchAll(/(?<![-\d.])(\d*\.?\d+)s\b/g)].map((time) => parseFloat(time[1]!));
    const durations = once.filter((part) => /chart-/.test(part)).map((part) => times(part)[0]!);
    const delays = once.flatMap((part) => (/chart-/.test(part) ? times(part).slice(1) : times(part)));
    expect(durations.length).toBeGreaterThan(5);
    expect(Math.max(...durations) + Math.max(...delays)).toBeLessThanOrEqual(5);
    expect(motion).toContain("chart-turn 30s linear -2.5s infinite;");
    expect(motion).toContain(".t-callouts[data-motion][data-paused] .t-chart-meridian {\n    animation-play-state: running, paused;\n  }");
    expect(css).toContain("@media (prefers-reduced-motion: reduce) {\n  .t-chart-pause {\n    display: none;\n  }\n}");
    const pause = readFileSync(new URL("../src/blocks/components/ChartPause.tsx", import.meta.url), "utf8");
    expect(pause).toContain('section?.toggleAttribute("data-paused", paused);');
  });

  it("interactive, has the globe's three meridians to turn and the pointer's script, and reads a point's bearing and distance", () => {
    const html = render({ ...chart, interactive: true });
    expect(html).toContain('<section class="t-callouts" data-look="chart" data-interactive="">');
    expect(html.match(/<ellipse class="t-chart-meridian" data-turn="\d"/g)).toHaveLength(3);
    // Not animated: nothing to draw in, and no turning to pause.
    expect(html).not.toMatch(/pathLength|t-chart-pause/);
    expect(html).toContain('</svg><span hidden=""></span><svg class="t-callouts-leaders"');
    expect(render({ ...chart, interactive: true, motion: true })).toContain('data-motion="" data-interactive=""');
    expect(render({ ...links, interactive: true })).not.toContain("data-interactive");
    // North is up; distance in the globe's radii.
    expect(plotReadout(750, 150)).toBe("000° · 1.00");
    expect(plotReadout(1050, 450)).toBe("090° · 1.00");
    expect(plotReadout(1050, 750)).toBe("135° · 1.41");
    expect(plotReadout(600, 450)).toBe("270° · 0.50");
    // The rays meet where the pointer leads, along the horizon, within reach.
    expect(html).toContain(`<path class="t-chart-gold" d="${goldPath()}">`);
    expect(goldPath(800).startsWith("M0 720H1500M800 720L-40 610")).toBe(true);
    expect(VANISH_RANGE).toEqual([200, 1300]);
  });

  it("lets the script turn the globe when interactive, keeps the words' own clicks, and respects less motion and the pause", () => {
    expect(css).toContain(".t-callouts[data-motion][data-interactive] .t-chart-meridian {\n    animation-name: chart-draw;\n  }");
    expect(css).toContain(".t-callouts[data-interactive] {\n  cursor: crosshair;\n  touch-action: pan-y;\n}");
    const pointer = readFileSync(new URL("../src/blocks/components/ChartPointer.tsx", import.meta.url), "utf8");
    expect(pointer).toContain('if (turning && !drag && !lessMotion.matches && !section.hasAttribute("data-paused"))');
    expect(pointer).toContain('const OWN_CLICKS = "a, button, h1, p, .t-callout-card";');
    expect(pointer).toContain('if (event.pointerType === "touch") return;');
    // Put back as it was when the page lets go of it.
    expect(pointer).toContain('gold.setAttribute("d", goldPath());\n    };');
  });

  it("interactive, gives each link a place on the globe, on its own side, over or under the name", () => {
    const html = render({ ...chart, interactive: true });
    expect(html).toContain(
      '<g class="t-chart-places"><g class="t-chart-place" data-at="top-left"><circle class="t-chart-place-ring" cx="592.4" cy="249.3" r="9"></circle><circle class="t-chart-place-dot" cx="592.4" cy="249.3" r="3"></circle><text class="t-chart-place-name" x="610.4" y="249.3" dy="0.35em"></text></g><g class="t-chart-place" data-at="bottom-left" data-back="">',
    );
    expect([...html.matchAll(/<g class="t-chart-place" data-at="([a-z-]+)"( data-back="")?>/g)].map((match) => [match[1], !!match[2]])).toEqual([
      ["top-left", false],
      ["bottom-left", true],
      ["top-right", false],
      ["bottom-right", true],
    ]);
    // Only interactive: nothing moves them otherwise.
    expect(render({ ...chart, motion: true })).not.toContain("t-chart-place");
    // Turned to face the viewer, a place is on the globe's middle line, the shorter way round.
    expect(onGlobe(42, -45, turnToFace(-45, 0))).toEqual({ x: 750, y: 249.3, front: true });
    expect(turnToFace(-45, 0)).toBe(45);
    expect(turnToFace(135, 0)).toBe(-135);
    expect(turnToFace(45, 350)).toBe(-35);
    expect(onGlobe(-42, 135, 0).front).toBe(false);
  });

  it("turns the globe to the place of the link pointed at, or reached with the keyboard, and marks it", () => {
    const pointer = readFileSync(new URL("../src/blocks/components/ChartPointer.tsx", import.meta.url), "utf8");
    expect(pointer).toContain('section.addEventListener("pointerover", onOver);');
    expect(pointer).toContain('focused = link?.matches(":focus-visible") ? cornerOf(link) : null;');
    expect(pointer).toContain("const left = turnToFace(facing.lon, angle);");
    // At once for visitors who ask for less motion.
    expect(pointer).toContain("angle += lessMotion.matches || Math.abs(left) < 0.05 ? left : left * Math.min(1, seconds * 4);");
    expect(css).toContain(".t-chart-place[data-active] .t-chart-place-ring {\n  r: 15px;\n  stroke-width: 1.6;\n}");
    expect(css).toContain(".t-chart-place[data-back] {\n  opacity: 0.35;\n}");
  });

  it("runs each callout's line from its link to its place, following it round, once the script has drawn them", () => {
    const html = render({ ...chart, interactive: true });
    expect(html).toContain(
      '<svg class="t-callouts-leaders" viewBox="0 0 1500 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><path data-at="top-left" d=""></path><path data-at="bottom-left" d=""></path><path data-at="top-right" d=""></path><path data-at="bottom-right" d=""></path></svg>',
    );
    // Until then, and without the script, the lines to the name; and a phone has no lines.
    expect(html).toContain('<svg class="t-callout-line"');
    expect(css).toContain(".t-callouts[data-leading] .t-callout-line {\n  display: none;\n}");
    expect(css).toContain("@media (max-width: 700px) {\n  .t-callouts-leaders {\n    display: none;\n  }\n}");
    expect(css).toContain(".t-callouts-leaders path[data-back] {\n  opacity: 0.4;\n  stroke-dasharray: 3 5;\n}");
    const pointer = readFileSync(new URL("../src/blocks/components/ChartPointer.tsx", import.meta.url), "utf8");
    // From the outer corner of the callout's box, by its link, to the edge of the place's ring.
    expect(pointer).toContain('return new DOMPoint(at.endsWith("left") ? box.left : box.right, at.startsWith("top") ? box.top : box.bottom).matrixTransform(matrix);');
    expect(pointer).toContain("const d = leaderPath(starts[index] ?? null, end, place === facing ? RING_ACTIVE : RING, reaches[index] ?? 1);");
    // Stopping at the ring's edge (wider round the place pointed at), as far as it's drawn; none without a start or from inside the ring.
    expect([RING, RING_ACTIVE]).toEqual([9, 15]);
    expect(leaderPath({ x: 0, y: 0 }, { x: 100, y: 0 }, RING)).toBe("M0 0L91 0");
    expect(leaderPath({ x: 0, y: 0 }, { x: 100, y: 0 }, RING_ACTIVE, 0.5)).toBe("M0 0L42.5 0");
    expect(leaderPath(null, { x: 100, y: 0 }, RING)).toBe("");
    expect(leaderPath({ x: 95, y: 0 }, { x: 100, y: 0 }, RING)).toBe("");
    expect(pointer).toContain('section.toggleAttribute("data-leading", drawing && places.every((place) => place.line));');
  });

  it("with a journey, carries a clicked link on from its place into the next page, about a second in all", () => {
    const html = render({ ...chart, interactive: true, journey: "iris" });
    // Nothing on the page for it: the script plays it.
    expect(html).toBe(render({ ...chart, interactive: true }));
    expect(schema.blocks.callouts.fields.journey.options.map((option: { value: string }) => option.value)).toEqual(["", "iris", "dive", "sweep", "route", "tape", "load"]);
    for (const { out, in: arriving } of Object.values(TIMINGS)) expect(out + arriving).toBeGreaterThanOrEqual(750);
    for (const { out, in: arriving } of Object.values(TIMINGS)) expect(out + arriving).toBeLessThanOrEqual(900);
    expect([ease(0), ease(0.5), ease(1)]).toEqual([0, 0.5, 1]);
    // The iris opens until it reaches the farthest corner.
    expect(coverRadius(100, 100, 1000, 600)).toBeCloseTo(Math.hypot(900, 500));
    // The sweep's meridians read their longitudes across the screen.
    expect([longitudeAt(0, 1200), longitudeAt(600, 1200), longitudeAt(1200, 1200), longitudeAt(300, 1200)]).toEqual(["180°W", "0°", "180°E", "90°W"]);
    // The route runs from the place off its link's side.
    expect(routePoint({ x: 500, y: 300 }, "left", 1000, 600, 0)).toEqual({ x: 500, y: 300 });
    expect(routePoint({ x: 500, y: 300 }, "left", 1000, 600, 1).x).toBeLessThan(0);
    expect(routePoint({ x: 500, y: 300 }, "right", 1000, 600, 1).x).toBeGreaterThan(1000);
  });

  it("plays the journey in place of the site's page change, in the editor's Preview too, and not for less motion or a new tab", () => {
    const pointer = readFileSync(new URL("../src/blocks/components/ChartPointer.tsx", import.meta.url), "utf8");
    expect(pointer).toContain("if (!journey || !link || !section.contains(link) || swallowClick || lessMotion.matches) return;");
    expect(pointer).toContain("if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;");
    // Ahead of PageGlitch's listeners on the document, which leave a handled click be and miss a stopped page change.
    expect(pointer).toContain('window.addEventListener("click", onLinkClick, true);');
    expect(pointer).toContain("window.addEventListener(CANVAS_NAVIGATE, onNavigate, true);");
    expect(pointer).toMatch(/if \(!link \|\| detail\.to !== link\.url\.pathname[^\n]*\n\s*event\.preventDefault\(\);\n\s*event\.stopPropagation\(\);/);
    expect(pointer).toContain('if (editor() !== "preview") return;');
    const journey = readFileSync(new URL("../src/blocks/components/journey.ts", import.meta.url), "utf8");
    expect(journey).toContain("const opened = () => Promise.race([journey.change(), wait(PATIENCE)]);");
    expect(journey).toContain('if (typeof document.startViewTransition === "function") {');
    // The lines keep to a layer of their own, which only the script moves, over pages only the script moves.
    expect(css).toContain("view-transition-name: chart-journey;");
    expect(css).toContain("::view-transition-group(chart-journey),\n::view-transition-new(chart-journey) {\n  animation: none;\n}");
    expect(css).toContain(":root[data-journey]::view-transition-old(root),\n:root[data-journey]::view-transition-new(root) {\n  animation: none;\n  mix-blend-mode: normal;\n}");
    // It arrives at the link's section, which gets a crosshair for a moment, and the keyboard's focus.
    expect(journey).toContain("arrive(journey.target);");
    expect(journey).toContain("target.focus({ preventScroll: true });");
  });
});

describe("the name with callouts, scrolled through", () => {
  const preview = {
    ...links,
    topLeft: { ...links.topLeft, text: "BOAT's films and stories.", image: { src: "/images/film.webp", alt: "A still from a film" } },
    bottomLeft: { ...links.bottomLeft, text: "Limited drops." },
  };
  const scrolled = { ...preview, look: "chart", motion: true, interactive: true, journey: "iris", scroll: true };
  const pointer = readFileSync(new URL("../src/blocks/components/ChartPointer.tsx", import.meta.url), "utf8");

  it("is the landing as before unless asked, and only as an interactive chart", () => {
    const plain = render({ ...preview, look: "chart", interactive: true });
    expect(plain).not.toMatch(/data-scroll|t-callouts-stage|t-callout-card|t-callouts-hint/);
    expect(plain).toContain('<a class="t-callout-label" href="/boat/home-11">');
    expect(render({ ...scrolled, interactive: false })).not.toMatch(/data-scroll|t-callout-card/);
  });

  it("keeps the screen on a stage a screen longer for each link, the corner links going to their cards on the page", () => {
    const html = render(scrolled);
    expect(html).toContain(
      '<section class="t-callouts" data-look="chart" data-motion="" data-interactive="" data-scroll="cards" style="--stops:4"><div class="t-callouts-stage"><div class="t-callouts-plate">',
    );
    expect(html).toContain('<a class="t-callout-label" href="#callouts-1-top-left"><span data-se-field="topLeft.label">Newsstand</span></a>');
    expect(html).toContain('<a class="t-callout-label" href="#callouts-1-bottom-right">');
    expect(html).toMatch(/<\/section>$/);
    expect(css).toContain(".t-callouts[data-scroll] {\n  display: block;\n  place-items: normal;\n  width: 100%;\n  height: calc(100svh * (var(--stops, 4) + 1));");
    expect(css).toContain(".t-callouts-stage {\n  position: sticky;\n  top: 0;\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  place-items: center;\n  width: 100%;\n  height: 100svh;");
    // The full width whatever lays it out (not centred round the name, as a block's children can now be), and the name
    // fitted to the room inside the stage, not to its own box (which shrank with it, down to nothing).
    expect(css).toMatch(/\.t-callouts\[data-scroll\] \{\n {2}display: block;\n {2}place-items: normal;\n {2}width: 100%;/);
    const fitName = readFileSync(new URL("../src/blocks/components/FitName.tsx", import.meta.url), "utf8");
    expect(fitName).toContain("const frame = map?.parentElement;");
    expect(fitName).toContain("name.getBoundingClientRect().width, room());");
    expect(fitName).toContain("resized.observe(frame);");
  });

  it("has a card for each link, in their order, with its photo, name, line and an Open link to its page", () => {
    const html = render(scrolled);
    expect([...html.matchAll(/<li id="callouts-1-([a-z-]+)" class="t-callout-card"/g)].map((match) => match[1])).toEqual(["top-left", "bottom-left", "top-right", "bottom-right"]);
    expect(html).toContain(
      '<ol class="t-callout-cards"><li id="callouts-1-top-left" class="t-callout-card" data-at="top-left" tabindex="-1"><img class="t-callout-card-photo" src="/images/film.webp" alt="A still from a film" data-se-field="topLeft.image"/><p class="t-callout-card-count" aria-hidden="true">01 / 04</p><h2 class="t-callout-card-title" data-se-field="topLeft.label">Newsstand</h2><p class="t-callout-card-text" data-se-field="topLeft.text">BOAT&#x27;s films and stories.</p><a class="t-callout-open" href="/boat/home-11">Open<span class="t-hidden-label"> Newsstand</span><svg class="t-arrow"',
    );
    // No photo or line, none shown.
    expect(html).toContain(
      'data-at="top-right" tabindex="-1"><p class="t-callout-card-count" aria-hidden="true">03 / 04</p><h2 class="t-callout-card-title" data-se-field="topRight.label">Crew</h2><a class="t-callout-open" href="/bridge#team">',
    );
    expect(html).toContain('<p class="t-callouts-hint" aria-hidden="true">Scroll</p>');
    // On the far side of its place from its link, clear of the link and its line.
    expect(css).toContain('.t-callout-card[data-at$="left"] {\n  left: calc(50% + var(--card-gap));\n}');
    expect(css).toContain('.t-callout-card[data-at$="right"] {\n  right: calc(50% + var(--card-gap));\n}');
    // Out of the stage's grid (a second row would push the name above the globe's middle), and not in the pointer's way.
    expect(css).toContain(".t-callout-cards {\n  position: absolute;\n  inset: 0;\n  margin: 0;\n  padding: 0;\n  list-style: none;\n  pointer-events: none;\n}");
    // Shown as far as the script says, hidden until then; a Figma copy gets the first screen alone.
    expect(css).toMatch(/\.t-callout-card \{[^}]*opacity: var\(--shown, 0\);[^}]*pointer-events: none;/);
    expect(css).toContain(':root[data-se-mode="capture"] .t-callouts[data-scroll] {\n  height: auto;\n}');
    expect(css).toContain(':root[data-se-mode="capture"] .t-callout-card {\n  display: none;\n}');
  });

  it("turns the globe from where it was to each link's place in turn, lingering at each, and shows each card near its place", () => {
    const lons = PLACES.map(({ lon }) => lon);
    expect(scrollTurn(0, 30, lons)).toBe(30);
    expect([1, 2, 3, 4].map((stop) => scrollTurn(stop, 30, lons))).toEqual([45, 135, -45, -135]);
    // Halfway, halfway round (the shorter way), slow off one place and onto the next.
    expect(scrollTurn(1.5, 30, lons)).toBeCloseTo(90);
    expect(scrollTurn(1.1, 30, lons) - 45).toBeLessThan(90 * 0.1);
    // Past the last stop, it stays there.
    expect(scrollTurn(4, 30, lons)).toBe(-135);
    expect(cardShown(1, 1)).toBe(1);
    expect(cardShown(1.2, 1)).toBeCloseTo(1);
    expect(cardShown(1.35, 1)).toBeCloseTo(0.5);
    expect(cardShown(1.5, 1)).toBe(0);
    expect(cardShown(0, 1)).toBe(0);
    // Less motion: straight to the nearest place, its card all there.
    expect([0.4, 0.6, 1.4, 1.6].map((through) => scrollTurn(through, 30, lons, true))).toEqual([30, 45, 45, 135]);
    expect([0.4, 0.6, 1.4, 1.6].map((through) => cardShown(through, 1, true))).toEqual([0, 1, 1, 0]);
  });

  it("goes to a card from its corner link, or when it's tabbed to, and lets the scrolling turn the globe", () => {
    expect(pointer).toContain("} else if (scrolledIn && !bound) {\n        angle = scrollTurn(through, from, lons, lessMotion.matches);");
    // Before the journey's own click handler, and the editor's: a click on the link while editing picks it.
    expect(pointer.indexOf('window.addEventListener("click", onStopClick, true);')).toBeLessThan(pointer.indexOf('window.addEventListener("click", onLinkClick, true);'));
    expect(pointer).toContain('editor() === "edit" || event.defaultPrevented');
    expect(pointer).toContain("stops[index]!.card?.focus({ preventScroll: true });");
    expect(pointer).toContain("if (index >= 0 && stops[index]!.shown < 0.5) goToStop(index);");
    expect(pointer).toContain('behavior: lessMotion.matches ? "instant" : "smooth"');
  });

  it("shows one link at a time, with its lines and place, as its card shows; the first screen is the name alone", () => {
    expect(css).toContain(".t-callouts[data-scroll] :is(.t-callout, .t-chart-place, .t-callouts-leaders path) {\n  opacity: var(--shown, 0);\n  visibility: hidden;\n}");
    expect(css).toContain(".t-callouts[data-scroll] :is(.t-callout, .t-chart-place, .t-callouts-leaders path)[data-near] {\n  visibility: visible;\n}");
    expect(pointer).toContain('const parts = [card ? section.querySelector(`.t-callout[data-at="${at}"]`) : null, place.group, place.line].filter(styled);');
    expect(pointer).toContain('part.toggleAttribute("data-near", shown > 0);');
    // At the top, none of them.
    expect([1, 2, 3, 4].map((stop) => cardShown(0, stop))).toEqual([0, 0, 0, 0]);
    expect([1, 2, 3, 4].map((stop) => cardShown(2, stop))).toEqual([0, 1, 0, 0]);
  });
});

describe("the name with callouts, scrolled through to the sections", () => {
  const sections = {
    ...links,
    topLeft: { label: "Newsstand", href: "#cards-2-heading" },
    bottomLeft: { label: "Marketplace", href: "#marketplace-3-title" },
    topRight: { label: "Crew", href: "#cards-4-heading" },
    bottomRight: { label: "Contact", href: "#cta-5-heading" },
    look: "chart",
    motion: true,
    interactive: true,
    scroll: true,
    scrollTo: "sections",
  };
  const pointer = readFileSync(new URL("../src/blocks/components/ChartPointer.tsx", import.meta.url), "utf8");
  const pinnedScript = readFileSync(new URL("../src/blocks/components/pinned.ts", import.meta.url), "utf8");
  const charted = readFileSync(new URL("../src/blocks/components/charted.ts", import.meta.url), "utf8");

  it("is the first screen on a stage, with no cards, its corner links going to the sections themselves", () => {
    const html = render(sections);
    expect(html).toContain('<section class="t-callouts" data-look="chart" data-motion="" data-interactive="" data-scroll="sections" data-sections="full"><div class="t-callouts-stage">');
    expect(html).not.toMatch(/t-callout-card|--stops/);
    expect(html).toContain('<a class="t-callout-label" href="#cards-2-heading"><span data-se-field="topLeft.label">Newsstand</span></a>');
    expect(html).toContain('<a class="t-callout-label" href="#cta-5-heading">');
    expect(html).toContain('<p class="t-callouts-hint" aria-hidden="true">Scroll</p>');
    expect(html).toContain('<span class="t-callouts-sweep" aria-hidden="true"></span>');
    expect(render({ ...sections, sectionsLayout: "beside" })).toContain('data-scroll="sections" data-sections="beside"');
    // Cards unless asked, without the sweeping line (the plotting cursor keeps its own class).
    const cards = render({ ...sections, scrollTo: undefined });
    expect(cards).toContain('data-scroll="cards"');
    expect(cards).not.toMatch(/t-callouts-sweep|data-sections/);
  });

  it("holds the sections still over the chart, each filling the screen's middle or its half beside the globe", () => {
    expect(css).toContain('.t-callouts[data-scroll="sections"] .t-callouts-stage {\n  position: fixed;\n  inset: 0;\n  z-index: 0;\n  width: auto;\n  height: auto;\n  background: var(--bg);\n}');
    // As long as playing them takes, in screens.
    expect(css).toContain('.t-callouts[data-scroll="sections"][data-pinned] {\n  height: calc(var(--length, 1) * 100svh);\n}');
    // On the site (in <main>, and a footer after it) and in the editor's canvas (each block in a wrapper, no <main>).
    const held = ".t-site:has(.t-callouts[data-pinned]) :is(section, footer):is(main > *, [data-se-block] > *, .t-site > *)";
    expect(css).toContain(`${held}:not(.t-callouts) {\n  position: fixed;\n  top: 50%;\n  right: 0;\n  left: 0;\n  max-height: 100svh;\n  margin: 0;\n  overflow: hidden;\n  translate: 0 -50%;\n}`);
    expect(css).toContain(`${held}[data-beside="left"] {\n  right: 50%;\n}`);
    expect(css).toContain(`${held}[data-beside="right"] {\n  left: 50%;\n}`);
    // The globe (not the frame or the perspective lines) moves over to the other half.
    expect(css).toContain(
      '.t-callouts[data-sections="beside"] :is(.t-chart-circle, .t-chart-ticks, .t-chart-parallels, .t-chart-meridian, .t-chart-places) {\n  translate: var(--globe-shift, 0px) 0;\n}',
    );
    // No screen of chart between them down the page any more, and nothing held while editing, for less motion or in a Figma copy.
    expect(css).not.toContain("margin-top: 100svh");
    expect(pinnedScript).toContain('if (lessMotion.matches || mode === "edit" || mode === "capture") return;');
    expect(css).toContain(':root[data-se-mode="capture"] .t-callouts[data-scroll="sections"] .t-callouts-stage {\n  height: 100svh;\n}');
  });

  it("plays each section by scrolling: the chart alone while the globe turns, drawn in, held, a long list paged through, drawn out", () => {
    const { times, length } = sectionTimes([
      { pages: 1, last: false },
      { pages: 3, last: false },
      { pages: 1, last: true },
    ]);
    const [first, paged, last] = times as [Times, Times, Times];
    expect(first.gap).toBeCloseTo(STEPS.intro);
    expect(first.in).toBeCloseTo(1.3);
    expect(first.out).toBeCloseTo(2.8);
    expect(paged.gap).toBeCloseTo(3.6);
    expect(paged.swaps.map((at) => Math.round(at * 10) / 10)).toEqual([6.1, 7.6]);
    expect(paged.holds.map((at) => Math.round(at * 10) / 10)).toEqual([5.6, 7.1, 8.6]);
    expect(paged.out).toBeCloseTo(9.1);
    // The last (the footer) stays.
    expect(last.out).toBe(Infinity);
    expect(length).toBeCloseTo(12.4);
    expect(shownAt(0.5, first)).toEqual({ drawn: 0, page: 0, swap: 0 });
    expect(shownAt(1.8, first).drawn).toBeCloseTo(0.5);
    expect(shownAt(2.5, first)).toEqual({ drawn: 1, page: 0, swap: 0 });
    expect(shownAt(3.2, first).drawn).toBeCloseTo(0.5);
    expect(shownAt(4, first).drawn).toBe(0);
    expect(shownAt(6.6, paged)).toMatchObject({ drawn: 1, page: 0 });
    expect(shownAt(6.6, paged).swap).toBeCloseTo(0.5);
    expect(shownAt(7.3, paged)).toEqual({ drawn: 1, page: 1, swap: 0 });
    expect(shownAt(8.8, paged)).toEqual({ drawn: 1, page: 2, swap: 0 });
    expect(shownAt(9.5, paged)).toMatchObject({ page: 2 });
    expect(shownAt(9.5, paged).drawn).toBeCloseTo(0.5);
    expect(shownAt(20, last).drawn).toBe(1);
    // The globe turns to each stop over the middle of its section's screen of chart; a section with no link leaves it be.
    const stopsOf = [1, 2, null];
    expect(throughAt(0, times, stopsOf)).toBe(0);
    expect(throughAt(0.8, times, stopsOf)).toBeCloseTo(0.5);
    expect(throughAt(1.3, times, stopsOf)).toBe(1);
    expect(throughAt(4.1, times, stopsOf)).toBeCloseTo(1.5);
    expect(throughAt(11, times, stopsOf)).toBe(2);
    // Beside the globe, it moves over to make room, from one section's side to the next's, back to the middle.
    const sides = [1, -1, 0];
    expect(sideAt(0, times, sides)).toBe(0);
    expect(sideAt(0.8, times, sides)).toBeCloseTo(0.5);
    expect(sideAt(2, times, sides)).toBe(1);
    expect(sideAt(4.1, times, sides)).toBeCloseTo(0);
    expect(sideAt(5, times, sides)).toBe(-1);
    expect(sideAt(11, times, sides)).toBe(0);
  });

  it("lays a newsstand out again as its filters and pages show and hide its cards, paging through those it shows", () => {
    expect(pinnedScript).toContain("child instanceof HTMLLIElement && !child.hidden");
    expect(pinnedScript).toContain('filtered.observe(list, { subtree: true, attributes: true, attributeFilter: ["hidden"] });');
    // Its filters and menu written in with the rest.
    expect(pinnedScript).toContain(".t-button, .t-filters, .t-pages):not(.t-hidden-label)");
  });

  it("writes in the page showing, swapping pages the last first, and fits as many whole rows as the screen has room for", () => {
    const pageOf = [-1, 0, 0, 1, 1];
    expect(partsShown({ drawn: 1, page: 0, swap: 0 }, pageOf)).toEqual([1, 1, 1, 0, 0]);
    expect(partsShown({ drawn: 0, page: 0, swap: 0 }, pageOf)).toEqual([0, 0, 0, 0, 0]);
    expect(partsShown({ drawn: 1, page: 0, swap: 0.25 }, pageOf)).toEqual([1, 1, 0, 0, 0]);
    expect(partsShown({ drawn: 1, page: 0, swap: 0.75 }, pageOf)).toEqual([1, 0, 0, 1, 0]);
    expect(partsShown({ drawn: 1, page: 1, swap: 0 }, pageOf)).toEqual([1, 0, 0, 1, 1]);
    const rows = [
      { count: 3, bottom: 200 },
      { count: 3, bottom: 420 },
      { count: 3, bottom: 640 },
    ];
    expect(pageSize(rows, 500)).toBe(6);
    expect(pageSize(rows, 100)).toBe(3);
    // Measured whole (held, a section's at most the screen), each page's items stacked on the first's places.
    expect(pinnedScript).toContain("if (found && element.scrollHeight > room) {");
    expect(pinnedScript).toContain("if (index >= size) item.style.translate = `${Math.round(slot.left - own.left)}px ${Math.round(slot.top - own.top)}px`;");
    // Reached with the keyboard, or by a link to it on the page, it's scrolled to where it's held in full.
    expect(pinnedScript).toContain('if (shown.drawn < 1 || shown.swap > 0 || shown.page !== held.page) goTo(held.entry, held.page, "instant");');
    expect(pinnedScript).toContain('goTo(held.entry, held.page, lessMotion.matches ? "instant" : "smooth");');
    expect(pointer).toContain('if (pinned) window.addEventListener("click", pinned.onClick, true);');
  });

  it("stops at each linked section in the page's order; down the page, reaching it as it comes up the screen", () => {
    expect(pointer).toContain("const target = sectionId(link, section);");
    expect(pointer).toContain("return target ? stopAt(cornerOf(link), null, target) : [];");
    expect(pointer).toContain("compareDocumentPosition(sectionById(b.target)!) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1");
    expect(pointer).toContain("if (pinned?.holding()) return pinned.through();");
    expect(pointer).toContain("if (top < view) reached = index + (view - top) / (view / 2);");
    // Its links are plain links: only the cards' are taken over.
    expect(pointer).toContain('if (scroll !== "cards" || !stops.length ||');
  });

  it("draws each section in and out as the cartography is drawn: a sweeping line uncovers it and its parts are written in", () => {
    expect(plotted(0)).toEqual({ across: 0, down: 0, line: 1 });
    expect(plotted(0.15)).toEqual({ across: 1, down: 0, line: 1 });
    expect(plotted(0.325).down).toBeCloseTo(0.5);
    expect(plotted(0.5)).toEqual({ across: 1, down: 1, line: 1 });
    expect(plotted(0.55).line).toBeCloseTo(0.5);
    expect(plotted(1)).toEqual({ across: 1, down: 1, line: 0 });
    expect(partDrawn(0.3, 0, 5)).toBe(0);
    expect(partDrawn(0.6, 0, 5)).toBe(1);
    expect(partDrawn(0.6, 3, 5)).toBe(0);
    expect(partDrawn(1, 4, 5)).toBe(1);
    expect(css).toContain(':root:not([data-se-mode="edit"], [data-se-mode="capture"]) [data-drawing] {\n  clip-path: inset(0 0 var(--clip, 0px) 0);\n}');
    expect(css).toContain(':root:not([data-se-mode="edit"], [data-se-mode="capture"]) [data-drawing][data-faint] {\n  pointer-events: none;\n}');
    expect(css).toContain("clip-path: inset(-0.5em calc((1 - var(--part, 1)) * (100% + 1em) - 0.5em) -0.5em -0.5em);");
    expect(css).toMatch(
      /\.t-callouts-sweep \{[^}]*left: var\(--sweep-left, 0px\);\n {2}width: var\(--sweep-width, 100%\);[^}]*transform: translateY\(calc\(var\(--sweep-y, 0px\) - 0\.5px\)\) scaleX\(var\(--sweep-across, 0\)\);/,
    );
    // The plotting cursor's own picture keeps its class to itself.
    expect(css.match(/^\.t-callouts-plot \{/gm)).toHaveLength(1);
    expect(pinnedScript).toContain('set(entry.element, "--clip", `${Math.round(shown.drawn <= 0 ? box.height : drawing ? box.height * (1 - down) : 0)}px`);');
  });

  it("keeps the chart as the background of every section, their words in the page's colours over it", () => {
    const sections = ":is(section, footer):is(main > *, [data-se-block] > *, .t-site > *):not(.t-callouts)";
    // In the first side's text and accent colours whatever side it's on, quieter words included, and not outlined.
    expect(css).toContain(`.t-site:has(.t-callouts[data-scroll="sections"]) ${sections} {\n  --bg: var(--color-background, #ffffff);\n  --fg: var(--color-text, #111111);\n  --muted: var(--fg);`);
    expect(css).toMatch(/\.t-site > \*\):not\(\.t-callouts\) \{[^}]*--accent: var\(--color-accent, #111111\);[^}]*background: none;\n {2}color: var\(--fg\);\n\}/);
    expect(css).not.toMatch(/data-scroll="sections"\][^{]*\{[^}]*text-stroke/);
    // A band in the accent's colour or the dark one gives way to the chart.
    expect(css).toContain('.t-site:has(.t-callouts[data-scroll="sections"]) .t-cta .t-button-solid {\n  border-color: var(--accent);\n  background: var(--accent);\n  color: var(--on-accent);\n}');
    expect(css).toContain('.t-site:has(.t-callouts[data-scroll="sections"]) .t-footer {\n  --on-dark: var(--fg);\n  --on-dark-line: var(--line);\n  --dark-emblem-filter: var(--emblem-filter, none);');
    expect(css).toContain('.t-site:has(.t-callouts[data-scroll="sections"]) :is(.t-footer-half, .t-footer-bar) {\n  background: none;\n  color: var(--fg);\n}');
    // The name gives way all the way, after the name-alone screen's own rule.
    const name = css.indexOf('.t-callouts[data-scroll="sections"] :is(.t-callouts-name, .t-callouts-lead) {\n  opacity: calc(1 - var(--away, 0));\n}');
    expect(name).toBeGreaterThan(css.indexOf(".t-callouts[data-scroll] :is(.t-callouts-name, .t-callouts-lead) {"));
    expect(css).not.toContain("--covered");
  });

  it("shows no links: a line draws out from each section's heading to its place as the section's drawn in, and back", () => {
    // The corner links stay hidden (only a card's is shown with it); the place and its line show near their stop.
    expect(pointer).toContain('const parts = [card ? section.querySelector(`.t-callout[data-at="${at}"]`) : null, place.group, place.line].filter(styled);');
    // From the heading the link goes to (or the first in its section), at its words' nearest to the place, set off a little.
    expect(charted).toContain('return target?.matches(HEADINGS) ? target : (target?.closest("section, footer")?.querySelector<HTMLElement>(HEADINGS) ?? null);');
    expect(charted).toContain("range.selectNodeContents(element);");
    expect(HEADING_GAP).toBe(10);
    // Over the words: from under them; beside them: from their end, level with the place.
    expect(headingStart({ x: 100, y: 100 }, { x: 300, y: 140 }, { x: 200, y: 400 })).toEqual({ x: 200, y: 150 });
    expect(headingStart({ x: 100, y: 100 }, { x: 300, y: 140 }, { x: 600, y: 120 })).toEqual({ x: 310, y: 120 });
    // Not while its heading's off screen; to the place where the globe's moved aside to.
    expect(pointer).toContain("if (!box?.width || box.bottom < 0 || box.top > window.innerHeight) return null;");
    expect(pointer).toContain("const place = { x: positions[index]!.x + globeShift, y: positions[index]!.y };");
    expect(pointer).toContain("const end = { ...positions[index]!, x: positions[index]!.x + globeShift };");
    // Out from the heading once it's written, reaching the place as the section's drawn in full; back in as it's drawn out.
    expect([0, 0.5, 0.9, 1].map(leaderDrawn)).toEqual([0, 0, 1, 1]);
    expect(leaderDrawn(0.7)).toBeCloseTo(0.5);
    expect(pinnedScript).toContain("return entry && at >= 0 ? leaderDrawn(shownAt(at, entry.times).drawn) : 1;");
    expect(charted).toContain("const reach = (length - ring) * drawn;");
  });

  it("copies for Figma as the screens it plays: the name, then each section over its own chart, turned to its place", () => {
    // The stage, lying in the page in a copy, keeps the full width: the section's centring doesn't shrink it round the name.
    expect(css).toMatch(/\.t-callouts\[data-scroll\] \{\n {2}display: block;\n {2}place-items: normal;\n {2}width: 100%;/);
    // The sections lose their bands in a copy too, where they're straight in the site's wrapper (and a footer after <main> on the site).
    expect(css).toContain('.t-site:has(.t-callouts[data-scroll="sections"]) :is(section, footer):is(main > *, [data-se-block] > *, .t-site > *):not(.t-callouts) {\n  --bg:');
    expect(css).not.toContain(":is(main, [data-se-block], .t-site) >");
    // Only in a copy, each section after the name gets a copy of the chart behind it.
    expect(pointer).toContain('const charted = scroll === "sections" && document.documentElement.dataset.seMode === "capture" ? chartSections({ section, stops }) : null;');
    expect(pointer).toContain("charted?.();");
    // A screen at least, its words in the middle; beside the globe, on its half.
    expect(css).toContain(':root[data-se-mode="capture"] .t-site [data-charted] {\n  min-height: 100svh;\n  align-content: center;\n}');
    expect(css).toContain(':root[data-se-mode="capture"] .t-site [data-charted="left"] {\n  padding-right: 50%;\n}');
    expect(css).toContain(':root[data-se-mode="capture"] .t-site [data-charted="right"] {\n  padding-left: 50%;\n}');
    // Behind the words, in the chart's ink and frame, the picture a screen tall in the section's middle.
    expect(css).toMatch(/\.t-callouts-copy \{\n {2}--chart-ink: var\(--accent\);[^}]*position: absolute;\n {2}inset: 0;\n {2}z-index: -1;\n {2}overflow: hidden;/);
    expect(css).toContain(".t-callouts-copy > .t-callouts-plate {\n  inset: calc(50% - 50svh) 0 auto;\n  height: 100svh;\n}");
    // The globe turned as scrolling to each place leaves it: facing the viewer.
    expect(PLACES.map(({ lon }) => facing(lon))).toEqual([45, 135, 315, 225]);
    for (const { lat, lon } of PLACES) expect(onGlobe(lat, lon, facing(lon))).toMatchObject({ x: 750, front: true });
    expect(facing(0)).toBe(0);
    // Each its place alone, marked, the line from its heading drawn in full; the globe moved aside on the page's quarter.
    expect(charted).toContain('if (place.getAttribute("data-at") !== stop?.place.at) {');
    expect(charted).toContain('place.querySelector(".t-chart-place-ring")?.setAttribute("r", String(RING_ACTIVE));');
    expect(charted).toContain('copy.line.setAttribute("d", leaderPath(start, end, RING_ACTIVE));');
    expect(charted).toContain('const shift = copy.side ? Math.round((((copy.side === "left" ? 1 : -1) * window.innerWidth) / 4 / matrix.a) * 10) / 10 : 0;');
    expect(charted).toContain('const moved = [shift ? `translate(${shift} 0)` : "", own].filter(Boolean).join(" ");');
    // Taken away again after.
    expect(charted).toContain('element.removeAttribute("data-charted");');
  });

  it("tips the globe too, scrolled to the sections, north kept up, so each section's place comes to the same spot", () => {
    // Turned and tipped, every place on the spot facing the viewer, where the top links' places face it.
    for (const { lat, lon } of PLACES) expect(onGlobe(lat, lon, facing(lon), tiltToSpot(lat))).toEqual({ x: 750, y: 249.3, front: true });
    expect(PLACES.map(({ lat }) => tiltToSpot(lat))).toEqual([0, 84, 0, 84]);
    // Untipped, the globe as it was: upright meridians, straight parallels.
    expect(TURNING.map((degrees) => meridianShape(degrees))).toEqual(TURNING.map((degrees) => ({ rx: meridianWidth(degrees), turned: 0 })));
    expect(parallelsPath()).toBe("M490.2 300H1009.8M490.2 600H1009.8");
    expect(onGlobe(-42, 135, 0, 0)).toEqual(onGlobe(-42, 135, 0));
    // Tipped right over, seen from the pole: the meridians lines through the middle, the parallels rings round it.
    expect([0, 45, 90].map((degrees) => meridianShape(degrees, 90))).toEqual([
      { rx: 0, turned: -90 },
      { rx: 0, turned: -45 },
      { rx: 0, turned: 0 },
    ]);
    expect(parallelsPath(90)).toBe("M490.2 450A259.8 259.8 0 1 0 1009.8 450A259.8 259.8 0 1 0 490.2 450".repeat(2));
    // As the scrolling turns it: not at the top, tipped to each stop's place at it, halfway between halfway.
    const lats = PLACES.map(({ lat }) => lat);
    expect([0, 1, 2, 3, 4].map((stop) => scrollTilt(stop, lats))).toEqual([0, 0, 84, 0, 84]);
    expect(scrollTilt(2.5, lats)).toBeCloseTo(42);
    expect([0.4, 0.6, 1.4, 1.6].map((through) => scrollTilt(through, lats, true))).toEqual([0, 0, 0, 84]);
    // On the page to the sections only, turned with it; and in a Figma copy, each copy tipped to its place.
    expect(pointer).toContain('tilt = scroll === "sections" && scrolledIn ? scrollTilt(through, lats, lessMotion.matches) : 0;');
    expect(pointer).toContain("const { rx, turned } = meridianShape((TURNING[index] ?? 0) + angle, tilt);");
    expect(pointer).toContain('if (tilt !== drawn.tilt) parallels?.setAttribute("d", parallelsPath(tilt));');
    expect(pointer).toContain("angle = tilt = 0;");
    expect(charted).toContain("if (stop) [angle, tilt] = [facing(stop.place.lon), tiltToSpot(stop.place.lat)];");
    expect(charted).toContain('copy.querySelector(".t-chart-parallels")?.setAttribute("d", parallelsPath(tilt));');
  });
});
