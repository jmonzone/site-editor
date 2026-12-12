import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import Footer from "../src/blocks/components/Footer.js";
import Gate from "../src/blocks/components/Gate.js";
import Header from "../src/blocks/components/Header.js";
import Mosaic, { panelSlots } from "../src/blocks/components/Mosaic.js";
import Plain from "../src/blocks/components/Plain.js";
import Video from "../src/blocks/components/Video.js";
import Voyage, { SEA, swell, swellPath } from "../src/blocks/components/Voyage.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

// The header's side switch goes with the router; rendered here outside an app.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => "/boat" }));

const schema = defineSite({
  name: "Landings",
  site: { ...templateSite({ name: "Two sides", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const site = {
  emblem: { src: "/images/mark.webp", alt: "Mark" },
  social: [{ label: "Instagram", href: "https://instagram.com/x" }],
  footerNote: "© Two sides",
  sides: {
    a: { label: "BOAT", tagline: "Stories", href: "/boat", image: { src: "/images/a.webp", alt: "A" }, focus: "top", links: [] },
    b: { label: "BRIDGE", tagline: "Studio", href: "/bridge", image: { src: "/images/b.webp", alt: "B" }, focus: "center", links: [] },
  },
};

const render = (component: unknown, type: string, data: Record<string, unknown>) => {
  const content = normalizeContent(schema, { site, pages: { home: { blocks: [{ id: "x", type, data }] } } });
  const block = content.pages.home!.blocks[0]!;
  return { data: block.data, html: renderToStaticMarkup(createElement(component as never, { id: "x", data: block.data, site: content.site })) };
};

describe("the photo gate", () => {
  it("shows one photo with both sides over it, each side's own photo ready (hidden) for hover", () => {
    const { data, html } = render(Gate, "gate", { image: { src: "/images/one.webp", alt: "One photo" } });
    expect(data).toMatchObject({ height: "screen", swap: true, showLinks: false, focus: "center" });
    expect(html).toContain('<img class="t-gate-photo" src="/images/one.webp" alt="One photo"');
    expect(html).toContain('data-se-field="image"');
    expect(html).toContain('<img class="t-gate-photo" data-side="a" src="/images/a.webp" alt="" aria-hidden="true" style="object-position:50% 0%"/>');
    expect(html).toContain('data-side="b" src="/images/b.webp"');
    expect(html).toContain('<span class="t-gate-scrim" aria-hidden="true"></span>');
    expect(html).toMatch(/<a class="t-gate-link" href="\/boat"><span class="t-gate-name" data-se-field="site:sides.a.label">BOAT<\/span><\/a>.*<a class="t-gate-link" href="\/bridge"/);
    expect(data).toMatchObject({ lead: "", lowercase: false, titleSize: "large" });
    expect(html).not.toContain("t-gate-lead");
  });

  it("can list each side's pages under its name instead of its tagline, for a header with no menu", () => {
    const withPages = { ...site, sides: { ...site.sides, a: { ...site.sides.a, links: [{ label: "Films", href: "/boat/films" }] } } };
    const content = normalizeContent(schema, {
      site: withPages,
      pages: {
        home: {
          blocks: [
            { id: "h", type: "header", data: { menu: "none", overlay: true } },
            { id: "g", type: "gate", data: { image: { src: "/images/one.webp", alt: "" }, showTaglines: false, showLinks: true } },
          ],
        },
      },
    });
    const [header, gate] = content.pages.home!.blocks;
    const gateHtml = renderToStaticMarkup(createElement(Gate as never, { id: "g", data: gate!.data, site: content.site }));
    expect(gateHtml).not.toContain("t-gate-tagline");
    expect(gateHtml).toContain('<ul class="t-gate-pages"><li data-se-item="site:sides.a.links.0"><a href="/boat/films" data-se-field="label">Films</a></li></ul>');
    const headerHtml = renderToStaticMarkup(createElement(Header as never, { id: "h", data: header!.data, site: content.site }));
    expect(headerHtml).toContain("t-header-brand");
    expect(headerHtml).not.toContain("<nav");
    expect(headerHtml).not.toContain("t-header-mobile");
  });

  it("can read as a phrase: a lead-in over each name, in lowercase, at medium size", () => {
    const { html } = render(Gate, "gate", { image: { src: "/images/one.webp", alt: "" }, lead: "by way of", lowercase: true, titleSize: "medium" });
    expect(html).toContain('<section class="t-gate" data-height="screen" data-size="medium" data-lowercase="true"');
    expect(html).toContain('<a class="t-gate-link" href="/boat"><span class="t-gate-lead" data-se-field="lead">by way of</span> <span class="t-gate-name" data-se-field="site:sides.a.label">BOAT</span></a>');
  });

  it("shows the taglines unless asked not to", () => {
    const { data, html } = render(Gate, "gate", { image: { src: "/images/one.webp", alt: "" } });
    expect(data).toMatchObject({ showTaglines: true });
    expect(html).toContain('<p class="t-gate-tagline" data-se-field="site:sides.a.tagline">Stories</p>');
  });

  it("can keep the one photo throughout", () => {
    const { html } = render(Gate, "gate", { image: { src: "/images/one.webp", alt: "" }, swap: false });
    expect(html).not.toContain('class="t-gate-photo" data-side');
  });

  it("can be the whole landing, one screen, with the social links and the note along its bottom", () => {
    const plain = render(Gate, "gate", { image: { src: "/images/one.webp", alt: "" } });
    expect(plain.data).toMatchObject({ foot: false });
    expect(plain.html).not.toContain("data-foot");
    expect(plain.html).not.toContain("t-gate-foot");
    const { html } = render(Gate, "gate", { image: { src: "/images/one.webp", alt: "" }, foot: true });
    expect(html).toContain('<section class="t-gate" data-height="screen" data-size="large" data-foot="" aria-label="Choose a side">');
    expect(html).toMatch(
      /<\/div><footer class="t-gate-foot"><ul class="t-gate-social" aria-label="Elsewhere"><li data-se-item="site:social.0"><a href="https:\/\/instagram.com\/x" data-se-field="label">Instagram<\/a><\/li><\/ul><p class="t-gate-note" data-se-field="site:footerNote">© Two sides<\/p><\/footer><\/section>$/,
    );
  });

  it("can keep each side's pages in a drop menu by its name, closed until it's opened", () => {
    const withPages = { ...site, sides: { ...site.sides, b: { ...site.sides.b, links: [{ label: "Work", href: "/bridge/work" }, { label: "Team", href: "/bridge/team" }] } } };
    const content = normalizeContent(schema, {
      site: withPages,
      pages: { home: { blocks: [{ id: "g", type: "gate", data: { image: { src: "/images/one.webp", alt: "" }, showLinks: true, dropMenu: true, lead: "by way of" } }] } },
    });
    const gate = content.pages.home!.blocks[0]!;
    expect(normalizeContent(schema, { pages: { home: { blocks: [{ id: "g", type: "gate", data: {} }] } } }).pages.home!.blocks[0]!.data).toMatchObject({ dropMenu: false });
    const html = renderToStaticMarkup(createElement(Gate as never, { id: "g", data: gate.data, site: content.site }));
    // BRIDGE: the name still links home, the arrow beside it (named for what it opens), the menu hidden, with the editor's markers.
    expect(html).toMatch(
      /<div class="t-gate-choice" data-side="b"><div class="t-gate-menu"><h2 class="t-gate-title"><a class="t-gate-link" href="\/bridge"><span class="t-gate-lead" data-se-field="lead">by way of<\/span> <span class="t-gate-name" data-se-field="site:sides.b.label">BRIDGE<\/span><\/a><button type="button" class="t-gate-menu-button" aria-expanded="false" aria-controls="([^"]+)" aria-label="BRIDGE pages">/,
    );
    const controls = html.match(/aria-controls="([^"]+)"/)![1]!;
    expect(html).toContain(
      `<div id="${controls}" class="t-gate-menu-pop" hidden=""><ul class="t-gate-menu-list"><li data-se-item="site:sides.b.links.0"><a href="/bridge/work" data-se-field="label">Work</a></li><li data-se-item="site:sides.b.links.1"><a href="/bridge/team" data-se-field="label">Team</a></li></ul></div>`,
    );
    expect(html).not.toContain("t-gate-pages");
    // BOAT has no pages: just its name, as before.
    expect(html).toContain('<div class="t-gate-choice" data-side="a"><h2 class="t-gate-title"><a class="t-gate-link" href="/boat">');
  });

  it("fills exactly what the screen shows when it's one screen, under a deeper shade for the small type", () => {
    const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");
    expect(css).toContain(".t-gate[data-foot] {\n  --accent: #fff;\n  flex-direction: column;\n  align-items: center;\n  justify-content: flex-end;\n  min-height: calc(100svh - var(--float-room, 0px));\n}");
    expect(css).toContain(".t-site:has(.t-header-space, .t-header:not([data-overlay])) .t-gate[data-foot] {\n  min-height: calc(100svh - var(--header-height, 73px) - var(--float-room, 0px));\n}");
    expect(css).toContain("rgb(0 0 0 / 0.85), rgb(0 0 0 / 0.82) 160px, rgb(0 0 0 / 0.72) 320px, rgb(0 0 0 / 0) 640px");
    // Not tied to the page's own structure, so it shows in the editor too (its blocks are wrapped there).
    expect(css).not.toMatch(/main > \.t-gate/);
    // After the gate's own heights, so it wins over Tall.
    expect(css.indexOf(".t-gate[data-foot] {")).toBeGreaterThan(css.indexOf('.t-gate[data-height="tall"] {'));
  });
});

describe("the plain landing", () => {
  it("is the name, one line, a link to each side, then the email, social links and note", () => {
    const { html } = render(Plain, "plain", { line: "A studio in two cities.", contact: { label: "hello@example.com", href: "mailto:hello@example.com" } });
    expect(html).toContain('<p class="t-plain-line" data-se-field="line">A studio in two cities.</p>');
    expect(html).toContain('<a class="t-plain-link" href="/boat"><span data-se-field="site:sides.a.label">BOAT</span><svg class="t-arrow"');
    expect(html).toContain('<a class="t-plain-contact" href="mailto:hello@example.com"><span data-se-field="contact.label">hello@example.com</span></a>');
    expect(html).toContain(">Instagram</a>");
    expect(html).toContain("© Two sides");
  });

  it("leaves out the social links when asked, and the email when there's none", () => {
    const { html } = render(Plain, "plain", { showSocial: false, contact: null });
    expect(html).not.toContain("t-plain-social");
    expect(html).not.toContain("t-plain-contact");
  });
});

describe("the sailing intro", () => {
  it("draws three swell lines and puts the emblem on the front one, with the prompt as a button", () => {
    const { data, html } = render(Voyage, "voyage", {});
    expect(data).toMatchObject({ prompt: "Click or scroll", oncePerVisit: false });
    expect(html.match(/class="t-voyage-swell"/g)).toHaveLength(3);
    expect(html).toContain('<img class="t-voyage-emblem" src="/images/mark.webp" alt="" draggable="false" data-se-field="site:emblem"/>');
    expect(html).toContain('<button type="button" class="t-voyage-prompt" data-se-field="prompt">Click or scroll</button>');
    expect(html).not.toContain("data-phase");
    const top = (swell(SEA.width * 0.3, 0) / SEA.height) * 100;
    expect(html).toContain(`top:${top}%`);
  });

  it("has waves that move with time and calm down when it settles", () => {
    expect(swellPath(0, 2)).not.toBe(swellPath(1, 2));
    const range = (calm: number) => {
      const heights = Array.from({ length: 60 }, (_, i) => swell(i * 24, 0.5, 2, calm));
      return Math.max(...heights) - Math.min(...heights);
    };
    expect(range(0.25)).toBeCloseTo(range(1) / 4);
    expect(swell(300, 0, 0)).toBeLessThan(swell(300, 0, 2));
  });
});

describe("the switch floating at the bottom", () => {
  it("moves the sides switch out of the menu to its own nav after the header, in this side's colours", () => {
    const { data, html } = render(Header, "header", { side: "a", menu: "section", floatSwitch: true });
    expect(data).toMatchObject({ floatSwitch: true });
    const [header, after] = html.split("</header>");
    expect(header).not.toContain("t-switch");
    expect(header).toContain('<ul class="t-menu-pages">');
    expect(after).toMatch(/^<nav class="t-float-switch" aria-label="Sides" data-side="a"><ul class="t-switch"><li><a href="\/boat" aria-current="true"/);
  });

  it("can have a line right above it, such as by way of", () => {
    const { html } = render(Header, "header", { side: "b", menu: "section", floatSwitch: true, floatLead: "by way of" });
    expect(html).toContain('<nav class="t-float-switch" aria-label="Sides" data-side="b"><p class="t-float-lead" data-se-field="floatLead">by way of</p><ul class="t-switch">');
  });

  it("can be in the dark colours with the header, like the footer", () => {
    const { data, html } = render(Header, "header", { side: "a", menu: "pages", floatSwitch: true, dark: true });
    expect(data).toMatchObject({ dark: true });
    expect(html).toMatch(/<header class="t-header"[^>]* data-dark="true"/);
    expect(html).toContain('<nav class="t-float-switch" aria-label="Sides" data-dark="true" data-side="a">');
    expect(render(Header, "header", { floatSwitch: true }).html).not.toContain("data-dark");
  });

  it("stays in the menu unless asked", () => {
    const { html } = render(Header, "header", { menu: "section" });
    expect(html).not.toContain("t-float-switch");
    expect(html.split("</header>")[0]).toContain('<ul class="t-switch" aria-label="Sides">');
  });
});

describe("the footer's sides", () => {
  it("shows each side's name and tagline unless asked", () => {
    const { data, html } = render(Footer, "footer", {});
    expect(data).toMatchObject({ lead: "", showTaglines: true });
    expect(html).toContain('<a class="t-footer-head" href="/boat" data-se-field="site:sides.a.label">BOAT</a><p class="t-footer-tagline" data-se-field="site:sides.a.tagline">Stories</p>');
  });

  it("can put a lead-in over each name, such as by way of, and leave the taglines out", () => {
    const { html } = render(Footer, "footer", { lead: "by way of", showTaglines: false });
    expect(html).toContain('<a class="t-footer-head" href="/boat"><span class="t-footer-lead" data-se-field="lead">by way of</span> <span data-se-field="site:sides.a.label">BOAT</span></a><ul>');
    expect(html).toContain('<span data-se-field="site:sides.b.label">BRIDGE</span>');
    expect(html).not.toContain("t-footer-tagline");
  });
});

describe("the video player", () => {
  it("tells YouTube which site embeds it, so it doesn't show a black configuration error", () => {
    const { html } = render(Video, "video", { title: "Film", url: "https://www.youtube.com/watch?v=I2K7TVRL6Zw" });
    expect(html).toContain('<iframe src="https://www.youtube-nocookie.com/embed/I2K7TVRL6Zw?rel=0" title="Film" loading="lazy" referrerPolicy="strict-origin-when-cross-origin"');
  });
});

describe("the mosaic's side panels", () => {
  const stories = Array.from({ length: 9 }, (_, i) => ({ image: { src: `/images/${i}.webp`, alt: "" }, title: `Story ${i}` }));

  it("are off unless asked for", () => {
    const { data, html } = render(Mosaic, "mosaic", { items: stories });
    expect(data).toMatchObject({ panels: false, panelLead: "", panelLowercase: false });
    expect(html).not.toContain("t-mosaic-panel");
  });

  it("are tiles in rows of two: the first side's on the left near the top, the second's on the right further down", () => {
    // One wide then two: 1 | BOAT 2 | 3 | 4 5 | 6 | 7 BRIDGE | 8 | 9 (alone, so it takes the row).
    expect(panelSlots("wide-pairs", 9)).toEqual([1, 7]);
    expect(panelSlots("wide-pairs", 10)).toEqual([1, 10]);
    expect(panelSlots("wide-pairs", 7)).toEqual([1, 7]);
    expect(panelSlots("wide-pairs", 4)).toEqual([1, 4]);
    // Two by two: BOAT 1 | 2 3 | 4 5 | 6 BRIDGE.
    expect(panelSlots("pairs", 6)).toEqual([0, 6]);
    // All wide: after the first story, and last.
    expect(panelSlots("wide", 5)).toEqual([1, 5]);
    // Too few stories: in order, after them.
    expect(panelSlots("wide-pairs", 1)).toEqual([1, 1]);
    expect(panelSlots("wide-pairs", 0)).toEqual([0, 0]);
  });

  it("show each side's lead-in and name as one link home, its tagline and its pages, in its colours", () => {
    const withPages = { ...site, sides: { ...site.sides, b: { ...site.sides.b, links: [{ label: "Work", href: "/bridge#work" }] } } };
    const content = normalizeContent(schema, {
      site: withPages,
      pages: { home: { blocks: [{ id: "m", type: "mosaic", data: { heading: null, items: stories, panels: true, panelLead: "by way of", panelLowercase: true } }] } },
    });
    const block = content.pages.home!.blocks[0]!;
    const html = renderToStaticMarkup(createElement(Mosaic as never, { id: "m", data: block.data, site: content.site }));
    expect(html).toContain('data-panel-case="lower"');
    // BOAT on the left of the first row of two, BRIDGE on the right of the third: the pattern runs on through them.
    const order = [...html.matchAll(/class="t-mosaic-(item|panel)"(?: data-side="(a|b)")?/g)].map((m) => m[2] ?? "story");
    expect(order).toEqual(["story", "a", "story", "story", "story", "story", "story", "story", "b", "story", "story"]);
    expect(html).toContain(
      '<li class="t-mosaic-panel" data-side="a"><h2 class="t-mosaic-panel-title"><a class="t-stretch" href="/boat"><span class="t-mosaic-panel-lead" data-se-field="panelLead">by way of</span> <span class="t-mosaic-panel-name" data-se-field="site:sides.a.label">BOAT</span></a></h2><p class="t-mosaic-panel-tagline" data-se-field="site:sides.a.tagline">Stories</p></li>',
    );
    expect(html).toContain('<ul class="t-mosaic-panel-pages"><li data-se-item="site:sides.b.links.0"><a href="/bridge#work" data-se-field="label">Work</a></li></ul>');
  });
});
