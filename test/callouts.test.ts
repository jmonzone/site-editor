import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Callouts from "../src/blocks/components/Callouts.js";
import { goldPath, meridianWidth, onGlobe, plotReadout, TICKS, TURNING, turnToFace, VANISH_RANGE } from "../src/blocks/components/Chart.js";
import { fitSize } from "../src/blocks/components/FitName.js";
import { anchoredX, anchorFor, textStrokeOf } from "../src/client/canvas/svg.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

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
    expect(pointer).toContain('const OWN_CLICKS = "a, button, h1, p";');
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
    expect(pointer).toContain("const ring = place === facing ? RING_ACTIVE : RING;");
    expect(pointer).toContain('section.toggleAttribute("data-leading", drawing && places.every((place) => place.line));');
  });
});
