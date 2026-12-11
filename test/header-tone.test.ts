import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Header from "../src/blocks/components/Header.js";
import { crowds } from "../src/blocks/components/HeaderFit.js";
import { chooseTone, imagePoint, luminance, shadedLuminance } from "../src/blocks/components/HeaderTone.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

/** The header's client markers: the fit check, the tone over a photo, the stick at the top. */
const markers = (html: string) => html.split('<span hidden=""></span>').length - 1;

describe("header text over a photo", () => {
  it("measures luminance the WCAG way", () => {
    expect(luminance(255, 255, 255)).toBeCloseTo(1);
    expect(luminance(0, 0, 0)).toBe(0);
    expect(luminance(119, 119, 119)).toBeCloseTo(0.184, 2);
  });

  it("is white on a dark photo and black on a light one", () => {
    expect(chooseTone(Array(18).fill(luminance(30, 30, 40)))).toBe("light");
    expect(chooseTone(Array(18).fill(luminance(235, 230, 220)))).toBe("dark");
    expect(chooseTone([])).toBeNull();
  });

  it("goes by where it's hardest to read, not a few odd specks", () => {
    const sky = luminance(220, 225, 235);
    const dark = luminance(20, 20, 20);
    // Mostly bright sky with a dark speck: black.
    expect(chooseTone([...Array(17).fill(sky), dark])).toBe("dark");
    // Half deep shadow, half mid-grey: white still reads on the grey, black would vanish in the shadow.
    expect(chooseTone([...Array(9).fill(dark), ...Array(9).fill(luminance(120, 120, 120))])).toBe("light");
  });

  it("reads a photo as it shows under a shade, so a light one darkened takes white text", () => {
    expect(shadedLuminance(255, 255, 255, 0)).toBeCloseTo(1);
    expect(shadedLuminance(255, 255, 255, 0.6)).toBeCloseTo(luminance(102, 102, 102));
    expect(chooseTone([shadedLuminance(235, 225, 205, 0)])).toBe("dark");
    expect(chooseTone([shadedLuminance(235, 225, 205, 0.6)])).toBe("light");
    const tone = readFileSync(new URL("../src/blocks/components/HeaderTone.tsx", import.meta.url), "utf8");
    expect(tone).toContain('parseFloat(style.getPropertyValue("--photo-shade")) || 0');
  });

  it("finds the photo's pixel under a point with object-fit cover and object-position", () => {
    const box = { left: 0, top: 0, width: 1000, height: 500 };
    // A square photo covering a 2:1 box is scaled to 1000×1000, centred: the top of the box is a quarter down it.
    expect(imagePoint({ x: 500, y: 0 }, box, { width: 100, height: 100 }, "cover", "50% 50%")).toEqual({ u: 0.5, v: 0.25 });
    // Focused on the top, the top of the box is the top of the photo.
    expect(imagePoint({ x: 0, y: 0 }, box, { width: 100, height: 100 }, "cover", "50% 0%")).toEqual({ u: 0, v: 0 });
    // Contained, the bands beside it aren't the photo.
    expect(imagePoint({ x: 100, y: 250 }, box, { width: 100, height: 100 }, "contain", "50% 50%")).toBeNull();
    expect(imagePoint({ x: 500, y: 250 }, box, { width: 100, height: 100 }, "fill", "50% 50%")).toEqual({ u: 0.5, v: 0.5 });
  });

  it("is measured only for headers over a photo", () => {
    const schema = defineSite({
      name: "Tone",
      site: { ...templateSite({ name: "Two sides", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
      blocks: { ...templateBlocks },
      pages: { home: { label: "Home", path: "/" } },
    });
    const render = (overlay: boolean) => {
      const content = normalizeContent(schema, { site: {}, pages: { home: { blocks: [{ id: "h", type: "header", data: { overlay } }] } } });
      const block = content.pages.home!.blocks[0]!;
      return renderToStaticMarkup(createElement(Header as never, { id: "h", data: block.data, site: content.site }));
    };
    // The fit check's marker always; the tone's only over a photo.
    expect(markers(render(true))).toBe(2);
    expect(markers(render(false))).toBe(1);
  });

  it("keeps its line underneath unless it's turned off", () => {
    const schema = defineSite({
      name: "Line",
      site: { ...templateSite({ name: "Two sides", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
      blocks: { ...templateBlocks },
      pages: { home: { label: "Home", path: "/" } },
    });
    const render = (data: Record<string, unknown>) => {
      const content = normalizeContent(schema, { site: {}, pages: { home: { blocks: [{ id: "h", type: "header", data }] } } });
      const block = content.pages.home!.blocks[0]!;
      return { data: block.data, html: renderToStaticMarkup(createElement(Header as never, { id: "h", data: block.data, site: content.site })) };
    };
    expect(render({}).data).toMatchObject({ line: true });
    expect(render({}).html).not.toContain("data-line");
    expect(render({ overlay: true, line: false }).html).toMatch(/<header class="t-header"[^>]* data-line="none"/);
  });

  it("can stay at the top, marked as it scrolls only over a photo", () => {
    const schema = defineSite({
      name: "Sticky",
      site: { ...templateSite({ name: "Two sides", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
      blocks: { ...templateBlocks },
      pages: { home: { label: "Home", path: "/" } },
    });
    const render = (data: Record<string, unknown>) => {
      const content = normalizeContent(schema, { site: {}, pages: { home: { blocks: [{ id: "h", type: "header", data }] } } });
      const block = content.pages.home!.blocks[0]!;
      return { data: block.data, html: renderToStaticMarkup(createElement(Header as never, { id: "h", data: block.data, site: content.site })) };
    };
    expect(render({}).data).toMatchObject({ sticky: false });
    expect(render({}).html).not.toContain("data-sticky");
    const plain = render({ sticky: true }).html;
    expect(plain).toMatch(/<header class="t-header"[^>]* data-sticky="true"/);
    expect(markers(plain)).toBe(1);
    // Over a photo: the tone marker and the scroll marker, after the fit check's.
    expect(render({ sticky: true, overlay: true }).html).toContain('<span hidden=""></span><span hidden=""></span><span hidden=""></span></header>');
  });

  it("holds the place of a big name that stays at the top over no photo, so it can shrink without moving the page", () => {
    const schema = defineSite({
      name: "Space",
      site: { ...templateSite({ name: "Two sides", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
      blocks: { ...templateBlocks },
      pages: { home: { label: "Home", path: "/" } },
    });
    const html = (data: Record<string, unknown>) => {
      const content = normalizeContent(schema, { site: {}, pages: { home: { blocks: [{ id: "h", type: "header", data }] } } });
      return renderToStaticMarkup(createElement(Header as never, { id: "h", data: content.pages.home!.blocks[0]!.data, site: content.site }));
    };
    expect(html({ sticky: true, layout: "big" })).toContain('<span hidden=""></span></header><div class="t-header-space" aria-hidden="true"></div>');
    expect(html({ sticky: true, layout: "big", overlay: true })).not.toContain("t-header-space");
    expect(html({ sticky: true, layout: "center" })).not.toContain("t-header-space");
    expect(html({ layout: "big" })).not.toContain("t-header-space");
  });

  it("can be clear until the page scrolls, measured like one over a photo but holding its place", () => {
    const schema = defineSite({
      name: "Clear",
      site: { ...templateSite({ name: "Two sides", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
      blocks: { ...templateBlocks },
      pages: { home: { label: "Home", path: "/" } },
    });
    const html = (data: Record<string, unknown>) => {
      const content = normalizeContent(schema, { site: {}, pages: { home: { blocks: [{ id: "h", type: "header", data }] } } });
      return renderToStaticMarkup(createElement(Header as never, { id: "h", data: content.pages.home!.blocks[0]!.data, site: content.site }));
    };
    const clear = html({ sticky: true, clearTop: true });
    expect(clear).toMatch(/<header class="t-header"[^>]* data-overlay="true" data-sticky="true"/);
    expect(clear).toContain('<span hidden=""></span><span hidden=""></span></header><div class="t-header-space" aria-hidden="true"></div>');
    // Only for a header that stays at the top.
    expect(html({ clearTop: true })).not.toContain("data-overlay");
  });

  it("can list each side's pages without the names, and wait until past the first section", () => {
    const schema = defineSite({
      name: "Later",
      site: { ...templateSite({ name: "Two sides", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
      blocks: { ...templateBlocks },
      pages: { home: { label: "Home", path: "/" } },
    });
    const render = (data: Record<string, unknown>) => {
      const content = normalizeContent(schema, { site: {}, pages: { home: { blocks: [{ id: "h", type: "header", data }] } } });
      const block = content.pages.home!.blocks[0]!;
      return { data: block.data, html: renderToStaticMarkup(createElement(Header as never, { id: "h", data: block.data, site: content.site })) };
    };
    const pages = render({ menu: "pages", layout: "big" }).html;
    const desktop = pages.slice(pages.indexOf('<nav class="t-header-nav"'), pages.indexOf("</nav>"));
    expect(desktop).not.toContain("t-menu-label");
    expect(desktop).toMatch(/<li class="t-menu-group" data-type="a"><ul class="t-menu-pages" aria-label="[^"]+">/);
    // The phone menu keeps the names.
    expect(pages.slice(pages.indexOf('<details class="t-header-mobile"'))).toContain("t-menu-label");
    expect(render({}).data).toMatchObject({ menuLater: false });
    // Only with a header that stays at the top, and a menu to wait.
    expect(render({ menu: "pages", menuLater: true }).html).not.toContain("data-menu-later");
    expect(render({ menu: "none", sticky: true, menuLater: true }).html).not.toContain("data-menu-later");
    const later = render({ menu: "pages", sticky: true, menuLater: true }).html;
    expect(later).toMatch(/<header class="t-header"[^>]* data-sticky="true" data-menu-later="true"/);
    expect(later).toContain('<span hidden=""></span></header>');
  });
});

describe("the name in the middle", () => {
  it("still links home under the menu row that spans it", () => {
    const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");
    const rule = (selector: string) => css.slice(css.indexOf(`${selector} {`), css.indexOf("}", css.indexOf(`${selector} {`)));
    expect(rule('.t-header:is([data-layout="center"], [data-layout="big"]) .t-menu')).toContain("pointer-events: none");
    expect(css).toContain('.t-header:is([data-layout="center"], [data-layout="big"]) .t-menu-group {\n  pointer-events: auto;');
  });
});

describe("the header's links or its Menu button", () => {
  const box = (left: number, right: number, top = 0, bottom = 20) => ({ left, right, top, bottom });

  it("has the links crowd the name when they come within the gap of it on the same line", () => {
    const name = box(400, 600);
    expect(crowds(box(100, 300), name)).toBe(false);
    expect(crowds(box(100, 380), name)).toBe(true);
    expect(crowds(box(620, 800), name)).toBe(true);
    expect(crowds(box(640, 800), name)).toBe(false);
    // On another line (such as under the name) they don't.
    expect(crowds(box(380, 620, 40, 60), name)).toBe(false);
  });

  it("checks whenever the header has a menu, with the Menu button on narrow screens until then", () => {
    const schema = defineSite({
      name: "Fit",
      site: { ...templateSite({ name: "Two sides", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
      blocks: { ...templateBlocks },
      pages: { home: { label: "Home", path: "/" } },
    });
    const render = (data: Record<string, unknown>) => {
      const content = normalizeContent(schema, { site: {}, pages: { home: { blocks: [{ id: "h", type: "header", data }] } } });
      const block = content.pages.home!.blocks[0]!;
      return renderToStaticMarkup(createElement(Header as never, { id: "h", data: block.data, site: content.site }));
    };
    expect(markers(render({}))).toBe(1);
    expect(markers(render({ menu: "none" }))).toBe(0);
    const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");
    expect(css).toContain('.t-header[data-fit="menu"] .t-header-nav {\n  display: none;');
    expect(css).toContain("@media (max-width: 960px) {\n  .t-header:not([data-fit]) .t-header-nav {\n    display: none;");
  });
});
