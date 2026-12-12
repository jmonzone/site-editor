import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import Header from "../src/blocks/components/Header.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => "/boat" }));

const schema = defineSite({
  name: "Two sides",
  site: { ...templateSite({ name: "Two sides", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const site = {
  name: "BOAT+BRIDGE",
  emblem: { src: "/images/emblem.png", alt: "" },
  sides: {
    a: { label: "BOAT", href: "/boat", links: [{ label: "Films", href: "/boat#films" }] },
    b: { label: "BRIDGE", href: "/bridge", links: [{ label: "Work", href: "/bridge#work" }] },
  },
};

const header = (data: Record<string, unknown>) => {
  const content = normalizeContent(schema, { site, pages: { home: { blocks: [{ id: "h", type: "header", data }] } } });
  return renderToStaticMarkup(createElement(Header as never, { id: "h", data: content.pages.home!.blocks[0]!.data, site: content.site }));
};

const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");

describe("the header's drop-down menu", () => {
  it("keeps the name as the link home, with an arrow beside it that opens the menu, closed at first", () => {
    const html = header({ menu: "drop", floatLead: "by way of" });
    expect(html).toContain('data-menu="drop"');
    const open = html.match(
      /<nav class="t-header-drop-menu" aria-label="Main" data-from="arrow"><a class="t-header-brand" href="\/"><span class="t-brand ">.*?<\/a><button type="button" class="t-header-drop-button" aria-expanded="false" aria-controls="([^"]+)" aria-label="Menu"><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><\/button><div id="([^"]+)" class="t-header-drop" hidden="">/,
    );
    expect(open).not.toBeNull();
    expect(open![1]).toBe(open![2]);
    expect(html).toContain('<span class="t-brand-name" data-se-field="site:name">BOAT+BRIDGE</span>');
  });

  it('lists each side\'s pages in its own column, under its name linking to its home page, "by way of" over it', () => {
    const html = header({ menu: "drop", floatLead: "by way of" });
    expect(html).toContain(
      '<div class="t-header-drop-side" data-type="a"><a class="t-header-drop-head" href="/boat"><span class="t-header-drop-lead" data-se-field="floatLead">by way of</span> <span class="t-header-drop-name" data-se-field="site:sides.a.label">BOAT</span></a><ul class="t-header-drop-pages"><li data-se-item="site:sides.a.links.0"><a href="/boat#films" data-se-field="label">Films</a></li></ul></div>',
    );
    expect(html).toContain(
      '<a class="t-header-drop-head" href="/bridge"><span class="t-header-drop-lead" data-se-field="floatLead">by way of</span> <span class="t-header-drop-name" data-se-field="site:sides.b.label">BRIDGE</span></a>',
    );
    // Without the line, just the names.
    expect(header({ menu: "drop", floatLead: "" })).toContain('<a class="t-header-drop-head" href="/boat"><span class="t-header-drop-name"');
  });

  it("is the only menu: no other menu, Menu button or floating switch", () => {
    const html = header({ menu: "drop", floatSwitch: true, floatLead: "by way of" });
    expect(html).not.toContain("t-header-nav");
    expect(html).not.toContain("t-header-mobile");
    expect(html).not.toContain("t-float-switch");
    expect(html).not.toContain("t-switch");
    // Other menus keep the name as it was, with no arrow.
    const sides = header({ menu: "sides" });
    expect(sides).toContain('<a class="t-header-brand" href="/">');
    expect(sides).not.toContain("t-header-drop");
  });

  it("hangs the arrow off the centred name, and opens the card in the side's colours, hidden until pressed", () => {
    expect(css).toContain('.t-header:is([data-layout="center"], [data-layout="big"]) .t-header-drop-button {\n  margin-right: calc(-6px - var(--drop-button));\n}');
    expect(css).toMatch(/\.t-header-drop \{\n {2}position: absolute;[^}]*grid-template-columns: 1fr 1fr;[^}]*background: var\(--bg\);[^}]*color: var\(--fg\);[^}]*text-transform: none;/);
    expect(css).toContain(".t-header-drop[hidden] {\n  display: none;\n}");
    // Over a photo, the arrow takes the tone measured under it, as the name does.
    const tone = readFileSync(new URL("../src/blocks/components/HeaderTone.tsx", import.meta.url), "utf8");
    expect(tone).toContain('const PARTS = ".t-header-brand, .t-header-drop-button, ');
  });
});

describe("the header's drop-down from the name itself", () => {
  it("makes the whole name the button, an arrow after it, opening the same card, and leaves out the home link", () => {
    const html = header({ menu: "dropName", floatLead: "by way of" });
    expect(html).toContain('data-menu="dropName"');
    const open = html.match(
      /<nav class="t-header-drop-menu" aria-label="Main" data-from="name"><button type="button" class="t-header-brand t-header-drop-trigger" aria-expanded="false" aria-controls="([^"]+)" aria-label="BOAT\+BRIDGE menu"><span class="t-brand "><img class="t-brand-emblem" src="\/images\/emblem.png" alt="" data-se-field="site:emblem"\/><span class="t-brand-name" data-se-field="site:name">BOAT\+BRIDGE<\/span><\/span><svg class="t-header-drop-chevron"[^>]*aria-hidden="true"[^>]*>.*?<\/svg><\/button><div id="([^"]+)" class="t-header-drop" hidden="">/,
    );
    expect(open).not.toBeNull();
    expect(open![1]).toBe(open![2]);
    expect(html).not.toContain('<a class="t-header-brand"');
    expect(html).not.toContain("t-header-drop-button");
    expect(html).toContain('<span class="t-header-drop-lead" data-se-field="floatLead">by way of</span> <span class="t-header-drop-name" data-se-field="site:sides.b.label">BRIDGE</span>');
    expect(html).not.toContain("t-header-nav");
    expect(html).not.toContain("t-float-switch");
    // The arrow beside the name is the other way in.
    expect(header({ menu: "drop" })).toContain('data-from="arrow"');
  });

  it("sizes the arrow with the name, hangs it off the centred name, and turns it while open", () => {
    expect(css).toContain('.t-header[data-layout="big"] .t-header-drop-trigger {\n  font-size: clamp(22px, 3.6vw, 56px);\n}');
    expect(css).toContain('.t-header:is([data-layout="center"], [data-layout="big"]) .t-header-drop-trigger .t-header-drop-chevron {\n  margin-right: calc(-0.25em - var(--chevron));\n}');
    expect(css).toContain(".t-header-drop-menu[data-open] .t-header-drop-chevron {\n  transform: rotate(180deg);\n}");
  });
});
