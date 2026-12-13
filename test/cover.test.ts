import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Cover from "../src/blocks/components/Cover.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

const schema = defineSite({
  name: "Cover",
  site: { ...templateSite({ name: "Cover", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const render = (data: Record<string, unknown>) => {
  const content = normalizeContent(schema, { pages: { home: { blocks: [{ id: "cover-1", type: "cover", data }] } } });
  const block = content.pages.home!.blocks[0]!;
  return { data: block.data, html: renderToStaticMarkup(createElement(Cover as never, { id: "cover-1", data: block.data, site: content.site })) };
};

const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");
const story = { title: "Lust and Sins", href: "/films/lust-and-sins", image: { src: "/still.webp", alt: "A still" } };

describe("a cover story", () => {
  it("has no chart unless asked", () => {
    const { data, html } = render({ ...story, layout: "overlay" });
    expect(data).toMatchObject({ chart: false });
    expect(html).not.toMatch(/data-chart|t-hero-chart|t-chart-pause/);
  });

  it("draws the chart over its photo, under the words, with a pause button, when the words are over the photo", () => {
    const { html } = render({ ...story, layout: "overlay", chart: true });
    expect(html).toContain('<section class="t-cover" data-layout="overlay" data-chart=""><div class="t-cover-media">');
    expect(html.indexOf("t-cover-media")).toBeLessThan(html.indexOf('<div class="t-hero-chart">'));
    expect(html.indexOf('<div class="t-hero-chart">')).toBeLessThan(html.indexOf("t-cover-body"));
    expect(html).toContain('<svg class="t-callouts-chart"');
    expect(html).toMatch(/<button type="button" class="t-chart-pause"[^>]*>[^<]*<\/button><\/section>$/);
    // Over the story's link, which covers the whole section.
    expect(css).toContain(".t-cover[data-chart] .t-chart-pause {\n  right: calc(var(--mark-inset) + var(--mark-size) + 12px);\n  left: auto;\n  z-index: 2;");
    expect(css).toContain(".t-stretch::after {");
  });

  it("leaves the chart out beside the photo", () => {
    expect(render({ ...story, layout: "split", chart: true }).html).not.toMatch(/data-chart|t-hero-chart|t-chart-pause/);
  });
});
