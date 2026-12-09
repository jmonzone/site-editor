import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import Header from "../src/blocks/components/Header.js";
import { coverRadius } from "../src/blocks/components/SideToggle.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => "/boat" }));

const schema = defineSite({
  name: "Two sides",
  site: { ...templateSite({ name: "Two sides", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const content = normalizeContent(schema, {
  site: {
    sides: {
      a: { label: "BOAT", href: "/boat", links: [{ label: "Films", href: "/boat#films" }] },
      b: { label: "BRIDGE", href: "/bridge", links: [{ label: "Work", href: "/bridge#work" }] },
    },
  },
  pages: { home: { blocks: [{ id: "h", type: "header", data: {} }] } },
});

const header = (data: Record<string, unknown>) => {
  const normalized = normalizeContent(schema, { ...content, pages: { home: { blocks: [{ id: "h", type: "header", data }] } } });
  return renderToStaticMarkup(createElement(Header as never, { id: "h", data: normalized.pages.home!.blocks[0]!.data, site: normalized.site }));
};

describe("the header's side toggle", () => {
  it("is off unless a header turns it on", () => {
    expect(content.pages.home!.blocks[0]!.data).toMatchObject({ toggle: "off" });
    const html = header({ menu: "section" });
    expect(html).not.toContain("t-side-toggle");
    expect(html).toContain('class="t-switch"');
  });

  it("sits at the header's side, the track linking to the other, and replaces the menu's switch", () => {
    const html = header({ side: "b", menu: "section", toggle: "side" });
    expect(html).toContain('data-toggle="side"');
    expect(html).toContain('<div class="t-side-toggle" role="group" aria-label="Sides" data-at="b">');
    expect(html).toMatch(/<a class="t-side-toggle-name" href="\/bridge" aria-current="true" data-se-field="site:sides.b.label">BRIDGE<\/a>/);
    expect(html).toContain('<a class="t-side-toggle-track" href="/boat" aria-hidden="true" tabindex="-1">');
    expect(html).not.toContain("t-switch");
    expect(html).toContain('href="/bridge#work"');
  });

  it("waits in the middle on a page of neither side, with nothing current", () => {
    const html = header({ side: "b", menu: "sides", toggle: "neither" });
    expect(html).toContain('data-at="neither"');
    expect(html).toContain('<span class="t-side-toggle-track" aria-hidden="true">');
    expect(html).not.toContain('class="t-side-toggle-name" href="/boat" aria-current');
    expect(html).not.toContain('class="t-side-toggle-name" href="/bridge" aria-current');
  });

  it("wipes with a circle big enough to cover the screen from the knob", () => {
    expect(coverRadius(0, 0, 300, 400)).toBe(500);
    expect(coverRadius(250, 30, 300, 400)).toBeCloseTo(Math.hypot(250, 370));
  });
});

describe("the header over a photo", () => {
  it("puts a dark scrim behind its text, and only then", () => {
    expect(header({ overlay: true })).toContain('<span class="t-header-scrim" aria-hidden="true"></span>');
    expect(header({ overlay: false })).not.toContain("t-header-scrim");
  });
});
