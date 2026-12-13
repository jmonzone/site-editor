import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { latitudeAt, latitudeLabel, pageReadout, parallelTicks } from "../src/blocks/components/ChartPage.js";
import Video from "../src/blocks/components/Video.js";
import Layout from "../src/blocks/Layout.js";
import { templateBlocks, templatePageFields, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, prefetch: () => {} }), usePathname: () => "/" }));

const schema = defineSite({
  name: "Chart",
  site: { ...templateSite({ name: "Chart", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pageFields: { ...templatePageFields },
  pages: { home: { label: "Home", path: "/" } },
});

const content = (settings: Record<string, unknown>, data: Record<string, unknown> = {}) =>
  normalizeContent(schema, { pages: { home: { settings, blocks: [{ id: "video-1", type: "video", data }] } } });

const film = {
  heading: "Latest film",
  title: "STEADY + BOAT+BRIDGE “teenaqe lust and sins”",
  url: "https://www.youtube.com/watch?v=I2K7TVRL6Zw",
  caption: "“teenaqe lust and sins”, with STEADY",
  hero: true,
};

const hero = (data: Record<string, unknown>) => {
  const { pages, site } = content({}, data);
  return renderToStaticMarkup(createElement(Video as never, { id: "video-1", data: pages.home!.blocks[0]!.data, site }));
};

const layout = (settings: Record<string, unknown>) => {
  const { pages, site } = content(settings);
  return renderToStaticMarkup(createElement(Layout as never, { site, page: pages.home!.settings, children: null }));
};

const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");

describe("the chart over a film hero", () => {
  it("is off unless asked for, and then draws the landing's lines over the film, under the words, with its frame and marks", () => {
    expect(content({}, film).pages.home!.blocks[0]!.data).toMatchObject({ chart: false });
    expect(hero(film)).not.toMatch(/data-chart|t-callouts-chart/);
    const html = hero({ ...film, chart: true });
    expect(html).toContain('data-chart=""');
    expect(html).toContain('<span class="t-video-hero-shade" aria-hidden="true"></span><div class="t-hero-chart"><svg class="t-callouts-chart"');
    // Drawn in (each line one length), with the turning meridians, the frame and the four corner marks.
    expect(html).toContain('<path class="t-chart-gold" d="M0 720H1500');
    expect(html.match(/<ellipse class="t-chart-meridian" data-turn="\d"[^>]*pathLength="1"/g)).toHaveLength(3);
    expect(html).toContain('<span class="t-chart-frame" aria-hidden="true"></span>');
    expect(html.match(/<svg class="t-chart-mark"/g)).toHaveLength(4);
    // Before the words, so they lie over it.
    expect(html.indexOf("t-hero-chart")).toBeLessThan(html.indexOf("t-video-hero-body"));
  });

  it("moves only for visitors who don't ask for less motion, stops with the pause button, and keeps clear of the header", () => {
    const motion = css.slice(css.indexOf(":is(.t-video-hero, .t-statement, .t-cover)[data-chart] .t-chart-frame {\n    animation"));
    expect(css.lastIndexOf("@media (prefers-reduced-motion: no-preference) {", css.indexOf(":is(.t-video-hero, .t-statement, .t-cover)[data-chart] .t-chart-frame {\n    animation"))).toBeGreaterThan(
      css.indexOf("/* A hero with the chart over it"),
    );
    expect(motion).toContain(":is(.t-video-hero, .t-statement, .t-cover)[data-chart]:is([data-held], [data-paused]) .t-chart-meridian {\n    animation-play-state: running, paused;\n  }");
    expect(css).toContain(".t-site:has(.t-header[data-overlay]) :is(.t-video-hero, .t-statement[data-hero])[data-chart] {\n  --chart-top: var(--header-height, 0px);\n}");
    const source = readFileSync(new URL("../src/blocks/components/VideoHero.tsx", import.meta.url), "utf8");
    // The pause button shows whenever something moves, the globe included, and says so.
    expect(source).toContain("{pause && (shown || (chart && moving)) && (");
    expect(source).toContain('{chart ? (paused ? "Play motion" : "Pause motion")');
    const follow = readFileSync(new URL("../src/blocks/components/ChartFollow.tsx", import.meta.url), "utf8");
    expect(follow).toContain('if (event.pointerType === "touch") return;');
    expect(follow).toContain("lessMotion.matches ? target");
  });
});

describe("the chart carried on over a page", () => {
  it("is a page setting, off unless asked for", () => {
    expect(content({}).pages.home!.settings).toMatchObject({ chart: false });
    expect(layout({})).not.toContain("t-page-chart");
    // Its lines are measured from the page in the browser: on the server, an empty layer after the sections.
    expect(layout({ chart: true })).toContain('<div class="t-page-chart" aria-hidden="true"></div></div>');
  });

  it("reads the page as a chart: latitude down the page, longitude across the screen", () => {
    expect([latitudeAt(0, 4000), latitudeAt(2000, 4000), latitudeAt(4000, 4000), latitudeAt(1000, 4000), latitudeAt(-20, 4000)]).toEqual([90, 0, -90, 45, 90]);
    expect([latitudeLabel(36), latitudeLabel(0), latitudeLabel(-12)]).toEqual(["36°N", "0°", "12°S"]);
    expect(pageReadout(1000, 4000, 300, 1200)).toBe("45°N · 90°W");
    // Graduated every 10° across a section, longer every 30°.
    const ticks = parallelTicks(720).split("M").filter(Boolean);
    expect(ticks).toHaveLength(35);
    expect(ticks[0]).toBe("20 0V4");
    expect(ticks[2]).toBe("60 0V8");
  });

  it("draws each parallel in once as it comes into view, at once where it shouldn't move, and keeps the cursor readable on any colour", () => {
    const page = readFileSync(new URL("../src/blocks/components/ChartPage.tsx", import.meta.url), "utf8");
    expect(page).toContain('if (mode === "edit" || mode === "capture" || window.matchMedia("(prefers-reduced-motion: reduce)").matches');
    expect(page).toContain('if (event.pointerType === "touch") return;');
    expect(css).toContain("@media (prefers-reduced-motion: no-preference) {\n  .t-page-parallel:not([data-drawn]) {\n    visibility: hidden;\n  }");
    expect(css).toContain("  stroke: #fff;\n  stroke-width: 1;\n  mix-blend-mode: difference;\n}");
    // Under the header (z-index 10), over the sections.
    expect(css).toContain(".t-page-chart {\n  position: absolute;\n  top: 0;\n  left: 0;\n  z-index: 2;");
  });
});
