import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Cards, { indexNumber, kickersOf } from "../src/blocks/components/Cards.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

const schema = defineSite({
  name: "Cards",
  site: { ...templateSite({ name: "Cards", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const render = (data: Record<string, unknown>) => {
  const content = normalizeContent(schema, { pages: { home: { blocks: [{ id: "cards-1", type: "cards", data }] } } });
  const block = content.pages.home!.blocks[0]!;
  return renderToStaticMarkup(createElement(Cards as never, { id: "cards-1", data: block.data, site: content.site }));
};

const items = [
  { image: { src: "/images/film.webp", alt: "A still" }, kicker: "Film", title: "teenaqe lust and sins", text: "A film with STEADY.", meta: "STEADY", href: "https://youtu.be/x" },
  { image: { src: "/images/cap.webp", alt: "A cap" }, kicker: "Collab", title: "5 Panel Roll Cap", text: null, meta: null, href: null },
  { image: { src: "/images/look.webp", alt: "A look" }, kicker: "Film ", title: "Air Max Day", text: null, meta: "Prosper", href: null },
];
const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");

describe("cards as a numbered index", () => {
  it("numbers each card on one line: [ 001 ] title [ K ] details, with its photo for hover, under the column names", () => {
    const html = render({ heading: null, layout: "numbered", items });
    expect(html).toContain('<section class="t-cards" data-style="story" data-layout="numbered"');
    expect(html).toContain('<div class="t-index-head" aria-hidden="true"><span>[ 003 ]</span><span>Title</span><span>[ K ]</span><span>With</span></div>');
    expect(html).toContain(
      '<li class="t-index-row" data-se-item="items.0"><span class="t-index-no" aria-hidden="true">[ 001 ]</span><span class="t-index-title"><a class="t-stretch" href="https://youtu.be/x" data-se-field="title">teenaqe lust and sins</a></span><span class="t-index-kind"><span aria-hidden="true">[ F ]</span><span class="t-hidden-label" data-se-field="kicker">Film</span></span><span class="t-index-meta" data-se-field="meta">STEADY</span><img class="t-index-photo" src="/images/film.webp" alt="A still" data-se-field="image"/></li>',
    );
    // No link: the title as text; no details: an empty column.
    expect(html).toContain('<span class="t-index-title"><span data-se-field="title">5 Panel Roll Cap</span></span>');
    expect(html).toContain('<span class="t-index-meta"></span>');
    expect(html).not.toContain("t-cards-list");
    expect(indexNumber(12)).toBe("012");
  });

  it("names its columns by the cards' kind", () => {
    expect(render({ layout: "numbered", style: "project", items })).toContain("<span>Project</span><span>[ K ]</span><span>Client</span>");
    expect(render({ layout: "numbered", style: "person", items })).toContain("<span>Name</span><span>[ K ]</span><span>Role</span>");
  });

  it("turns the line pointed at into a bar in the accent colour, with its photo, and hides the photo on a phone over .t-site img", () => {
    expect(css).toContain(".t-index-row:is(:hover, :focus-within) {\n  background: var(--accent);\n  color: var(--bg);\n}");
    expect(css).toContain(".t-index-row:is(:hover, :focus-within) .t-index-photo {\n  opacity: 1;\n}");
    expect(css).toContain(".t-index-row a:focus-visible {\n  outline-color: var(--bg);\n}");
    expect(css).toContain("  .t-cards .t-index-photo,\n  .t-cards .t-index-card {\n    display: none;\n  }");
  });
});

describe("a numbered index showing the whole card on hover", () => {
  it("shows the photo by default, or the newsstand's card, its text read with the line", () => {
    const photo = render({ heading: null, more: null, layout: "numbered", items });
    expect(photo).toContain('<img class="t-index-photo"');
    expect(photo).not.toContain("t-index-card");
    expect(photo).not.toContain("data-half");
    const html = render({ heading: null, more: null, layout: "numbered", preview: "card", items });
    expect(html).not.toContain("t-index-photo");
    expect(html).toContain(
      '<span class="t-index-meta" data-se-field="meta">STEADY</span><span class="t-hidden-label" data-se-field="text">A film with STEADY.</span><span class="t-index-card" aria-hidden="true"><span class="t-card-media"><img class="t-card-photo" src="/images/film.webp" alt="A still" data-se-field="image"/></span><span class="t-index-card-body"><span class="t-kicker">Film</span><span class="t-card-title">teenaqe lust and sins</span><span class="t-card-text">A film with STEADY.</span></span></span></li>',
    );
    // Down from the first half's lines, up from the second's.
    expect(html).toContain('<li class="t-index-row" data-half="top" data-se-item="items.0">');
    expect(html).toContain('<li class="t-index-row" data-half="top" data-se-item="items.1">');
    expect(html).toContain('<li class="t-index-row" data-half="bottom" data-se-item="items.2">');
  });

  it("sets the card in its own type over the index's monospace capitals, and hides it on a phone", () => {
    expect(css).toMatch(/\.t-index-card \{[^}]*background: var\(--bg\);\n {2}color: var\(--fg\);[^}]*font-family: var\(--font-body\);[^}]*text-transform: none;/);
    expect(css).toContain("  .t-cards .t-index-photo,\n  .t-cards .t-index-card {\n    display: none;\n  }");
  });
});

describe("cards as a newsstand", () => {
  it("is the grid, each card tagged with its kicker, under a filter for each kicker (once, in order)", () => {
    expect(kickersOf(items)).toEqual(["Film", "Collab"]);
    const html = render({ heading: "From our world.", layout: "newsstand", items });
    expect(html).toContain('data-layout="newsstand"');
    expect(html).toContain(
      '<div class="t-filters" role="group" aria-label="Show"><button type="button" class="t-filter" aria-pressed="true">All</button><button type="button" class="t-filter" aria-pressed="false">Film</button><button type="button" class="t-filter" aria-pressed="false">Collab</button><span class="t-hidden-label" role="status"></span></div><ul class="t-cards-list">',
    );
    expect(html).toContain('<li class="t-card" data-kind="Film" data-se-item="items.0">');
    expect(html).toContain('<li class="t-card" data-kind="Film" data-se-item="items.2">');
    // A filtered-out card is hidden, though cards are flex.
    expect(css).toContain(".t-cards .t-card[hidden] {\n  display: none;\n}");
  });

  it("shows two rows of cards a page, with a menu of pages under them when there are more", () => {
    const many = Array.from({ length: 8 }, (_, index) => ({ ...items[index % 3]!, title: `Card ${index + 1}` }));
    const html = render({ layout: "newsstand", columns: "3", items: many });
    // The first page shows to begin with (as on the server's page, in the editor and in a Figma copy), the rest hidden.
    expect(html).toContain('<li class="t-card" data-kind="Collab" data-se-item="items.4">');
    expect(html).toContain('<li class="t-card" data-kind="Film" data-se-item="items.5">');
    expect(html).toContain('<li class="t-card" data-kind="Collab" hidden="" data-se-item="items.7">');
    expect(html.match(/<li class="t-card"[^>]* hidden=""/g)).toHaveLength(2);
    // Under the grid: Previous (off on the first page), the pages' numbers, the first current, Next, and a status.
    expect(html).toMatch(
      /<\/ul><nav class="t-pages" aria-label="Pages"><button type="button" class="t-page t-page-step" aria-disabled="true"><svg class="t-arrow"[^]*?<\/svg><span>Previous<\/span><\/button>/,
    );
    expect(html).toContain('<button type="button" class="t-page" aria-label="Page 1" aria-current="page">1</button><button type="button" class="t-page" aria-label="Page 2">2</button>');
    expect(html).toMatch(
      /<button type="button" class="t-page t-page-step" aria-disabled="false"><span>Next<\/span><svg class="t-arrow"[^]*?<\/svg><\/button><span class="t-hidden-label" role="status"><\/span><\/nav>/,
    );
    // As many rows as asked, or all the cards on one; nor a menu when they fit.
    expect(render({ layout: "newsstand", columns: "4", rows: "1", items: many })).toContain('aria-label="Page 2"');
    expect(render({ layout: "newsstand", rows: "all", items: many })).not.toMatch(/t-pages|hidden=""/);
    expect(render({ layout: "newsstand", items })).not.toContain("t-pages");
    expect(render({ layout: "grid", items: many })).not.toMatch(/t-pages|hidden=""/);
    // In the filters' type, the page showing underlined, Previous's arrow pointing back.
    expect(css).toContain(".t-page[aria-current] {\n  border-bottom-color: currentColor;\n}");
    expect(css).toContain(".t-page-step:first-child .t-arrow {\n  rotate: 180deg;\n}");
  });

  it("leaves the filters out with one kicker or none, and other layouts untagged", () => {
    expect(render({ layout: "newsstand", items: [items[0], items[2]] })).not.toContain("t-filters");
    const grid = render({ layout: "grid", items });
    expect(grid).not.toContain("t-filters");
    expect(grid).not.toContain("data-kind");
  });
});
