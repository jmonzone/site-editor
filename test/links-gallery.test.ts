import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Gallery from "../src/blocks/components/Gallery.js";
import { stepPhoto } from "../src/blocks/components/GalleryViewer.js";
import Links from "../src/blocks/components/Links.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

const schema = defineSite({
  name: "Films",
  site: { ...templateSite({ name: "Films", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const social = [
  { label: "Instagram", href: "https://www.instagram.com/example/" },
  { label: "YouTube", href: "https://www.youtube.com/@example" },
];

const render = (type: "links" | "gallery", data: Record<string, unknown>) => {
  const content = normalizeContent(schema, { site: { social }, pages: { home: { blocks: [{ id: `${type}-1`, type, data }] } } });
  const block = content.pages.home!.blocks[0]!;
  const component = type === "links" ? Links : Gallery;
  return { data: block.data, html: renderToStaticMarkup(createElement(component as never, { id: `${type}-1`, data: block.data, site: content.site })) };
};

const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");

describe("links", () => {
  it("are big, in the same window, and only the block's own, unless asked otherwise", () => {
    const { data, html } = render("links", { items: [{ label: "Blog", href: "/blog" }] });
    expect(data).toMatchObject({ style: "big", social: false, newWindow: false });
    expect(html).toContain('<a class="t-links-item" href="/blog"><span class="t-links-label" data-se-field="label">Blog</span><svg class="t-arrow"');
    expect(html).not.toMatch(/data-style|target=|Instagram/);
  });

  it("as a compact list for a film's channels: its own links, one to come, then the site's, each opening a new window", () => {
    const { html } = render("links", {
      heading: "Links",
      style: "compact",
      newWindow: true,
      social: true,
      items: [
        { label: "YouTube", text: "The film", href: "https://www.youtube.com/watch?v=x" },
        { label: "STEADY", text: "With", href: "" },
      ],
    });
    expect(html).toContain('<nav class="t-links" data-style="compact" aria-label="Links">');
    expect(html).toContain(
      '<a class="t-links-item" href="https://www.youtube.com/watch?v=x" target="_blank" rel="noopener noreferrer"><span class="t-links-label" data-se-field="label">YouTube</span><span class="t-links-text" data-se-field="text">The film</span><span class="t-hidden-label"> (opens in a new window)</span><svg class="t-arrow t-arrow-out"',
    );
    // Not a link until it has somewhere to go.
    expect(html).toContain(
      '<span class="t-links-item" data-pending=""><span class="t-links-label" data-se-field="label">STEADY</span><span class="t-links-text" data-se-field="text">With</span><span class="t-links-soon">Link to come</span></span>',
    );
    expect(html).not.toContain('href=""');
    // The site's, after the block's own, in step with Site settings.
    expect(html.indexOf("STEADY")).toBeLessThan(html.indexOf("Instagram"));
    expect(html).toContain(
      '<li data-social=""><a class="t-links-item" href="https://www.instagram.com/example/" target="_blank" rel="noopener noreferrer"><span class="t-links-label">Instagram</span><span class="t-links-text">Films</span>',
    );
    expect(css).toContain('.t-links[data-style="compact"] .t-links-item > :is(.t-arrow, .t-links-soon) {\n  grid-column: 3;\n}');
  });
});

describe("a gallery", () => {
  const images = [
    { src: "/a.webp", alt: "Scene 1: the camera on the tracks" },
    { src: "", alt: "" },
    { src: "/b.webp", alt: "Scene 2: under the train" },
  ];

  it("is photos under a heading if it has one, as before otherwise", () => {
    const plain = render("gallery", { images }).html;
    expect(plain).toContain('aria-label="Photos"');
    expect(plain).not.toMatch(/t-gallery-open|<dialog|<h2/);
    const headed = render("gallery", { heading: "Behind the scenes", images }).html;
    expect(headed).toContain('aria-labelledby="gallery-1-heading"');
    expect(headed).toContain('<div class="t-wrap"><div class="t-section-head"><h2 id="gallery-1-heading" class="t-section-title" data-se-field="heading">Behind the scenes</h2></div></div>');
  });

  it("opens each photo larger, counting only the photos there are, and goes round them all", () => {
    const { data, html } = render("gallery", { heading: "Behind the scenes", enlarge: true, images });
    expect(data).toMatchObject({ enlarge: true });
    expect(html).toContain(
      '<button type="button" class="t-gallery-open" data-photo="0" aria-haspopup="dialog"><span class="t-hidden-label">Open larger: </span><img class="t-gallery-photo" src="/a.webp" alt="Scene 1: the camera on the tracks"',
    );
    expect(html).toContain('data-photo="1" aria-haspopup="dialog"><span class="t-hidden-label">Open larger: </span><img class="t-gallery-photo" src="/b.webp"');
    // The empty one stays a placeholder, not a button.
    expect(html).toContain('<span class="t-photo-empty t-gallery-photo" aria-hidden="true"></span>');
    expect(html).toContain('<dialog class="t-gallery-dialog" aria-label="Behind the scenes">');
    expect([stepPhoto(0, -1, 24), stepPhoto(23, 1, 24), stepPhoto(5, 1, 24)]).toEqual([23, 0, 6]);
    const viewer = readFileSync(new URL("../src/blocks/components/GalleryViewer.tsx", import.meta.url), "utf8");
    // Not while editing, where a click picks the photo.
    expect(viewer).toContain('document.documentElement.dataset.seMode === "edit") return;');
    expect(viewer).toContain('if (event.key === "ArrowLeft") go(-1);');
  });
});
