import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Statement from "../src/blocks/components/Statement.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

const schema = defineSite({
  name: "Statement",
  site: { ...templateSite({ name: "Statement", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const render = (data: Record<string, unknown>) => {
  const content = normalizeContent(schema, { pages: { home: { blocks: [{ id: "statement-1", type: "statement", data }] } } });
  const block = content.pages.home!.blocks[0]!;
  return { data: block.data, html: renderToStaticMarkup(createElement(Statement as never, { id: "statement-1", data: block.data, site: content.site })) };
};

const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");

describe("a statement", () => {
  it("is labelled by its eyebrow, as the section's heading, and is plain unless given a photo or made the hero", () => {
    const { data, html } = render({ eyebrow: "About us", text: "Photography, video production and design." });
    expect(data).toMatchObject({ background: { src: "", alt: "" }, hero: false });
    expect(html).toContain(
      '<section class="t-statement" aria-labelledby="statement-1-heading"><div class="t-wrap"><h2 id="statement-1-heading" class="t-kicker" data-se-field="eyebrow">About us</h2>',
    );
    expect(html).not.toMatch(/data-backdrop|data-hero|<img/);
    expect(render({ text: "No eyebrow." }).html).toContain('<section class="t-statement"><div class="t-wrap"><p class="t-statement-text"');
  });

  it("as a hero over a photo: the photo darkened behind white words, filling the first screen under a header over it", () => {
    const { html } = render({
      eyebrow: "About us",
      text: "Photography, video production and design.",
      button: { label: "Work with us", href: "mailto:hello@example.com" },
      background: { src: "/images/still.webp", alt: "A still" },
      hero: true,
    });
    expect(html).toContain('<section class="t-statement" data-backdrop="" data-hero="" aria-labelledby="statement-1-heading">');
    // Decorative: screen readers skip the photo.
    expect(html).toContain(
      '<img class="t-statement-backdrop" src="/images/still.webp" alt="" aria-hidden="true" draggable="false" data-se-field="background"/><span class="t-statement-shade" aria-hidden="true"></span><div class="t-wrap">',
    );
    expect(css).toContain(".t-statement > :is(.t-statement-backdrop, .t-statement-shade) {\n  --photo-shade: 0.6;");
    expect(css).toContain(".t-statement[data-backdrop] > .t-wrap {\n  --accent: #fff;\n  --accent-text: #fff;\n  --on-accent: #000;\n  color: #fff;\n}");
    // Not tied to <main> (which the editor's canvas doesn't have), so it holds in Preview too.
    expect(css).toContain(".t-site:has(.t-header[data-overlay]):not(:has(.t-header-space)) .t-statement[data-hero] {\n  min-height: calc(100svh - var(--float-room, 0px));");
  });

  it("can make its eyebrow the page's heading, as on a page-not-found page", () => {
    const { data, html } = render({ eyebrow: "Page not found", text: "We've no chart for this address.", pageHeading: true });
    expect(data).toMatchObject({ pageHeading: true });
    expect(html).toContain(
      '<section class="t-statement" aria-labelledby="statement-1-heading"><div class="t-wrap"><h1 id="statement-1-heading" class="t-kicker" data-se-field="eyebrow">Page not found</h1>',
    );
    expect(render({ eyebrow: "About us", text: "Words." }).data).toMatchObject({ pageHeading: false });
  });

  it("can have the cartography landing's chart behind the words, drawn in and turning, with a button to pause it", () => {
    const plain = render({ eyebrow: "About us", text: "Words.", hero: true }).html;
    expect(plain).not.toMatch(/data-chart|t-hero-chart|t-chart-pause/);
    const { data, html } = render({ eyebrow: "About us", text: "Words.", background: { src: "/images/still.webp", alt: "" }, hero: true, chart: true });
    expect(data).toMatchObject({ chart: true });
    expect(html).toContain('<section class="t-statement" data-backdrop="" data-hero="" data-chart="" aria-labelledby="statement-1-heading">');
    // Over the photo and its shade, under the words.
    expect(html).toContain('<span class="t-statement-shade" aria-hidden="true"></span><div class="t-hero-chart"><svg class="t-callouts-chart"');
    expect(html.match(/<ellipse class="t-chart-meridian" data-turn="\d"[^>]*pathLength="1"/g)).toHaveLength(3);
    expect(html.match(/<svg class="t-chart-mark"/g)).toHaveLength(4);
    expect(html.indexOf("t-hero-chart")).toBeLessThan(html.indexOf('<div class="t-wrap">'));
    expect(html).toContain('<button type="button" class="t-chart-pause">Pause motion</button></section>');
    const pause = readFileSync(new URL("../src/blocks/components/ChartPause.tsx", import.meta.url), "utf8");
    expect(pause).toContain('const section = button.current?.closest("section");');
    expect(css).toContain(".t-statement[data-chart]:not([data-backdrop]) {\n  --chart-ink: var(--accent);\n}");
  });
});
